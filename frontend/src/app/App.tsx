import {Navigate, Outlet, Route, Routes} from 'react-router-dom';
import {ClmsProvider, useClms} from './ClmsProvider';
import {I18nProvider} from '../i18n/I18nContext';
import {LoginPage} from '../features/auth/LoginPage';
import {RegisterPage} from '../features/auth/RegisterPage';
import {LandingPage} from '../features/landing/LandingPage';

function ProtectedRouteOutlet() {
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
  return <Outlet />;
}

function WorkspaceBootstrapView() {
  const {parent, childrenList, signOut} = useClms();
  return (
    <main id="main" className="workspace-content">
      <div className="panel panel-body">
        <h1>Welcome, {parent?.fullName}</h1>
        <p className="muted" style={{marginTop: 8}}>
          Signed in as @{parent?.username}. Linked children: {childrenList.length}.
        </p>
        <div style={{marginTop: 16}}>
          <button type="button" className="btn" onClick={signOut}>
            Sign out
          </button>
        </div>
      </div>
    </main>
  );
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
        <Route element={<ProtectedRouteOutlet />}>
          <Route path="/monitoring" element={<WorkspaceBootstrapView />} />
          <Route path="/zones" element={<WorkspaceBootstrapView />} />
          <Route path="/children/:childId/safe-zone" element={<WorkspaceBootstrapView />} />
          <Route path="/alerts" element={<WorkspaceBootstrapView />} />
          <Route path="/history" element={<WorkspaceBootstrapView />} />
          <Route path="/family" element={<WorkspaceBootstrapView />} />
          <Route path="/settings" element={<WorkspaceBootstrapView />} />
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
