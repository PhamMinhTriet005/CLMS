import { lazy, Suspense } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useData } from '../../app/provider';
import { Icon } from '../../components/Icon';
import { AlertRows } from '../alerts/Alerts';
import { formatTime, monitoringPresentation } from './presentation';

const TrackingMap = lazy(() => import('./TrackingMap'));
export function useSelectedChild() {
  const { state } = useData();
  const [params] = useSearchParams();
  const id = params.get('childId');
  return id ? state.children.find(c => c.id === id) : state.children[0];
}

export function Dashboard() {
  const { state, now } = useData();
  const selected = useSelectedChild();
  const [, setParams] = useSearchParams();
  if (!selected) return <><PageHeading title="Theo dõi vị trí" description="Thông tin vị trí của gia đình." /><section className="empty-state"><Icon name="shield" /><h2>Không tìm thấy trẻ được liên kết</h2><p>Không thể hiển thị dữ liệu cho trẻ này. Chọn lại từ danh sách được phép theo dõi.</p><Link className="button" to="/monitoring">Xem danh sách của tôi</Link></section></>;
  const s = state.snapshots[selected.id];
  if (!s) return <p role="status">Đang tải thông tin…</p>;
  const status = monitoringPresentation(s, state.connection, now);
  const device = s.deviceTelemetry;
  const deviceFresh = !!device && state.connection === 'connected' && now <= Date.parse(device.freshUntil);
  const critical = state.alerts.find(a => a.childId === selected.id && a.severity === 'critical' && !a.acknowledgement);
  return <>
    <PageHeading title="Theo dõi vị trí" description="Vị trí, vùng an toàn và những cập nhật cần chú ý." action={<Link className="button" to={`/children/${selected.id}/safe-zone`}><Icon name="shield" />Xem vùng an toàn</Link>} />
    <div className="child-grid" aria-label="Chọn trẻ">{state.children.map((c, i) => <button key={c.id} className="child-card" aria-pressed={c.id === selected.id} onClick={() => setParams({ childId: c.id })}><span className={`avatar ${i ? 'blue' : ''}`}>{c.displayName.replace('Bé ', '').slice(0, 2).toUpperCase()}</span><span><span className="child-name">{c.displayName}</span><span className="child-state">{c.id === selected.id ? status.label : 'Xem vị trí'}</span></span><span className={`badge ${c.id === selected.id ? '' : 'neutral'}`}>{c.id === selected.id ? 'Đang xem' : 'Chọn trẻ'}</span></button>)}</div>
    {critical && <div className="banner danger" role="status"><Icon name="alert" /><div><strong>{critical.type === 'sos' ? `${selected.displayName} đã gửi tín hiệu SOS` : `${selected.displayName} đã ra khỏi vùng an toàn`}</strong><p>Cảnh báo chưa đọc · {formatTime(critical.createdAt)}</p></div><Link to={`/alerts?childId=${selected.id}&alertId=${critical.id}`}>Xem cảnh báo</Link></div>}
    {!status.live && <div className="banner warning"><Icon name="wifi" /><div><strong>{status.label}</strong><p>{state.connection === 'disconnected' ? 'Dữ liệu chưa được đồng bộ. Kết nối lại để xác nhận vị trí hiện tại.' : s.location ? `Điểm trên bản đồ là vị trí hợp lệ trước đó lúc ${formatTime(s.location.measuredAt)}. Chưa thể xác nhận vị trí hiện tại.` : 'Chưa có vị trí hợp lệ để hiển thị trên bản đồ.'}</p></div></div>}
    <div className="dashboard-grid"><section className="panel"><div className="panel-head"><div><h2>Vị trí của {selected.displayName}</h2><p>Di chuyển trên bản đồ để xem xung quanh</p></div><span className={`badge ${status.tone}`}>{status.label}</span></div><Suspense fallback={<div className="map-loading" role="status">Đang tải bản đồ…</div>}><TrackingMap key={selected.id} snapshot={s} live={status.live} /></Suspense><div className="map-foot"><span>Cập nhật GPS cuối: <strong>{formatTime(s.location?.measuredAt)}</strong></span><span>{s.location ? `${s.location.position.latitude.toFixed(6)}, ${s.location.position.longitude.toFixed(6)}` : 'Chưa có tọa độ'} · UTC+7</span></div></section>
    <aside className="detail-column"><section className="panel"><div className="panel-head"><h2>Thông tin theo dõi</h2><Icon name="pin" /></div><div className="detail-body"><strong>{selected.displayName}</strong><p className="muted small">{selected.device?.label ?? 'Chưa có thiết bị'}</p><dl className="details"><div><dt>Độ chính xác GPS</dt><dd>{s.location?.accuracyMeters != null ? `± ${s.location.accuracyMeters} m` : 'Chưa xác định'}</dd></div><div><dt>Đồng bộ web cuối</dt><dd>{formatTime(state.lastSyncedAt)}</dd></div></dl><div className={`status-block ${status.tone}`}><Icon name="shield" /><div><strong>{status.membership}</strong><span>{status.status === 'unknown' ? 'Cần dữ liệu hợp lệ để xác nhận.' : 'Theo trạng thái trong mô phỏng.'}</span></div></div></div></section>
    <section className="panel" aria-label="Telemetry thiết bị"><div className="panel-head"><h2>Telemetry thiết bị</h2><span className={`badge ${deviceFresh ? '' : 'neutral'}`}>{!device ? 'Chưa có' : deviceFresh ? 'Mới' : 'Dữ liệu cũ'}</span></div><div className="detail-body"><dl className="details"><div><dt>Tốc độ GPS cuối</dt><dd>{s.location?.speedMetersPerSecond != null ? `${s.location.speedMetersPerSecond.toFixed(1)} m/s` : 'Chưa có'}</dd></div><div><dt>Độ cao GPS cuối</dt><dd>{s.location?.altitude != null ? `${s.location.altitude.value.toFixed(1)} ${s.location.altitude.unit ?? '(chưa rõ đơn vị)'}` : 'Chưa có'}</dd></div><div><dt>Pin thiết bị cuối</dt><dd>{device?.batteryPercent != null ? `${device.batteryPercent.toFixed(0)}%` : 'Chưa có'}</dd></div><div><dt>Device ID</dt><dd className="device-id">{selected.device?.id ?? 'Chưa liên kết'}</dd></div></dl><p className="muted tiny">GPS: {formatTime(s.location?.measuredAt)} · UTC+7</p><p className="muted tiny">Nhận trạng thái thiết bị: {formatTime(device?.receivedAt)} · UTC+7</p><p className="sensor-note">Trạng thái pin mới không xác nhận vị trí GPS còn mới.</p></div></section>
    <section className="panel"><div className="detail-body"><strong>{s.activeZone?.name ?? 'Chưa có vùng hợp lệ'}</strong><p className="muted small">{s.activeZone?.geometry.type === 'circle' ? `Hình tròn · ${s.activeZone.geometry.radiusMeters} m` : s.activeZone ? 'Đa giác · 4 đỉnh' : 'Cần thiết lập vùng an toàn'}</p><Link className="text-button inline-link" to={`/children/${selected.id}/safe-zone`}>Xem thiết lập vùng</Link></div></section></aside></div>
    <section className="panel recent"><div className="panel-head"><h2>Cảnh báo gần đây của {selected.displayName}</h2><Link className="text-button" to={`/alerts?childId=${selected.id}`}>Xem tất cả</Link></div><AlertRows alerts={state.alerts.filter(a => a.childId === selected.id).slice(0, 3)} /></section>
  </>;
}

export function PageHeading({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return <div className="heading-row"><div><p className="eyebrow">KHÔNG GIAN GIA ĐÌNH</p><h1>{title}</h1><p className="muted">{description}</p></div>{action}</div>;
}
