import {useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {AlertTriangle, Bell, CheckCircle2, MapPin, ShieldAlert, WifiOff} from 'lucide-react';
import {useClms} from '../../app/ClmsProvider';
import {Modal} from '../../components/Modal';
import {useI18n} from '../../i18n/I18nContext';
import type {AlertEvent} from '../../types/clms';
import {formatDateTime} from '../monitoring/freshness';

const ALERT_TYPE_OPTIONS = [
  'ALL',
  'SOS',
  'ZONE_EXIT',
  'ZONE_ENTRY',
  'DEVICE_OFFLINE',
  'LOW_BATTERY',
  'LOCATION_UNCERTAIN',
  'SAFE_ZONE_INVALID',
] as const;

function alertTone(alertType: string): 'danger' | 'warning' | 'primary' {
  if (alertType === 'SOS' || alertType === 'ZONE_EXIT') {
    return 'danger';
  }
  if (alertType === 'ZONE_ENTRY') {
    return 'primary';
  }
  return 'warning';
}

function alertCoords(alert: AlertEvent): {latitude: number; longitude: number} | null {
  const details = alert.details;
  if (!details) {
    return null;
  }
  if (typeof details.latitude === 'number' && typeof details.longitude === 'number') {
    return {latitude: details.latitude, longitude: details.longitude};
  }
  const nested = details.location as Record<string, unknown> | undefined;
  if (nested && typeof nested.latitude === 'number' && typeof nested.longitude === 'number') {
    return {latitude: nested.latitude, longitude: nested.longitude};
  }
  return null;
}

/** Parent alerts management center supporting status, child, and type filtering. */
export function AlertsPage() {
  const {childrenList, allDevices, alerts, acknowledgeAlert, resolveAlert} = useClms();
  const {t} = useI18n();
  const [params, setParams] = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const statusFilter = params.get('status') ?? 'ALL';
  const childFilter = params.get('childId') ?? 'ALL';
  const typeFilter = params.get('type') ?? 'ALL';
  const selectedAlertId = params.get('alertId');

  const selectedAlert = alerts.find((item) => item.alertId === selectedAlertId) ?? null;

  const filteredAlerts = alerts.filter((alert) => {
    if (statusFilter !== 'ALL' && alert.alertStatus !== statusFilter) {
      return false;
    }
    if (childFilter !== 'ALL' && alert.childId !== childFilter) {
      return false;
    }
    if (typeFilter !== 'ALL' && alert.alertType !== typeFilter) {
      return false;
    }
    return true;
  });

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    next.delete('alertId');
    next.set(key, value);
    setParams(next);
  };

  const openCount = alerts.filter((item) => item.alertStatus === 'OPEN').length;
  const unresolvedFiltered = filteredAlerts.filter((item) => item.alertStatus !== 'RESOLVED');

  async function handleResolveAll() {
    if (unresolvedFiltered.length === 0) {
      return;
    }
    setBusy(true);
    setError('');
    try {
      await Promise.all(unresolvedFiltered.map((item) => resolveAlert(item.alertId)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resolve all alerts.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>{t.alerts.title}</h1>
          <p>{t.alerts.subtitle}</p>
        </div>
        <div style={{display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap'}}>
          {unresolvedFiltered.length > 0 && (
            <button
              type="button"
              className="btn btn-sm"
              disabled={busy}
              onClick={() => void handleResolveAll()}
            >
              Resolve visible ({unresolvedFiltered.length})
            </button>
          )}
          <span className={`badge ${openCount > 0 ? 'badge-danger' : 'badge-success'}`}>
            {openCount} {t.alerts.open}
          </span>
        </div>
      </div>

      <div className="filter-toolbar">
        <div className="tab-group" role="group" aria-label="Filter alert status">
          {(
            [
              ['ALL', t.alerts.all],
              ['OPEN', t.alerts.open],
              ['ACKNOWLEDGED', t.alerts.acknowledged],
              ['RESOLVED', t.alerts.resolved],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={statusFilter === key}
              onClick={() => updateParam('status', key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{display: 'flex', gap: 10, flexWrap: 'wrap'}}>
          <label className="sr-only" htmlFor="alert-child-filter">
            Filter by child
          </label>
          <select
            id="alert-child-filter"
            className="input"
            style={{width: 'auto', minWidth: 160}}
            value={childFilter}
            onChange={(event) => updateParam('childId', event.target.value)}
          >
            <option value="ALL">All children</option>
            {childrenList.map((child) => (
              <option key={child.childId} value={child.childId}>
                {child.fullName}
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor="alert-type-filter">
            Filter by alert type
          </label>
          <select
            id="alert-type-filter"
            className="input"
            style={{width: 'auto', minWidth: 180}}
            value={typeFilter}
            onChange={(event) => updateParam('type', event.target.value)}
          >
            {ALERT_TYPE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt === 'ALL' ? 'All types' : opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      <section className="panel">
        {filteredAlerts.length === 0 ? (
          <div className="empty-box">
            <Bell size={32} color="#64748B" style={{margin: '0 auto'}} />
            <p style={{marginTop: 10}}>{t.alerts.empty}</p>
          </div>
        ) : (
          filteredAlerts.map((alert) => {
            const child = childrenList.find((item) => item.childId === alert.childId);
            const device = alert.deviceId
              ? allDevices.find((item) => item.deviceId === alert.deviceId)
              : undefined;
            const deviceLabel = device
              ? ` · ${device.deviceName || device.deviceType}`
              : alert.deviceId
                ? ` · ${alert.deviceId.slice(0, 8)}`
                : '';
            const tone = alertTone(alert.alertType);
            const iconBg =
              tone === 'danger' ? '#FFF1F2' : tone === 'primary' ? '#EFF6FF' : '#FFFBEB';
            const iconColor =
              tone === 'danger' ? '#D81445' : tone === 'primary' ? '#1488D8' : '#D97706';

            return (
              <div key={alert.alertId} className="list-row">
                <div className="list-row-left">
                  <span
                    className="list-icon"
                    style={{background: iconBg, color: iconColor}}
                  >
                    {alert.alertType === 'SOS' ? (
                      <ShieldAlert size={20} />
                    ) : alert.alertType === 'DEVICE_OFFLINE' ? (
                      <WifiOff size={20} />
                    ) : alert.alertType === 'ZONE_ENTRY' ? (
                      <CheckCircle2 size={20} />
                    ) : (
                      <AlertTriangle size={20} />
                    )}
                  </span>
                  <div style={{minWidth: 0}}>
                    <strong style={{display: 'block', fontSize: '0.92rem'}}>
                      {alert.alertType} · {child?.fullName ?? alert.childId}
                    </strong>
                    <span className="tiny muted">
                      {formatDateTime(alert.occurredAt)}
                      {deviceLabel}
                    </span>
                  </div>
                </div>

                <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
                  <span
                    className={`badge ${
                      alert.alertStatus === 'OPEN'
                        ? 'badge-danger'
                        : alert.alertStatus === 'ACKNOWLEDGED'
                          ? 'badge-warning'
                          : 'badge-success'
                    }`}
                  >
                    {alert.alertStatus}
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      const next = new URLSearchParams(params);
                      next.set('alertId', alert.alertId);
                      setParams(next);
                      setError('');
                    }}
                  >
                    Details
                  </button>
                </div>
              </div>
            );
          })
        )}
      </section>

      {selectedAlert && (
        <Modal
          title={`${selectedAlert.alertType} Alert`}
          onClose={() => {
            const next = new URLSearchParams(params);
            next.delete('alertId');
            setParams(next);
            setError('');
          }}
        >
          <div style={{display: 'flex', flexDirection: 'column', gap: 12}}>
            <div className="kv-list">
              <div className="kv-row">
                <dt>Child</dt>
                <dd>
                  {childrenList.find((item) => item.childId === selectedAlert.childId)?.fullName ??
                    selectedAlert.childId}
                </dd>
              </div>
              <div className="kv-row">
                <dt>Status</dt>
                <dd>{selectedAlert.alertStatus}</dd>
              </div>
              <div className="kv-row">
                <dt>Occurred at</dt>
                <dd>{formatDateTime(selectedAlert.occurredAt)}</dd>
              </div>
              <div className="kv-row">
                <dt>Coordinates</dt>
                <dd className="mono">
                  {(() => {
                    const coords = alertCoords(selectedAlert);
                    return coords
                      ? `${coords.latitude.toFixed(6)}, ${coords.longitude.toFixed(6)}`
                      : 'Not attached';
                  })()}
                </dd>
              </div>
            </div>

            {selectedAlert.details && (
              <pre
                className="mono tiny"
                style={{
                  padding: 12,
                  borderRadius: 8,
                  background: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                  overflowX: 'auto',
                  margin: 0,
                }}
              >
                {JSON.stringify(selectedAlert.details, null, 2)}
              </pre>
            )}

            {error && (
              <p className="field-error" role="alert">
                {error}
              </p>
            )}

            <div className="dialog-actions">
              <Link
                className="btn"
                to={`/monitoring?childId=${encodeURIComponent(selectedAlert.childId)}`}
              >
                <MapPin size={15} />
                {t.alerts.viewOnMap}
              </Link>

              {selectedAlert.alertStatus === 'OPEN' && (
                <button
                  type="button"
                  className="btn"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setError('');
                    try {
                      await acknowledgeAlert(selectedAlert.alertId);
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Acknowledge failed.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {t.alerts.acknowledge}
                </button>
              )}

              {selectedAlert.alertStatus !== 'RESOLVED' && (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setError('');
                    try {
                      await resolveAlert(selectedAlert.alertId);
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Resolve failed.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {t.alerts.resolve}
                </button>
              )}
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
