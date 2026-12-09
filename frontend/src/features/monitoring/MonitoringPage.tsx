import {lazy, Suspense, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {
  AlertTriangle,
  Battery,
  CheckCircle2,
  MapPin,
  Radar,
  ShieldAlert,
  Users,
  WifiOff,
} from 'lucide-react';
import {useClms} from '../../app/ClmsProvider';
import {CHILD_CARD_PALETTE} from '../../app/AppShell';
import {useI18n} from '../../i18n/I18nContext';
import {evaluateMonitoringState, formatDateTime, formatTime} from './freshness';

const TrackingMap = lazy(() => import('./TrackingMap'));

/** Live monitoring dashboard showing child status, Leaflet map, telemetry, and N-version votes. */
export function MonitoringPage() {
  const {
    childrenList,
    locationsByChild,
    trailsByChild,
    zonesByChild,
    alerts,
    now,
    acknowledgeAlert,
  } = useClms();
  const {t} = useI18n();
  const [params, setParams] = useSearchParams();
  const [ackBusy, setAckBusy] = useState(false);

  const selectedId = params.get('childId');
  const selectedChild =
    childrenList.find((item) => item.childId === selectedId) ?? childrenList[0];

  if (!selectedChild) {
    return (
      <>
        <div className="page-header">
          <div>
            <h1>{t.monitoring.title}</h1>
            <p>{t.monitoring.subtitle}</p>
          </div>
        </div>

        <section className="panel empty-box">
          <Users size={40} color="#1488D8" style={{margin: '0 auto'}} />
          <h3>{t.monitoring.noChildrenTitle}</h3>
          <p className="small" style={{maxWidth: 440, margin: '8px auto 20px'}}>
            {t.monitoring.noChildrenDesc}
          </p>
          <Link className="btn btn-primary" to="/family">
            {t.monitoring.addFirstChild}
          </Link>
        </section>
      </>
    );
  }

  const location = locationsByChild[selectedChild.childId] ?? null;
  const zones = zonesByChild[selectedChild.childId] ?? [];
  const activeZone = zones.find((zone) => zone.zoneStatus === 'ACTIVE') ?? null;
  const trail = trailsByChild[selectedChild.childId] ?? [];

  const presentation = evaluateMonitoringState(location, activeZone, now);

  const statusLabelMap = {
    inside: t.monitoring.statusLiveInside,
    outside: t.monitoring.statusOutside,
    signal_lost: t.monitoring.statusSignalLost,
    uncertain: t.monitoring.statusUncertain,
    no_data: t.monitoring.statusNoData,
  };

  const badgeToneClass =
    presentation.tone === 'success'
      ? 'badge badge-success'
      : presentation.tone === 'danger'
        ? 'badge badge-danger'
        : presentation.tone === 'warning'
          ? 'badge badge-warning'
          : 'badge badge-neutral';

  const childAlerts = alerts.filter((item) => item.childId === selectedChild.childId);
  const criticalOpen = childAlerts.find(
    (item) =>
      item.alertStatus === 'OPEN' &&
      (item.alertType === 'SOS' || item.alertType === 'ZONE_EXIT'),
  );

  const activeVotes =
    activeZone && location?.geofenceVotes
      ? location.geofenceVotes[activeZone.zoneId] ?? null
      : null;

  return (
    <>
      <div className="page-header">
        <div>
          <h1>{t.monitoring.title}</h1>
          <p>{t.monitoring.subtitle}</p>
        </div>
        <Link
          className="btn btn-primary"
          to={`/children/${encodeURIComponent(selectedChild.childId)}/safe-zone`}
        >
          <Radar size={16} />
          {t.monitoring.manageZones}
        </Link>
      </div>

      <div className="child-selector-grid" role="group" aria-label="Select monitored child">
        {childrenList.map((child, idx) => {
          const childLoc = locationsByChild[child.childId];
          const childZones = zonesByChild[child.childId] ?? [];
          const childActiveZone = childZones.find((item) => item.zoneStatus === 'ACTIVE') ?? null;
          const childState = evaluateMonitoringState(childLoc, childActiveZone, now);
          const color = CHILD_CARD_PALETTE[idx % CHILD_CARD_PALETTE.length];
          const childInitials = child.fullName
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase() ?? '')
            .join('');

          return (
            <button
              key={child.childId}
              type="button"
              className="child-select-card"
              aria-pressed={child.childId === selectedChild.childId}
              onClick={() => setParams({childId: child.childId})}
            >
              <span className="avatar-circle" style={{background: color}}>
                {childInitials}
              </span>
              <div className="child-select-meta">
                <strong>{child.fullName}</strong>
                <span>{statusLabelMap[childState.statusKey]}</span>
              </div>
            </button>
          );
        })}
      </div>

      {criticalOpen && (
        <div className="alert-banner alert-banner-danger" style={{marginBottom: 18}} role="alert">
          <ShieldAlert size={20} style={{flexShrink: 0, marginTop: 2}} />
          <div style={{flex: 1}}>
            <strong>
              {criticalOpen.alertType === 'SOS'
                ? `${selectedChild.fullName} triggered an SOS emergency!`
                : `${selectedChild.fullName} exited the safe zone!`}
            </strong>
            <p className="small" style={{marginTop: 2}}>
              Occurred at {formatDateTime(criticalOpen.occurredAt)}
            </p>
          </div>
          <div style={{display: 'flex', gap: 8, flexWrap: 'wrap'}}>
            <button
              type="button"
              className="btn btn-sm btn-danger"
              disabled={ackBusy}
              onClick={async () => {
                setAckBusy(true);
                try {
                  await acknowledgeAlert(criticalOpen.alertId);
                } finally {
                  setAckBusy(false);
                }
              }}
            >
              {t.alerts.acknowledge}
            </button>
            <Link className="btn btn-sm" to={`/alerts?childId=${selectedChild.childId}`}>
              {t.monitoring.viewAllAlerts}
            </Link>
          </div>
        </div>
      )}

      {!presentation.isFresh && (
        <div className="alert-banner alert-banner-warning" style={{marginBottom: 18}} role="status">
          <WifiOff size={20} style={{flexShrink: 0, marginTop: 2}} />
          <div>
            <strong>{t.monitoring.staleWarningTitle}</strong>
            <p className="small" style={{marginTop: 2}}>
              {location
                ? `${t.monitoring.staleWarningDesc} (${formatDateTime(location.timestamp)})`
                : t.monitoring.statusNoData}
            </p>
          </div>
        </div>
      )}

      <div className="monitoring-grid">
        <section className="panel">
          <div className="panel-header">
            <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
              <MapPin size={18} color="#1A73E8" />
              <h2>
                {t.monitoring.livePosition} · {selectedChild.fullName}
              </h2>
            </div>
            <span className={badgeToneClass}>{statusLabelMap[presentation.statusKey]}</span>
          </div>

          <Suspense
            fallback={
              <div className="empty-box" role="status">
                {t.common.loading}
              </div>
            }
          >
            <TrackingMap
              key={selectedChild.childId}
              childName={selectedChild.fullName}
              location={location}
              activeZone={activeZone}
              trail={trail}
              isFresh={presentation.isFresh}
              geofenceStatus={presentation.geofenceStatus}
            />
          </Suspense>

          <div className="map-footer-bar">
            <span>
              {t.monitoring.lastGpsFix}: <strong>{formatDateTime(location?.timestamp)}</strong>
            </span>
            <span className="mono">
              {location
                ? `${location.latitude.toFixed(6)}, ${location.longitude.toFixed(6)}`
                : 'No coordinates'}
            </span>
          </div>
        </section>

        <aside className="telemetry-stack">
          <section className="panel">
            <div className="panel-header">
              <h2>{t.monitoring.zoneStatusPanel}</h2>
              <span className={badgeToneClass}>{presentation.geofenceStatus}</span>
            </div>
            <div className="panel-body">
              {activeZone ? (
                <>
                  <div style={{display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8}}>
                    {presentation.geofenceStatus === 'INSIDE' ? (
                      <CheckCircle2 size={18} color="#188038" />
                    ) : (
                      <AlertTriangle size={18} color="#D93025" />
                    )}
                    <strong>{activeZone.zoneName}</strong>
                  </div>
                  <p className="small muted" style={{marginBottom: 12}}>
                    {activeZone.zoneType === 'CIRCLE' && activeZone.circle
                      ? `Circle · ${activeZone.circle.radiusMeters} m · v${activeZone.configurationVersion}`
                      : `4-Point Boundary · v${activeZone.configurationVersion}`}
                  </p>
                  {activeVotes && (
                    <div className="alert-banner alert-banner-info" style={{padding: '10px 12px'}}>
                      <span className="small">
                        <strong>Boundary consensus:</strong>{' '}
                        {activeVotes.filter(Boolean).length} of {activeVotes.length} checks report
                        inside
                        {location?.voterDisagreement ? ' (edge tolerance noted)' : ''}
                      </span>
                    </div>
                  )}
                </>
              ) : (
                <p className="small muted">
                  No active safe zone configured for {selectedChild.fullName}.
                </p>
              )}
              <div style={{marginTop: 12}}>
                <Link
                  className="btn btn-sm"
                  to={`/children/${encodeURIComponent(selectedChild.childId)}/safe-zone`}
                >
                  {t.monitoring.manageZones}
                </Link>
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2>{t.monitoring.telemetryPanel}</h2>
              {location?.batteryLevel !== null && location?.batteryLevel !== undefined && (
                <span
                  className={`badge ${location.batteryLevel <= 15 ? 'badge-danger' : 'badge-neutral'}`}
                >
                  <Battery size={13} />
                  {location.batteryLevel}%
                </span>
              )}
            </div>
            <div className="panel-body">
              <dl className="kv-list">
                <div className="kv-row">
                  <dt>{t.monitoring.accuracy}</dt>
                  <dd>
                    {location?.accuracyMeters !== null && location?.accuracyMeters !== undefined
                      ? `± ${location.accuracyMeters.toFixed(1)} m`
                      : '—'}
                  </dd>
                </div>
                <div className="kv-row">
                  <dt>{t.monitoring.speed}</dt>
                  <dd>
                    {location?.speedMps !== null && location?.speedMps !== undefined
                      ? `${location.speedMps.toFixed(1)} m/s (${(location.speedMps * 3.6).toFixed(1)} km/h)`
                      : '—'}
                  </dd>
                </div>
                <div className="kv-row">
                  <dt>{t.monitoring.altitude}</dt>
                  <dd>
                    {location?.altitudeMeters !== null && location?.altitudeMeters !== undefined
                      ? `${location.altitudeMeters.toFixed(1)} m`
                      : '—'}
                  </dd>
                </div>
                <div className="kv-row">
                  <dt>{t.monitoring.activity}</dt>
                  <dd>{location?.activity ?? '—'}</dd>
                </div>
                <div className="kv-row">
                  <dt>{t.monitoring.network}</dt>
                  <dd>{location?.networkStatus ?? '—'}</dd>
                </div>
                <div className="kv-row">
                  <dt>Source</dt>
                  <dd>{location?.source ?? '—'}</dd>
                </div>
              </dl>
            </div>
          </section>
        </aside>
      </div>

      <section className="panel" style={{marginTop: 20}}>
        <div className="panel-header">
          <h2>
            {t.monitoring.recentAlerts} · {selectedChild.fullName}
          </h2>
          <Link className="btn btn-sm" to={`/alerts?childId=${selectedChild.childId}`}>
            {t.monitoring.viewAllAlerts}
          </Link>
        </div>
        {childAlerts.length === 0 ? (
          <div className="panel-body small muted">{t.alerts.empty}</div>
        ) : (
          childAlerts.slice(0, 4).map((alert) => (
            <div key={alert.alertId} className="list-row">
              <div className="list-row-left">
                <span
                  className={`badge ${
                    alert.alertType === 'SOS' || alert.alertType === 'ZONE_EXIT'
                      ? 'badge-danger'
                      : 'badge-warning'
                  }`}
                >
                  {alert.alertType}
                </span>
                <span className="small muted">{formatTime(alert.occurredAt)}</span>
              </div>
              <span className="badge badge-neutral">{alert.alertStatus}</span>
            </div>
          ))
        )}
      </section>
    </>
  );
}
