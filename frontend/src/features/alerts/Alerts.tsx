import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { Alert } from '../../../contracts';
import { useData } from '../../app/provider';
import { Icon } from '../../components/Icon';
import { Modal } from '../../components/Modal';
import { formatDate, formatTime } from '../monitoring/presentation';

export const alertLabels: Record<Alert['type'], string> = { sos: 'Tín hiệu SOS', geofence_exit: 'Ra khỏi vùng an toàn', tracking_unavailable: 'Mất tín hiệu vị trí', location_uncertain: 'Vị trí chưa xác định' };

export function AlertRows({ alerts }: { alerts: Alert[] }) {
  const { state } = useData();
  if (!alerts.length) return <p className="list-empty">Không có cảnh báo phù hợp.</p>;
  return <>{alerts.map(a => <div className="alert-row" key={a.id}><span className={`alert-symbol ${a.severity === 'critical' ? 'danger' : ''}`}><Icon name={a.type === 'sos' ? 'bell' : a.type === 'geofence_exit' ? 'shield' : 'wifi'} /></span><div className="alert-copy"><strong>{alertLabels[a.type]}</strong><small>{state.children.find(c => c.id === a.childId)?.displayName} · {a.acknowledgement ? 'Đã đọc' : 'Chưa đọc'}</small></div><span className="alert-time">{formatTime(a.createdAt)}<br />{formatDate(a.createdAt)}</span><Link className="alert-open" to={`/alerts?alertId=${encodeURIComponent(a.id)}&childId=${encodeURIComponent(a.childId)}`} aria-label={`Chi tiết ${alertLabels[a.type]} ${state.children.find(c => c.id === a.childId)?.displayName}`}>Chi tiết</Link></div>)}</>;
}
export function AlertsPage() {
  const { state, service } = useData();
  const [params, setParams] = useSearchParams();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const filter = params.get('status') ?? 'all';
  const childId = params.get('childId') ?? 'all';
  const current = state.alerts.find(a => a.id === params.get('alertId'));
  const visible = state.alerts.filter(a => (childId === 'all' || a.childId === childId) && (filter === 'all' || (filter === 'unacknowledged' ? !a.acknowledgement : !!a.acknowledgement)));
  const change = (key: string, value: string) => { const next = new URLSearchParams(params); next.delete('alertId'); next.set(key, value); setParams(next); setError(''); };
  const close = () => { const next = new URLSearchParams(params); next.delete('alertId'); setParams(next); setError(''); };
  async function acknowledge() {
    if (!current) return;
    setPending(true); setError('');
    try { await service.acknowledge(current.id); } catch (e) { setError(e instanceof Error ? e.message : 'Chưa thể xác nhận cảnh báo.'); }
    finally { setPending(false); }
  }
  return <>
    <div className="heading-row"><div><p className="eyebrow">THÔNG TIN CẦN CHÚ Ý</p><h1>Cảnh báo</h1><p className="muted">Xem sự kiện và xác nhận những cảnh báo đã đọc.</p></div><span className="badge warning">{state.alerts.filter(a => !a.acknowledgement).length} chưa đọc</span></div>
    <div className="filters"><div className="filter-tabs" aria-label="Lọc trạng thái">{[['all', 'Tất cả'], ['unacknowledged', 'Chưa đọc'], ['acknowledged', 'Đã đọc']].map(([value, label]) => <button key={value} aria-pressed={filter === value} onClick={() => change('status', value)}>{label}</button>)}</div><label className="sr-only" htmlFor="alert-child">Lọc theo trẻ</label><select id="alert-child" value={childId} onChange={e => change('childId', e.target.value)}><option value="all">Tất cả trẻ</option>{state.children.map(c => <option key={c.id} value={c.id}>{c.displayName}</option>)}</select></div>
    <section className="panel alert-list"><AlertRows alerts={visible} /></section>
    <p className="muted small" style={{ marginTop: 16 }}>Xác nhận đã đọc không có nghĩa tình huống đã được giải quyết.</p>
    {params.has('alertId') && !current && <div className="banner warning" role="status">Không tìm thấy cảnh báo được phép truy cập.</div>}
    {current && <Modal title={alertLabels[current.type]} onClose={close}><span className={`badge ${current.severity === 'critical' ? 'danger' : 'warning'}`}>{current.severity === 'critical' ? 'Cần chú ý ngay' : 'Cần kiểm tra'}</span><div className="modal-detail"><p><strong>Trẻ:</strong> {state.children.find(c => c.id === current.childId)?.displayName}</p><p><strong>Thời gian:</strong> {formatTime(current.createdAt)} · {formatDate(current.createdAt)} · UTC+7</p><p><strong>Vị trí sự kiện:</strong> {current.location ? `${current.location.latitude.toFixed(6)}, ${current.location.longitude.toFixed(6)}` : 'Không có vị trí xác nhận'}</p><p><strong>Trạng thái:</strong> {current.acknowledgement ? 'Đã xác nhận đã đọc' : 'Chưa đọc'}</p></div><p className="muted small">Xác nhận đã đọc không kết luận trẻ đã an toàn.</p>{error && <p className="field-error" role="alert">{error}</p>}<div className="modal-actions"><Link className="button" to={`/monitoring?childId=${current.childId}`}>Xem trẻ trên bản đồ</Link><button className="button primary" disabled={pending || !!current.acknowledgement || state.connection === 'disconnected'} onClick={acknowledge}>{pending ? 'Đang xác nhận…' : current.acknowledgement ? 'Đã đọc' : 'Xác nhận đã đọc'}</button></div></Modal>}
  </>;
}
