import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {ApiClientError, ClmsApiClient} from '../services/apiClient';
import {RealtimeSocketClient} from '../services/realtimeSocket';
import type {
  AlertEvent,
  ChildInvitation,
  ChildProfile,
  Coordinate,
  LocationPoint,
  ParentAccount,
  RegisterRequest,
  SafeZone,
  TrackingDevice,
  WsConnectionStatus,
  WsServerEvent,
} from '../types/clms';

const ACCESS_TOKEN_KEY = 'clms.accessToken';

let currentMfaToken: string | null = null;

function readStoredToken(): string | null {
  try {
    return sessionStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null;
  }
}

function saveStoredToken(token: string | null): void {
  try {
    if (token) {
      sessionStorage.setItem(ACCESS_TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(ACCESS_TOKEN_KEY);
    }
  } catch {
    // Ignore storage constraints in restricted environments.
  }
}

export interface ClmsContextValue {
  api: ClmsApiClient;
  parent: ParentAccount | null;
  authReady: boolean;
  childrenList: ChildProfile[];
  invitations: ChildInvitation[];
  allDevices: TrackingDevice[];
  devicesByChild: Record<string, TrackingDevice[]>;
  locationsByChild: Record<string, LocationPoint | null>;
  trailsByChild: Record<string, Coordinate[]>;
  zonesByChild: Record<string, SafeZone[]>;
  alerts: AlertEvent[];
  wsStatus: WsConnectionStatus;
  lastSyncedAt: string | null;
  now: number;
  setMfaToken: (token: string | null) => void;
  signIn: (username: string, password: string) => Promise<void>;
  signUp: (payload: RegisterRequest) => Promise<void>;
  signOut: () => void;
  refreshAll: () => Promise<void>;
  refreshChildZones: (childId: string) => Promise<void>;
  acknowledgeAlert: (alertId: string) => Promise<void>;
  resolveAlert: (alertId: string) => Promise<void>;
}

const ClmsContext = createContext<ClmsContextValue | null>(null);

/**
 * Provides authenticated CLMS parent state, REST API client, live WebSocket updates,
 * and a 1-second monotonic clock for 10-second signal-freshness rendering.
 */
export function ClmsProvider({children}: {children: ReactNode}) {
  const [accessToken, setAccessToken] = useState<string | null>(readStoredToken);
  const [parent, setParent] = useState<ParentAccount | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [childrenList, setChildrenList] = useState<ChildProfile[]>([]);
  const [invitations, setInvitations] = useState<ChildInvitation[]>([]);
  const [allDevices, setAllDevices] = useState<TrackingDevice[]>([]);
  const [devicesByChild, setDevicesByChild] = useState<Record<string, TrackingDevice[]>>({});
  const [locationsByChild, setLocationsByChild] = useState<Record<string, LocationPoint | null>>(
    {},
  );
  const [trailsByChild, setTrailsByChild] = useState<Record<string, Coordinate[]>>({});
  const [zonesByChild, setZonesByChild] = useState<Record<string, SafeZone[]>>({});
  const [alerts, setAlerts] = useState<AlertEvent[]>([]);
  const [wsStatus, setWsStatus] = useState<WsConnectionStatus>('disconnected');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [now, setNow] = useState<number>(() => Date.now());

  const api = useMemo(
    () =>
      new ClmsApiClient(
        () => accessToken ?? readStoredToken(),
        () => currentMfaToken,
      ),
    [accessToken],
  );

  const handleWsEvent = useCallback((event: WsServerEvent) => {
    if (event.type === 'location.updated') {
      const payload = event.data;
      setLocationsByChild((prev) => ({
        ...prev,
        [payload.childId]: {
          childId: payload.childId,
          deviceId: payload.deviceId,
          timestamp: payload.timestamp,
          latitude: payload.latitude,
          longitude: payload.longitude,
          accuracyMeters: payload.accuracyMeters ?? prev[payload.childId]?.accuracyMeters ?? 5,
          speedMps: payload.speedMps ?? null,
          altitudeMeters: payload.altitudeMeters ?? null,
          batteryLevel: payload.batteryLevel ?? prev[payload.childId]?.batteryLevel ?? null,
          networkStatus: payload.networkStatus ?? prev[payload.childId]?.networkStatus ?? 'ONLINE',
          activity: payload.activity ?? null,
          source: payload.source ?? 'GPS',
          zoneStates: payload.zoneStates ?? null,
          geofenceStatus: payload.geofenceStatus ?? null,
          geofenceVotes: payload.geofenceVotes ?? null,
          voterDisagreement: payload.voterDisagreement ?? false,
          isStale: false,
        },
      }));
      setTrailsByChild((prev) => {
        const existing = prev[payload.childId] ?? [];
        const nextPoint: Coordinate = {
          latitude: payload.latitude,
          longitude: payload.longitude,
        };
        return {...prev, [payload.childId]: [...existing, nextPoint].slice(-40)};
      });
      setLastSyncedAt(new Date().toISOString());
      return;
    }

    if (event.type === 'alert.created') {
      const incoming = event.data;
      setAlerts((prev) => {
        const filtered = prev.filter((item) => item.alertId !== incoming.alertId);
        return [incoming, ...filtered].sort(
          (a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt),
        );
      });
    }
  }, []);

  const refreshChildZones = useCallback(
    async (childId: string) => {
      const zones = await api.listSafeZones(childId);
      setZonesByChild((prev) => ({...prev, [childId]: zones}));
    },
    [api],
  );

  const refreshAllWithClient = useCallback(async (client: ClmsApiClient) => {
    const [me, children, pendingInvites, registeredDevices] = await Promise.all([
      client.getMe(),
      client.listChildren(),
      client.listPendingInvitations().catch(() => [] as ChildInvitation[]),
      client.listAllDevices().catch(() => [] as TrackingDevice[]),
    ]);
    setParent(me);
    setChildrenList(children);
    setInvitations(pendingInvites);
    setAllDevices(registeredDevices);

    const nextDevices: Record<string, TrackingDevice[]> = {};
    const nextLocations: Record<string, LocationPoint | null> = {};
    const nextZones: Record<string, SafeZone[]> = {};
    const mergedAlerts: AlertEvent[] = [];

    await Promise.all(
      children.map(async (child) => {
        const [devices, zones, childAlerts, latest] = await Promise.all([
          client.listDevices(child.childId).catch(() => [] as TrackingDevice[]),
          client.listSafeZones(child.childId).catch(() => [] as SafeZone[]),
          client.listAlerts(child.childId, 100).catch(() => [] as AlertEvent[]),
          client.getLatestLocation(child.childId).catch((err) => {
            if (err instanceof ApiClientError && err.code === 'LOCATION_NOT_FOUND') {
              return null;
            }
            return null;
          }),
        ]);
        nextDevices[child.childId] = devices;
        nextZones[child.childId] = zones;
        nextLocations[child.childId] = latest;
        mergedAlerts.push(...childAlerts);
      }),
    );

    mergedAlerts.sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt));
    setDevicesByChild(nextDevices);
    setZonesByChild(nextZones);
    setLocationsByChild(nextLocations);
    setAlerts(mergedAlerts);
    setLastSyncedAt(new Date().toISOString());
  }, []);

  const refreshAll = useCallback(async () => {
    if (!accessToken) {
      return;
    }
    await refreshAllWithClient(api);
  }, [accessToken, api, refreshAllWithClient]);

  const signOut = useCallback(() => {
    currentMfaToken = null;
    saveStoredToken(null);
    setAccessToken(null);
    setParent(null);
    setChildrenList([]);
    setInvitations([]);
    setAllDevices([]);
    setDevicesByChild({});
    setLocationsByChild({});
    setTrailsByChild({});
    setZonesByChild({});
    setAlerts([]);
    setWsStatus('disconnected');
    setLastSyncedAt(null);
  }, []);

  const signIn = useCallback(
    async (username: string, password: string) => {
      const loginClient = new ClmsApiClient(() => null);
      const result = await loginClient.login(username, password);
      saveStoredToken(result.accessToken);
      setAccessToken(result.accessToken);
      setParent(result.parent);
      const authedClient = new ClmsApiClient(
        () => result.accessToken,
        () => currentMfaToken,
      );
      await refreshAllWithClient(authedClient);
    },
    [refreshAllWithClient],
  );

  const signUp = useCallback(
    async (payload: RegisterRequest) => {
      const anonClient = new ClmsApiClient(() => null);
      await anonClient.register(payload);
      await signIn(payload.username, payload.password);
    },
    [signIn],
  );

  const acknowledgeAlert = useCallback(
    async (alertId: string) => {
      const updated = await api.acknowledgeAlert(alertId);
      setAlerts((prev) => prev.map((item) => (item.alertId === alertId ? updated : item)));
    },
    [api],
  );

  const resolveAlert = useCallback(
    async (alertId: string) => {
      const updated = await api.resolveAlert(alertId);
      setAlerts((prev) => prev.map((item) => (item.alertId === alertId ? updated : item)));
    },
    [api],
  );

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      if (accessToken) {
        try {
          const client = new ClmsApiClient(
            () => accessToken,
            () => currentMfaToken,
          );
          await refreshAllWithClient(client);
        } catch {
          if (active) {
            signOut();
          }
        }
      }
      if (active) {
        setAuthReady(true);
      }
    };
    void bootstrap();
    return () => {
      active = false;
    };
  }, [accessToken, refreshAllWithClient, signOut]);

  useEffect(() => {
    if (!accessToken || !parent) {
      return;
    }
    const socket = new RealtimeSocketClient({
      onStatusChange: setWsStatus,
      onEvent: handleWsEvent,
    });
    socket.connect(accessToken);
    return () => {
      socket.disconnect();
    };
  }, [accessToken, parent, handleWsEvent]);

  useEffect(() => {
    if (!parent) {
      return;
    }
    const clockTimer = window.setInterval(() => setNow(Date.now()), 1_000);
    const pollIntervalMs = wsStatus === 'connected' ? 60_000 : 15_000;
    const pollTimer = window.setInterval(() => {
      void refreshAll().catch(() => undefined);
    }, pollIntervalMs);
    return () => {
      window.clearInterval(clockTimer);
      window.clearInterval(pollTimer);
    };
  }, [parent, refreshAll, wsStatus]);

  const setMfaToken = useCallback((token: string | null) => {
    currentMfaToken = token;
  }, []);

  return (
    <ClmsContext.Provider
      value={{
        api,
        parent,
        authReady,
        childrenList,
        invitations,
        allDevices,
        devicesByChild,
        locationsByChild,
        trailsByChild,
        zonesByChild,
        alerts,
        wsStatus,
        lastSyncedAt,
        now,
        setMfaToken,
        signIn,
        signUp,
        signOut,
        refreshAll,
        refreshChildZones,
        acknowledgeAlert,
        resolveAlert,
      }}
    >
      {children}
    </ClmsContext.Provider>
  );
}

/** Access the CLMS application store and REST API client. */
export function useClms(): ClmsContextValue {
  const ctx = useContext(ClmsContext);
  if (!ctx) {
    throw new Error('ClmsProvider is required');
  }
  return ctx;
}
