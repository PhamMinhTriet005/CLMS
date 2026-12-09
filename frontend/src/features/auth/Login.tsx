import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { useData } from '../../app/provider';
import { Icon } from '../../components/Icon';

export function Login() {
  const { service, state } = useData();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  if (state.session) return <Navigate to="/monitoring" replace />;
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setPending(true);
    try { await service.signIn(username, password); } catch (e) { setError(e instanceof Error ? e.message : 'Chưa thể đăng nhập.'); }
    finally { setPending(false); }
  }
  return <main id="main" className="login"><section className="login-intro"><div className="brand"><span className="brand-mark"><Icon name="pin" /></span><div>CLMS<small>Kết nối gia đình</small></div></div><div><p className="eyebrow">DÀNH CHO PHỤ HUYNH</p><h1>Theo dõi vị trí.<br />Nhận cảnh báo kịp thời.</h1><p>Xem vị trí của trẻ, theo dõi vùng an toàn và những tín hiệu cần chú ý trong không gian gia đình.</p><div className="login-illustration"><Icon name="shield" /><strong>Vị trí và trạng thái rõ ràng</strong><p>GPS và cảm biến có thời gian cập nhật riêng. Mất tín hiệu luôn được hiển thị.</p></div></div><small>Children's Location Monitoring System</small></section><section className="login-form-area"><form className="login-form" onSubmit={submit}><p className="eyebrow">CHÀO MỪNG BẠN</p><h2>Đăng nhập</h2><p className="muted">Đăng nhập bằng tài khoản phụ huynh đã được cấp.</p><div className="field"><label htmlFor="username">Tên đăng nhập</label><input id="username" value={username} onChange={e=>setUsername(e.target.value)} autoComplete="username" required /></div><div className="field"><label htmlFor="password">Mật khẩu</label><input id="password" type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete="current-password" required /></div>{error&&<p className="field-error" role="alert">{error}</p>}<button className="button primary block" disabled={pending} type="submit">{pending?'Đang đăng nhập…':'Đăng nhập'}</button></form></section></main>;
}
