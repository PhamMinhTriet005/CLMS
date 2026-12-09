import type { MonitoringSnapshot } from '../../../contracts';
import type { ClientState } from '../../services/types';

export function monitoringPresentation(snapshot: MonitoringSnapshot, connection: ClientState['connection'], now: number) {
  const expired = snapshot.tracking.freshUntil !== null && now > Date.parse(snapshot.tracking.freshUntil);
  const live = connection === 'connected' && snapshot.tracking.status === 'live' && !expired;
  const label = connection !== 'connected' ? 'Web mất kết nối'
    : expired || snapshot.tracking.status === 'unavailable' ? 'Mất tín hiệu GPS'
    : snapshot.tracking.status === 'no_data' ? 'Chưa có vị trí'
    : snapshot.tracking.status === 'uncertain' ? 'Vị trí chưa xác định' : 'Đang cập nhật';
  const status = live ? snapshot.geofence.status : snapshot.geofence.status === 'not_configured' ? 'not_configured' : 'unknown';
  const membership = status === 'inside' ? 'Trong vùng an toàn' : status === 'outside' ? 'Ngoài vùng an toàn'
    : status === 'not_configured' ? 'Chưa thiết lập vùng an toàn' : 'Chưa thể xác nhận vùng an toàn';
  return { live, label, status, membership, tone: status === 'outside' ? 'danger' : !live || status === 'unknown' ? 'warning' : status === 'not_configured' ? 'neutral' : '' };
}

export const formatTime = (timestamp: string | null | undefined) => timestamp
  ? new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(timestamp)) : 'Chưa có';
export const formatDate = (timestamp: string) => new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(timestamp));
