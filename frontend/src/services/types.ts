import type { Alert, Child, MonitoringSnapshot, SafeZoneInput, Session, ZoneMutation, ZoneResource } from '../../contracts';
export type { ZoneMutation, ZoneResource } from '../../contracts';

export interface ClientState {
  session: Session | null;
  children: Child[];
  snapshots: Record<string, MonitoringSnapshot>;
  alerts: Alert[];
  connection: 'connected' | 'disconnected';
  lastSyncedAt: string | null;
}
export interface ClmsService {
  readonly mode: 'live';
  restore?(): Promise<void>;
  getState(): ClientState;
  subscribe(listener: () => void): () => void;
  signIn(email: string, password: string): Promise<void>;
  signOut(): void;
  acknowledge(alertId: string): Promise<void>;
  getZone(childId: string): Promise<ZoneResource>;
  saveZone(childId: string, input: SafeZoneInput, options: ZoneMutation): Promise<ZoneResource>;
  deleteZone(childId: string, options: ZoneMutation): Promise<ZoneResource>;
  verifyMfa(challengeId: string, code: string): Promise<void>;
}
export class ServiceError extends Error {
  constructor(public code: string, message: string, public details?: { challengeId?: string; currentRevision?: number; fieldErrors?: Record<string, string> }) { super(message); this.name = 'ServiceError'; }
}
