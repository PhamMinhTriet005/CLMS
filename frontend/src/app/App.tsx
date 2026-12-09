import {Navigate, Route, Routes} from 'react-router-dom';
import {AppShell} from './AppShell';
import {ClmsProvider, useClms} from './ClmsProvider';
import {I18nProvider} from '../i18n/I18nContext';
import {AlertsPage} from '../features/alerts/AlertsPage';
import {LoginPage} from '../features/auth/LoginPage';
import {RegisterPage} from '../features/auth/RegisterPage';
import {FamilyPage} from '../features/family/FamilyPage';
import {HistoryPage} from '../features/history/HistoryPage';
import {LandingPage} from '../features/landing/LandingPage';
import {MonitoringPage} from '../features/monitoring/MonitoringPage';
import {SettingsPage} from '../features/settings/SettingsPage';
import {ZonesPage} from '../features/zones/ZonesPage';

function ProtectedShell() {
  const {parent, authReady} = useClms();
  if (!authReady) {
    return (
      <div className="empty-box" role="status">
        Loading workspace...
      </div>
    );
  }
  if (!parent) {
    return <Navigate to="/login" replace />;
  }
  return <AppShell />;
}

/** Root application router linking public landing/auth pages and parent workspace. */
export function AppRoutes() {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to main content
      </a>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route element={<ProtectedShell />}>
          <Route path="/monitoring" element={<MonitoringPage />} />
          <Route path="/zones" element={<ZonesPage />} />
          <Route path="/children/:childId/safe-zone" element={<ZonesPage />} />
          <Route path="/alerts" element={<AlertsPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/family" element={<FamilyPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

/** Top-level providers wrapping the router. */
export function AppRoot() {
  return (
    <I18nProvider>
      <ClmsProvider>
        <AppRoutes />
      </ClmsProvider>
    </I18nProvider>
  );
}
