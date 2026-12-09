import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { ClmsService } from '../services/types';
import { createLiveService } from '../services/live';

export function monotonicClock() {
  const wall = Date.now(); const start = performance.now();
  return () => wall + performance.now() - start;
}
const DataContext = createContext<{ service: ClmsService; now: number } | null>(null);
export function DataProvider({ children, service: supplied }: { children: ReactNode; service?: ClmsService }) {
  const [clock] = useState(monotonicClock);
  const [service] = useState(() => supplied ?? createLiveService());
  const [now, setNow] = useState(clock);
  useEffect(() => { void service.restore?.(); }, [service]);
  useEffect(() => {
    const update = () => { setNow(clock()); };
    const timer = window.setInterval(update, 1_000);
    const onVisibility = () => { if (document.visibilityState === 'visible') update(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', update);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onVisibility); window.removeEventListener('focus', update); };
  }, [clock, service]);
  return <DataContext.Provider value={{ service, now }}>{children}</DataContext.Provider>;
}
export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('DataProvider is required');
  const state = useSyncExternalStore(ctx.service.subscribe, ctx.service.getState);
  return { ...ctx, state };
}
