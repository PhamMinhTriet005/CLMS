import {lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type FormEvent} from 'react';
import {Link, useNavigate, useParams} from 'react-router-dom';
import {History, RotateCcw, Shield, Trash2} from 'lucide-react';
import {useClms} from '../../app/ClmsProvider';
import {useI18n} from '../../i18n/I18nContext';
import {ApiClientError} from '../../services/apiClient';
import type {Coordinate, SafeZoneAuditEntry, SafeZoneFormInput} from '../../types/clms';
import {formatDateTime} from '../monitoring/freshness';
import {MfaChallengeModal} from './MfaChallengeModal';
import {
  draftCoordinates,
  draftInput,
  validateZone,
  zoneDraft,
  type ZoneDraft,
} from './geometry';

const ZoneMap = lazy(() => import('./ZoneMap'));

type PendingZoneAction =
  | {kind: 'save'; input: SafeZoneFormInput}
  | {kind: 'deactivate'; zoneId: string}
  | {kind: 'rollback'; zoneId: string; auditId: string};

/** Safe-zone interactive Circle / 4-Point Polygon editor with immutable audit & rollback. */
export function ZonesPage() {
  const {childId: paramChildId} = useParams();
  const navigate = useNavigate();
  const {
    api,
    childrenList,
    zonesByChild,
    locationsByChild,
    refreshChildZones,
    setMfaToken,
  } = useClms();
  const {t} = useI18n();

  const selectedChild =
    childrenList.find((item) => item.childId === paramChildId) ?? childrenList[0];
  const childId = selectedChild?.childId ?? '';
  const zones = zonesByChild[childId] ?? [];
  const activeZone = zones.find((zone) => zone.zoneStatus === 'ACTIVE') ?? null;
  const activeLocation = locationsByChild[childId];

  const [draft, setDraft] = useState<ZoneDraft>(() => {
    const initialPos = activeLocation
      ? {latitude: activeLocation.latitude, longitude: activeLocation.longitude}
      : undefined;
    return zoneDraft(activeZone, initialPos);
  });
  const [draftKey, setDraftKey] = useState(
    `${childId}:${activeZone?.zoneId ?? 'none'}:${activeZone?.configurationVersion ?? 0}`,
  );
  const [activeVertex, setActiveVertex] = useState(0);
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [auditEntries, setAuditEntries] = useState<SafeZoneAuditEntry[]>([]);
  const [pendingAction, setPendingAction] = useState<PendingZoneAction | null>(null);
  const userEditedCoordsRef = useRef(false);

  const currentDraftKey = `${childId}:${activeZone?.zoneId ?? 'none'}:${activeZone?.configurationVersion ?? 0}`;
  if (currentDraftKey !== draftKey) {
    const nextPos = activeLocation
      ? {latitude: activeLocation.latitude, longitude: activeLocation.longitude}
      : undefined;
    setDraftKey(currentDraftKey);
    setDraft(zoneDraft(activeZone, nextPos));
    setShowErrors(false);
    setError('');
    setActiveVertex(0);
  }

  useEffect(() => {
    userEditedCoordsRef.current = false;
  }, [currentDraftKey]);

  const loadAudit = useCallback(async () => {
    if (!childId) {
      return;
    }
    try {
      const entries = await api.listChildZoneAudit(childId, 40);
      setAuditEntries(entries);
    } catch {
      setAuditEntries([]);
    }
  }, [api, childId]);

  useEffect(() => {
    let active = true;
    const syncAudit = async () => {
      if (!childId) {
        return;
      }
      try {
        const entries = await api.listChildZoneAudit(childId, 40);
        if (active) {
          setAuditEntries(entries);
        }
      } catch {
        if (active) {
          setAuditEntries([]);
        }
      }
    };
    void syncAudit();
    return () => {
      active = false;
    };
  }, [api, childId]);

  const parsedInput = useMemo(() => draftInput(draft), [draft]);
  const mapPoints = useMemo(() => draftCoordinates(draft), [draft]);
  const validationErrors = useMemo(() => validateZone(parsedInput), [parsedInput]);
  const previewInput = useMemo(() => {
    const candidate: SafeZoneFormInput = {
      ...parsedInput,
      name: parsedInput.name || 'Preview',
    };
    return Object.keys(validateZone(candidate)).length === 0 ? candidate : null;
  }, [parsedInput]);

  async function executeAction(action: PendingZoneAction): Promise<void> {
    if (!childId) {
      return;
    }
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      if (action.kind === 'save') {
        const geom = action.input.geometry;
        if (activeZone && activeZone.zoneType.toLowerCase() === geom.type) {
          await api.updateSafeZone(childId, activeZone.zoneId, {
            zoneName: action.input.name,
            circle: geom.type === 'circle' ? {center: geom.center, radiusMeters: geom.radiusMeters} : undefined,
            vertices: geom.type === 'polygon' ? geom.vertices : undefined,
            activate: true,
            expectedVersion: activeZone.configurationVersion,
          });
        } else {
          await api.createSafeZone(childId, {
            zoneName: action.input.name,
            zoneType: geom.type === 'circle' ? 'CIRCLE' : 'POLYGON',
            circle: geom.type === 'circle' ? {center: geom.center, radiusMeters: geom.radiusMeters} : undefined,
            vertices: geom.type === 'polygon' ? geom.vertices : undefined,
            activate: true,
            replaceActive: Boolean(activeZone),
          });
        }
        setSuccess('Safe zone saved and activated.');
      } else if (action.kind === 'deactivate') {
        await api.deactivateSafeZone(childId, action.zoneId);
        setSuccess('Active safe zone deactivated.');
      } else {
        await api.rollbackSafeZone(childId, action.zoneId, action.auditId);
        setSuccess('Safe zone rolled back to selected historical version.');
      }
      await Promise.all([refreshChildZones(childId), loadAudit()]);
      setPendingAction(null);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'MFA_REQUIRED') {
        setPendingAction(action);
        return;
      }
      setError(err instanceof Error ? err.message : 'Unable to save safe-zone changes.');
      setPendingAction(null);
    } finally {
      setBusy(false);
    }
  }

  function handlePlaceCoordinate(coord: Coordinate) {
    if (busy) {
      return;
    }
    userEditedCoordsRef.current = true;
    setSuccess('');
    if (draft.type === 'circle') {
      setDraft((prev) => ({
        ...prev,
        latitude: coord.latitude.toFixed(6),
        longitude: coord.longitude.toFixed(6),
      }));
      return;
    }
    setDraft((prev) => {
      const nextVertices = prev.vertices.map((pair) => [...pair] as [string, string]);
      nextVertices[activeVertex] = [coord.latitude.toFixed(6), coord.longitude.toFixed(6)];
      return {...prev, vertices: nextVertices};
    });
    setActiveVertex((prev) => (prev + 1) % 4);
  }

  function handleAutoLocate(coord: Coordinate) {
    if (userEditedCoordsRef.current || activeZone || activeLocation) {
      return;
    }
    setDraft((prev) =>
      prev.type === 'circle'
        ? {
            ...prev,
            latitude: coord.latitude.toFixed(6),
            longitude: coord.longitude.toFixed(6),
          }
        : prev,
    );
  }

  function handleSaveSubmit(event: FormEvent) {
    event.preventDefault();
    setShowErrors(true);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }
    void executeAction({kind: 'save', input: parsedInput});
  }

  if (!selectedChild) {
    return (
      <>
        <div className="page-header">
          <div>
            <h1>{t.zones.title}</h1>
            <p>{t.zones.subtitle}</p>
          </div>
        </div>
        <section className="panel empty-box">
          <Shield size={36} color="#1488D8" style={{margin: '0 auto'}} />
          <h3>{t.monitoring.noChildrenTitle}</h3>
          <p className="small" style={{margin: '8px auto 18px'}}>
            {t.monitoring.noChildrenDesc}
          </p>
          <Link className="btn btn-primary" to="/family">
            {t.monitoring.addFirstChild}
          </Link>
        </section>
      </>
    );
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>{t.zones.title}</h1>
          <p>{t.zones.subtitle}</p>
        </div>

        <div style={{display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap'}}>
          <label className="sr-only" htmlFor="zone-child-select">
            Select child
          </label>
          <select
            id="zone-child-select"
            className="input"
            style={{width: 'auto', minWidth: 200}}
            value={childId}
            onChange={(event) => navigate(`/children/${event.target.value}/safe-zone`)}
          >
            {childrenList.map((child) => (
              <option key={child.childId} value={child.childId}>
                {child.fullName}
              </option>
            ))}
          </select>

          <Link className="btn" to={`/monitoring?childId=${childId}`}>
            View on live map
          </Link>
        </div>
      </div>

      {error && (
        <div className="alert-banner alert-banner-danger" style={{marginBottom: 16}} role="alert">
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="alert-banner alert-banner-success" style={{marginBottom: 16}} role="status">
          <span>{success}</span>
        </div>
      )}

      <div className="zones-layout">
        <section className="panel">
          <div className="panel-header">
            <h2>{activeZone ? `${activeZone.zoneName} (v${activeZone.configurationVersion})` : 'New Safe Zone'}</h2>
            {activeZone && <span className="badge badge-success">ACTIVE</span>}
          </div>

          <form className="panel-body" onSubmit={handleSaveSubmit} noValidate style={{display: 'flex', flexDirection: 'column', gap: 16}}>
            <div className="field">
              <label htmlFor="safe-zone-name">{t.zones.zoneName}</label>
              <input
                id="safe-zone-name"
                className="input"
                maxLength={80}
                value={draft.name}
                onChange={(event) => setDraft((prev) => ({...prev, name: event.target.value}))}
                aria-invalid={showErrors && Boolean(validationErrors.name)}
                disabled={busy}
              />
              {showErrors && validationErrors.name && (
                <p className="field-error">{validationErrors.name}</p>
              )}
            </div>

            <div>
              <span className="field-label" style={{display: 'block', marginBottom: 6}}>
                Geometry mode
              </span>
              <div className="segmented-control">
                <button
                  type="button"
                  aria-pressed={draft.type === 'circle'}
                  onClick={() => setDraft((prev) => ({...prev, type: 'circle'}))}
                >
                  {t.zones.circleType}
                </button>
                <button
                  type="button"
                  aria-pressed={draft.type === 'polygon'}
                  onClick={() => setDraft((prev) => ({...prev, type: 'polygon'}))}
                >
                  {t.zones.polygonType}
                </button>
              </div>
            </div>

            {draft.type === 'circle' ? (
              <>
                <div className="field">
                  <label htmlFor="safe-zone-radius">{t.zones.radiusMeters}</label>
                  <input
                    id="safe-zone-radius"
                    className="input"
                    type="number"
                    min={10}
                    max={5000}
                    value={draft.radius}
                    onChange={(event) =>
                      setDraft((prev) => ({...prev, radius: event.target.value}))
                    }
                    aria-invalid={showErrors && Boolean(validationErrors.radius)}
                    disabled={busy}
                  />
                  {showErrors && validationErrors.radius && (
                    <p className="field-error">{validationErrors.radius}</p>
                  )}
                </div>

                <div className="field">
                  <span className="field-label">{t.zones.centerCoords}</span>
                  <div className="coord-pair">
                    <input
                      aria-label="Center latitude"
                      className="input"
                      type="number"
                      step="any"
                      value={draft.latitude}
                      onChange={(event) => {
                        userEditedCoordsRef.current = true;
                        setDraft((prev) => ({...prev, latitude: event.target.value}));
                      }}
                      disabled={busy}
                    />
                    <input
                      aria-label="Center longitude"
                      className="input"
                      type="number"
                      step="any"
                      value={draft.longitude}
                      onChange={(event) => {
                        userEditedCoordsRef.current = true;
                        setDraft((prev) => ({...prev, longitude: event.target.value}));
                      }}
                      disabled={busy}
                    />
                  </div>
                  {showErrors && validationErrors.center && (
                    <p className="field-error">{validationErrors.center}</p>
                  )}
                </div>
              </>
            ) : (
              <div>
                <span className="field-label" style={{display: 'block', marginBottom: 6}}>
                  {t.zones.polygonVertices}
                </span>
                <p className="tiny muted" style={{marginBottom: 10}}>
                  Select a vertex pill below and click the map, or enter coordinates directly.
                </p>
                {draft.vertices.map((pair, idx) => (
                  <div className="vertex-grid-row" key={idx}>
                    <label className="vertex-pill">
                      <input
                        type="radio"
                        name="active-vertex"
                        checked={activeVertex === idx}
                        onChange={() => setActiveVertex(idx)}
                      />
                      <span>{'ABCD'[idx]}</span>
                    </label>
                    <input
                      aria-label={`Vertex ${'ABCD'[idx]} latitude`}
                      className="input"
                      type="number"
                      step="any"
                      value={pair[0]}
                      onChange={(event) => {
                        const next = draft.vertices.map(
                          (item) => [...item] as [string, string],
                        );
                        next[idx][0] = event.target.value;
                        setDraft((prev) => ({...prev, vertices: next}));
                      }}
                      disabled={busy}
                    />
                    <input
                      aria-label={`Vertex ${'ABCD'[idx]} longitude`}
                      className="input"
                      type="number"
                      step="any"
                      value={pair[1]}
                      onChange={(event) => {
                        const next = draft.vertices.map(
                          (item) => [...item] as [string, string],
                        );
                        next[idx][1] = event.target.value;
                        setDraft((prev) => ({...prev, vertices: next}));
                      }}
                      disabled={busy}
                    />
                  </div>
                ))}
                {showErrors && validationErrors.vertices && (
                  <p className="field-error">{validationErrors.vertices}</p>
                )}
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary btn-block"
              disabled={busy || selectedChild.accessRole === 'VIEWER'}
            >
              {busy ? t.common.loading : t.zones.saveZone}
            </button>

            {activeZone && selectedChild.accessRole !== 'VIEWER' && (
              <button
                type="button"
                className="btn btn-outline-danger btn-block"
                disabled={busy}
                onClick={() =>
                  void executeAction({kind: 'deactivate', zoneId: activeZone.zoneId})
                }
              >
                <Trash2 size={15} />
                {t.zones.deactivateZone}
              </button>
            )}
          </form>
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2>Interactive Map Placement</h2>
            <span className="tiny muted">
              {draft.type === 'circle'
                ? 'Click map to place circle center'
                : `Click map to place vertex ${'ABCD'[activeVertex]}`}
            </span>
          </div>

          <Suspense fallback={<div className="empty-box">{t.common.loading}</div>}>
            <ZoneMap
              key={childId}
              input={previewInput}
              points={mapPoints}
              onPoint={handlePlaceCoordinate}
              disabled={busy}
              defaultTiles
              mode={draft.type}
              autoLocate={!activeZone && !activeLocation}
              onAutoLocate={handleAutoLocate}
            />
          </Suspense>

          <div className="map-footer-bar">
            <span>
              Evaluated across three independent boundary checks. Switching Circle ↔ 4-Point
              Boundary replaces the active zone cleanly.
            </span>
          </div>
        </section>
      </div>

      <section className="panel" style={{marginTop: 22}}>
        <div className="panel-header">
          <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
            <History size={18} color="#1488D8" />
            <h2>{t.zones.auditHistory}</h2>
          </div>
          <span className="badge badge-neutral">{auditEntries.length} records</span>
        </div>

        {auditEntries.length === 0 ? (
          <div className="panel-body small muted">No safe-zone changes recorded yet.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Zone Name</th>
                  <th>Type</th>
                  <th>Version</th>
                  <th>Timestamp</th>
                  <th>Rollback</th>
                </tr>
              </thead>
              <tbody>
                {auditEntries.map((entry) => {
                  const cfg = entry.newConfiguration as {
                    zoneName?: string;
                    zoneType?: string;
                    configurationVersion?: number;
                  };
                  return (
                    <tr key={entry.auditId}>
                      <td>
                        <span className="badge badge-primary">{entry.action}</span>
                      </td>
                      <td>{cfg.zoneName ?? '—'}</td>
                      <td>{cfg.zoneType ?? '—'}</td>
                      <td>v{cfg.configurationVersion ?? '?'}</td>
                      <td className="small muted">{formatDateTime(entry.occurredAt)}</td>
                      <td>
                        {selectedChild.accessRole !== 'VIEWER' && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            disabled={busy}
                            onClick={() =>
                              void executeAction({
                                kind: 'rollback',
                                zoneId: entry.zoneId,
                                auditId: entry.auditId,
                              })
                            }
                          >
                            <RotateCcw size={13} />
                            {t.zones.restoreVersion}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {pendingAction && (
        <MfaChallengeModal
          onClose={() => setPendingAction(null)}
          onVerify={async (code) => {
            const tokenResp = await api.verifyMfa(code);
            setMfaToken(tokenResp.mfaToken);
            const actionToRetry = pendingAction;
            setPendingAction(null);
            await executeAction(actionToRetry);
          }}
        />
      )}
    </>
  );
}
