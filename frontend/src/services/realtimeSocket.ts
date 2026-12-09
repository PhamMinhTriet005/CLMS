import type {WsConnectionStatus, WsServerEvent} from '../types/clms';

const apiBaseUrl =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '/api/v1';

function buildWebSocketUrl(token: string): string {
  const encoded = encodeURIComponent(token);
  if (apiBaseUrl.startsWith('https://')) {
    return `${apiBaseUrl.replace('https://', 'wss://')}/realtime/ws?token=${encoded}`;
  }
  if (apiBaseUrl.startsWith('http://')) {
    return `${apiBaseUrl.replace('http://', 'ws://')}/realtime/ws?token=${encoded}`;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}${apiBaseUrl}/realtime/ws?token=${encoded}`;
}

export interface RealtimeSocketHandlers {
  onStatusChange: (status: WsConnectionStatus) => void;
  onEvent: (event: WsServerEvent) => void;
}

/**
 * Manages the parent WebSocket connection with automatic heartbeat pings
 * and exponential backoff reconnection.
 */
export class RealtimeSocketClient {
  private socket: WebSocket | null = null;
  private pingTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private closedByCaller = false;
  private attempt = 0;
  private readonly handlers: RealtimeSocketHandlers;

  constructor(handlers: RealtimeSocketHandlers) {
    this.handlers = handlers;
  }

  connect(token: string): void {
    this.disconnect();
    this.closedByCaller = false;
    this.attempt = 0;
    this.openSocket(token);
  }

  disconnect(): void {
    this.closedByCaller = true;
    this.clearTimers();
    if (this.socket) {
      try {
        this.socket.close();
      } catch {
        // Ignore close failures on already closed sockets.
      }
      this.socket = null;
    }
    this.handlers.onStatusChange('disconnected');
  }

  private openSocket(token: string): void {
    if (this.closedByCaller || typeof WebSocket === 'undefined') {
      return;
    }

    const ws = new WebSocket(buildWebSocketUrl(token));
    this.socket = ws;

    ws.onopen = () => {
      this.attempt = 0;
      this.handlers.onStatusChange('connected');
      this.pingTimer = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send('ping');
        }
      }, 20_000);
    };

    ws.onmessage = (message) => {
      try {
        const parsed = JSON.parse(String(message.data)) as WsServerEvent;
        if (parsed.type !== 'pong') {
          this.handlers.onEvent(parsed);
        }
      } catch {
        // Ignore malformed server frames cleanly.
      }
    };

    ws.onclose = () => {
      this.clearTimers();
      this.socket = null;
      if (this.closedByCaller) {
        this.handlers.onStatusChange('disconnected');
        return;
      }
      this.handlers.onStatusChange('reconnecting');
      const delay = Math.min(15_000, 1_000 * 2 ** this.attempt);
      this.attempt += 1;
      this.reconnectTimer = window.setTimeout(() => this.openSocket(token), delay);
    };

    ws.onerror = () => {
      // `onclose` handles reconnection state cleanly.
    };
  }

  private clearTimers(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
}
