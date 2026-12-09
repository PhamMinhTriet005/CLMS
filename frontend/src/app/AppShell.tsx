import {useState} from 'react';
import {Link, NavLink, Outlet} from 'react-router-dom';
import {
  Bell,
  Clock,
  LogOut,
  MapPin,
  Menu,
  Radar,
  Settings,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {useClms} from './ClmsProvider';
import {BrandLogoSvg} from '../components/Illustrations';
import {LanguageSwitch, useI18n} from '../i18n/I18nContext';

/** Child avatar accent palette. */
export const CHILD_CARD_PALETTE = [
  '#1A73E8',
  '#1967D2',
  '#188038',
  '#E37400',
  '#9334E6',
  '#007B83',
  '#3F51B5',
] as const;

/** Authenticated parent workspace shell styled after Google Account / Microsoft 365. */
export function AppShell() {
  const {parent, childrenList, alerts, wsStatus, now, signOut} = useClms();
  const {t} = useI18n();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const openAlertsCount = alerts.filter((item) => item.alertStatus === 'OPEN').length;
  const initials = (parent?.fullName ?? 'PA')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const wsBadgeClass =
    wsStatus === 'connected'
      ? 'badge badge-success'
      : wsStatus === 'reconnecting'
        ? 'badge badge-warning'
        : 'badge badge-danger';

  const wsLabel =
    wsStatus === 'connected'
      ? t.monitoring.wsConnected
      : wsStatus === 'reconnecting'
        ? t.monitoring.wsReconnecting
        : t.monitoring.wsDisconnected;

  return (
    <div className="workspace-shell">
      <aside className={`workspace-sidebar ${drawerOpen ? 'open' : ''}`}>
        <div className="sidebar-brand-row">
          <Link className="brand-lockup" to="/" onClick={() => setDrawerOpen(false)}>
            <BrandLogoSvg size={36} />
            <span>{t.common.brandName}</span>
          </Link>
          {drawerOpen && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              aria-label="Close navigation"
              onClick={() => setDrawerOpen(false)}
            >
              <X size={18} />
            </button>
          )}
        </div>

        <div>
          <p className="sidebar-section-label">{t.nav.familyWorkspace}</p>
          <nav className="sidebar-nav" aria-label="Workspace navigation">
            <NavLink
              to="/monitoring"
              className={({isActive}) => `sidebar-link ${isActive ? 'active' : ''}`}
              onClick={() => setDrawerOpen(false)}
            >
              <MapPin size={18} />
              <span>{t.nav.monitoring}</span>
            </NavLink>
            <NavLink
              to="/zones"
              className={({isActive}) => `sidebar-link ${isActive ? 'active' : ''}`}
              onClick={() => setDrawerOpen(false)}
            >
              <Radar size={18} />
              <span>{t.nav.safeZones}</span>
            </NavLink>
            <NavLink
              to="/alerts"
              className={({isActive}) => `sidebar-link ${isActive ? 'active' : ''}`}
              onClick={() => setDrawerOpen(false)}
            >
              <Bell size={18} />
              <span>{t.nav.alerts}</span>
              {openAlertsCount > 0 && <span className="sidebar-count">{openAlertsCount}</span>}
            </NavLink>
            <NavLink
              to="/history"
              className={({isActive}) => `sidebar-link ${isActive ? 'active' : ''}`}
              onClick={() => setDrawerOpen(false)}
            >
              <Clock size={18} />
              <span>{t.nav.history}</span>
            </NavLink>
            <NavLink
              to="/family"
              className={({isActive}) => `sidebar-link ${isActive ? 'active' : ''}`}
              onClick={() => setDrawerOpen(false)}
            >
              <Users size={18} />
              <span>{t.nav.family}</span>
            </NavLink>
            <NavLink
              to="/settings"
              className={({isActive}) => `sidebar-link ${isActive ? 'active' : ''}`}
              onClick={() => setDrawerOpen(false)}
            >
              <Settings size={18} />
              <span>{t.nav.settings}</span>
            </NavLink>
          </nav>
        </div>

        <div className="sidebar-footer">
          <div className="sidebar-account">
            <span className="avatar-circle" style={{background: '#1A73E8'}}>
              {initials}
            </span>
            <div style={{minWidth: 0, flex: 1}}>
              <strong
                style={{
                  display: 'block',
                  fontSize: '0.84rem',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {parent?.fullName}
              </strong>
              <span className="tiny muted">@{parent?.username}</span>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              aria-label={t.common.signOut}
              title={t.common.signOut}
              onClick={signOut}
            >
              <LogOut size={16} />
            </button>
          </div>
          <div
            className="tiny muted"
            style={{marginTop: 10, paddingTop: 8, borderTop: '1px solid var(--color-border-subtle)'}}
            title={t.common.logoCreditNotice}
          >
            Logo ©{' '}
            <a
              href="https://hcmut.edu.vn/gioi-thieu/nhan-dien-thuong-hieu"
              target="_blank"
              rel="noopener noreferrer"
              style={{color: 'var(--color-primary)', fontWeight: 500}}
            >
              {t.common.logoCreditLabel}
            </a>
          </div>
        </div>
      </aside>

      <div className="workspace-main-col">
        <header className="workspace-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="btn btn-ghost btn-sm mobile-menu-btn"
              aria-label="Open navigation"
              onClick={() => setDrawerOpen(true)}
            >
              <Menu size={18} />
            </button>
            <span>
              <strong>{t.nav.familyWorkspace}</strong> · {childrenList.length}{' '}
              {childrenList.length === 1 ? 'child' : 'children'}
            </span>
          </div>

          <div className="topbar-right">
            <span className="tiny muted mono">
              {new Date(now).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </span>

            <span className={wsBadgeClass}>
              {wsStatus === 'connected' ? <Wifi size={13} /> : <WifiOff size={13} />}
              {wsLabel}
            </span>

            <LanguageSwitch />

            <Link
              to="/alerts"
              className="btn btn-sm"
              aria-label={t.nav.alerts}
              style={{position: 'relative'}}
            >
              <Bell size={15} />
              {openAlertsCount > 0 && (
                <span className="badge badge-danger" style={{padding: '1px 6px'}}>
                  {openAlertsCount}
                </span>
              )}
            </Link>
          </div>
        </header>

        <main id="main" className="workspace-content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
