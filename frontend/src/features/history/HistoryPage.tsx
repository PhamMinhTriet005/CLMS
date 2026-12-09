import {lazy, Suspense, useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {Clock, Pause, Play} from 'lucide-react';
import {useClms} from '../../app/ClmsProvider';
import {useI18n} from '../../i18n/I18nContext';
import type {LocationPoint} from '../../types/clms';
import {formatDateTime} from '../monitoring/freshness';

const HistoryMap = lazy(() => import('./HistoryMap'));

type TimeWindow = '1h' | '24h' | '7d';

/** Location history explorer with route replay scrubber and MongoDB Atlas table. */
export function HistoryPage() {
  const {api, childrenList} = useClms();
  const {t} = useI18n();

  const [childId, setChildId] = useState<string>(() => childrenList[0]?.childId ?? '');
  const [windowKey, setWindowKey] = useState<TimeWindow>('24h');
  const [points, setPoints] = useState<LocationPoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [playing, setPlaying] = useState(false);

  const effectiveChildId = childrenList.some((c) => c.childId === childId)
    ? childId
    : childrenList[0]?.childId ?? '';

  useEffect(() => {
    if (!effectiveChildId) {
      return;
    }
    let cancelled = false;
    const hours = windowKey === '1h' ? 1 : windowKey === '24h' ? 24 : 24 * 7;
    const startIso = new Date(Date.now() - hours * 3_600_000).toISOString();

    const fetchHistory = async () => {
      setLoading(true);
      setError('');
      setPlaying(false);
      try {
        const result = await api.getLocationHistory(effectiveChildId, {
          start: startIso,
          limit: 300,
        });
        if (!cancelled) {
          setPoints(result);
          setActiveIndex(Math.max(0, result.length - 1));
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load history.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    void fetchHistory();
    return () => {
      cancelled = true;
    };
  }, [api, effectiveChildId, windowKey]);

  useEffect(() => {
    if (!playing || points.length <= 1) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => {
        if (prev >= points.length - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 600);
    return () => window.clearInterval(timer);
  }, [playing, points.length]);

  if (!effectiveChildId) {
    return (
      <>
        <div className="page-header">
          <div>
            <h1>{t.history.title}</h1>
            <p>{t.history.subtitle}</p>
          </div>
        </div>
        <section className="panel empty-box">
          <Clock size={36} color="#1488D8" style={{margin: '0 auto'}} />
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
          <h1>{t.history.title}</h1>
          <p>{t.history.subtitle}</p>
        </div>

        <div style={{display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center'}}>
          <label className="sr-only" htmlFor="history-child">
            Child
          </label>
          <select
            id="history-child"
            className="input"
            style={{width: 'auto', minWidth: 180}}
            value={effectiveChildId}
            onChange={(event) => setChildId(event.target.value)}
          >
            {childrenList.map((child) => (
              <option key={child.childId} value={child.childId}>
                {child.fullName}
              </option>
            ))}
          </select>

          <div className="tab-group">
            {(
              [
                ['1h', t.history.last1h],
                ['24h', t.history.last24h],
                ['7d', t.history.last7d],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={windowKey === key}
                onClick={() => setWindowKey(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="alert-banner alert-banner-danger" style={{marginBottom: 16}} role="alert">
          {error}
        </div>
      )}

      <section className="panel" style={{marginBottom: 20}}>
        <div className="panel-header">
          <h2>
            Route Replay · {points.length} {t.history.pointsCount}
          </h2>
          {points.length > 1 && (
            <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => {
                  if (!playing && activeIndex >= points.length - 1) {
                    setActiveIndex(0);
                  }
                  setPlaying((prev) => !prev);
                }}
              >
                {playing ? <Pause size={14} /> : <Play size={14} />}
                {playing ? t.history.pause : t.history.play}
              </button>
              <input
                type="range"
                aria-label="Timeline scrubber"
                min={0}
                max={points.length - 1}
                value={activeIndex}
                onChange={(event) => {
                  setPlaying(false);
                  setActiveIndex(Number(event.target.value));
                }}
              />
            </div>
          )}
        </div>

        {loading ? (
          <div className="empty-box">{t.common.loading}</div>
        ) : points.length === 0 ? (
          <div className="empty-box">{t.history.noPoints}</div>
        ) : (
          <Suspense fallback={<div className="empty-box">{t.common.loading}</div>}>
            <HistoryMap points={points} activeIndex={activeIndex} />
          </Suspense>
        )}
      </section>

      {points.length > 0 && (
        <section className="panel">
          <div className="panel-header">
            <h2>Recorded Coordinates</h2>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Coordinates</th>
                  <th>Accuracy</th>
                  <th>Speed</th>
                  <th>Geofence</th>
                  <th>Activity</th>
                </tr>
              </thead>
              <tbody>
                {points.slice(0, 50).map((pt, index) => (
                  <tr key={`${pt.timestamp}-${index}`}>
                    <td className="small">{formatDateTime(pt.timestamp)}</td>
                    <td className="mono small">
                      {pt.latitude.toFixed(6)}, {pt.longitude.toFixed(6)}
                    </td>
                    <td>± {pt.accuracyMeters.toFixed(1)} m</td>
                    <td>{pt.speedMps !== null && pt.speedMps !== undefined ? `${pt.speedMps.toFixed(1)} m/s` : '—'}</td>
                    <td>
                      <span
                        className={`badge ${
                          pt.geofenceStatus === 'INSIDE'
                            ? 'badge-success'
                            : pt.geofenceStatus === 'OUTSIDE'
                              ? 'badge-danger'
                              : 'badge-neutral'
                        }`}
                      >
                        {pt.geofenceStatus ?? '—'}
                      </span>
                    </td>
                    <td>{pt.activity ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
