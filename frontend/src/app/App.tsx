import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, Route, Routes, useMatch, useSearchParams } from 'react-router-dom';
import { useData } from './provider';
import { Icon } from '../components/Icon';
import { Modal } from '../components/Modal';
import { Login } from '../features/auth/Login';
import { Dashboard } from '../features/monitoring/Dashboard';
import { AlertsPage } from '../features/alerts/Alerts';
import { ZoneOverview } from '../features/zones/ZoneOverview';
import { formatTime } from '../features/monitoring/presentation';

function ProtectedLayout() {
  const { state, service, now } = useData();
  const [help, setHelp] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const announced = useRef(new Set<string>());
  const [params] = useSearchParams();
  const zoneMatch = useMatch('/children/:childId/safe-zone');
  const childId = zoneMatch?.params.childId ?? params.get('childId') ?? state.children[0]?.id;
  const unread = state.alerts.filter(a => !a.acknowledgement).length;
  useEffect(() => {
    if (!state.session) { announced.current.clear(); return; }
    const critical = state.alerts.filter(a => a.severity === 'critical' && !a.acknowledgement && !announced.current.has(a.id));
    state.alerts.forEach(a => announced.current.add(a.id));
    if (critical.length) setAnnouncement(`${critical.length} cảnh báo cần chú ý. Mở danh sách cảnh báo để xem chi tiết.`);
  }, [state.alerts, state.session]);
  if (!state.session) return <Navigate to="/login" replace />;
  return <div className="shell"><aside className="sidebar"><Link className="brand" to="/monitoring" aria-label="CLMS theo dõi gia đình"><span className="brand-mark"><Icon name="pin" /></span><span>CLMS<small>Kết nối gia đình</small></span></Link><div><p className="nav-label">KHÔNG GIAN GIA ĐÌNH</p><nav className="nav" aria-label="Điều hướng chính"><NavLink to="/monitoring"><Icon name="map" />Theo dõi vị trí</NavLink><NavLink to={`/children/${childId ?? ''}/safe-zone`}><Icon name="shield" />Vùng an toàn</NavLink><NavLink to="/alerts"><Icon name="bell" />Cảnh báo{unread > 0 && <span className="nav-count">{unread}</span>}</NavLink></nav></div><div className="sidebar-bottom"><div className="sidebar-note"><strong>Luôn rõ trạng thái</strong>Vị trí cũ được đánh dấu khi mất tín hiệu.<button onClick={() => setHelp(true)}>Tìm hiểu trạng thái</button></div><div className="account"><span className="avatar dark">PH</span><div><strong>{state.session.parent.displayName}</strong><small>Phụ huynh</small></div><button onClick={() => service.signOut()} aria-label="Đăng xuất"><Icon name="logout" /></button></div></div></aside><div className="workspace"><header className="topbar"><div>Không gian gia đình <strong>· {state.children.length} trẻ</strong></div><div className="topbar-actions"><span className="clock">{formatTime(new Date(now).toISOString())} · UTC+7</span><span className={`connection ${state.connection === 'disconnected' ? 'is-offline' : ''}`}><Icon name="wifi" />{state.connection === 'connected' ? 'Đã kết nối' : 'Mất kết nối'}</span><Link className="icon-button" to="/alerts" aria-label="Mở cảnh báo"><Icon name="bell" />{unread > 0 && <span className="notification-count">{unread}</span>}</Link><button className="icon-button mobile-logout" onClick={() => service.signOut()} aria-label="Đăng xuất"><Icon name="logout" /></button></div></header><main id="main" tabIndex={-1}><Outlet /><footer className="page-footer"><span>CLMS · Web dành cho phụ huynh</span></footer></main></div><div className="sr-only" aria-live="assertive" aria-atomic="true">{announcement}</div>{help && <Modal title="Hiểu trạng thái theo dõi" onClose={() => setHelp(false)}><div className="modal-detail"><p><strong>Mất tín hiệu:</strong> hơn 10 giây không có vị trí GPS hợp lệ mới.</p><p><strong>Vị trí chưa xác định:</strong> chưa đủ thông tin để xác nhận.</p><p><strong>Web mất kết nối:</strong> dữ liệu trên trang chưa được xác nhận là hiện tại.</p><p><strong>Pin thiết bị:</strong> có thời gian cập nhật riêng và không chứng minh GPS còn mới.</p></div><button className="button primary" onClick={() => setHelp(false)}>Đã hiểu</button></Modal>}</div>;
}

export function AppRoutes() {
  return <><a className="skip-link" href="#main">Đến nội dung chính</a><Routes><Route path="/login" element={<Login />} /><Route element={<ProtectedLayout />}><Route path="/monitoring" element={<Dashboard />} /><Route path="/alerts" element={<AlertsPage />} /><Route path="/children/:childId/safe-zone" element={<ZoneOverview />} /></Route><Route path="*" element={<Navigate to="/monitoring" replace />} /></Routes></>;
}
