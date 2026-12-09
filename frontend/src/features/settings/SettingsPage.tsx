import {useCallback, useEffect, useState, type FormEvent} from 'react';
import QRCode from 'qrcode';
import {Activity, AlertTriangle, CheckCircle2, KeyRound, RefreshCw, ShieldCheck, User} from 'lucide-react';
import {useClms} from '../../app/ClmsProvider';
import {useI18n} from '../../i18n/I18nContext';
import type {HealthStatus, MfaStatusResponse, TotpEnrollResponse} from '../../types/clms';
import {formatDateTime} from '../monitoring/freshness';

/** Parent account settings, password change, TOTP MFA enrollment, and account/service status. */
export function SettingsPage() {
  const {
    api,
    parent,
    childrenList,
    allDevices,
    wsStatus,
    lastSyncedAt,
    refreshAll,
    setMfaToken,
  } = useClms();
  const {t} = useI18n();

  const [fullName, setFullName] = useState(parent?.fullName ?? '');
  const [email, setEmail] = useState(parent?.email ?? '');
  const [phoneNumber, setPhoneNumber] = useState(parent?.phoneNumber ?? '');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [mfaStatus, setMfaStatus] = useState<MfaStatusResponse | null>(null);
  const [enrollData, setEnrollData] = useState<TotpEnrollResponse | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [activateCode, setActivateCode] = useState('');
  const [revokePassword, setRevokePassword] = useState('');
  const [revokeCode, setRevokeCode] = useState('');

  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadSecurityAndHealth = useCallback(async () => {
    const [mfa, ready] = await Promise.all([
      api.getMfaStatus().catch(() => null),
      api.checkHealthReady().catch(() => null),
    ]);
    setMfaStatus(mfa);
    setHealth(ready);
  }, [api]);

  useEffect(() => {
    let active = true;
    const init = async () => {
      const [mfa, ready] = await Promise.all([
        api.getMfaStatus().catch(() => null),
        api.checkHealthReady().catch(() => null),
      ]);
      if (active) {
        setMfaStatus(mfa);
        setHealth(ready);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [api]);

  async function handleSaveProfile(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.updateMe({
        fullName: fullName.trim(),
        email: email.trim() || null,
        phoneNumber: phoneNumber.trim() || null,
      });
      await refreshAll();
      setNotice('Profile updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setBusy(false);
    }
  }

  async function handleChangePassword(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setNotice('Password changed successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to change password.');
    } finally {
      setBusy(false);
    }
  }

  async function handleStartEnroll() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const enrolled = await api.enrollTotp('CLMS Authenticator');
      setEnrollData(enrolled);
      const dataUrl = await QRCode.toDataURL(enrolled.provisioningUri, {
        width: 192,
        margin: 1,
      });
      setQrDataUrl(dataUrl);
      setActivateCode('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start MFA setup.');
    } finally {
      setBusy(false);
    }
  }

  async function handleActivateTotp(event: FormEvent) {
    event.preventDefault();
    if (!enrollData) {
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await api.activateTotp(enrollData.factorId, activateCode.trim());
      setMfaToken(result.mfaToken);
      setEnrollData(null);
      setQrDataUrl('');
      setActivateCode('');
      await loadSecurityAndHealth();
      setNotice('TOTP MFA enabled for your account.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRevokeFactor(factorId: string, event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.revokeMfaFactor(factorId, revokePassword, revokeCode.trim());
      setMfaToken(null);
      setRevokePassword('');
      setRevokeCode('');
      await loadSecurityAndHealth();
      setNotice('TOTP MFA factor revoked.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to revoke MFA factor.');
    } finally {
      setBusy(false);
    }
  }

  const activeFactor = mfaStatus?.factors.find((item) => item.status === 'ACTIVE') ?? null;
  const activeDevicesCount = allDevices.filter((item) => item.deviceStatus === 'ACTIVE').length;
  const isOperational = health?.status === 'ready';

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
    <>
      <div className="page-header">
        <div>
          <h1>{t.settings.title}</h1>
          <p>{t.settings.subtitle}</p>
        </div>
      </div>

      {error && (
        <div className="alert-banner alert-banner-danger" style={{marginBottom: 16}} role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="alert-banner alert-banner-success" style={{marginBottom: 16}} role="status">
          {notice}
        </div>
      )}

      <div className="two-col-grid">
        <section className="panel">
          <div className="panel-header">
            <h2>{t.settings.profileTitle}</h2>
            <User size={18} color="#1A73E8" />
          </div>
          <form
            className="panel-body"
            onSubmit={handleSaveProfile}
            style={{display: 'flex', flexDirection: 'column', gap: 14}}
          >
            <div className="field">
              <label htmlFor="settings-fullname">Full name</label>
              <input
                id="settings-fullname"
                className="input"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="settings-email">Email</label>
              <input
                id="settings-email"
                className="input"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="settings-phone">Phone number</label>
              <input
                id="settings-phone"
                className="input"
                value={phoneNumber}
                onChange={(event) => setPhoneNumber(event.target.value)}
              />
            </div>
            <div className="form-actions-end">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {t.common.save}
              </button>
            </div>
          </form>
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2>{t.settings.passwordTitle}</h2>
            <KeyRound size={18} color="#1A73E8" />
          </div>
          <form
            className="panel-body"
            onSubmit={handleChangePassword}
            style={{display: 'flex', flexDirection: 'column', gap: 14}}
          >
            <div className="field">
              <label htmlFor="settings-cur-pw">Current password</label>
              <input
                id="settings-cur-pw"
                className="input"
                type="password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="settings-new-pw">New password (min 8 chars)</label>
              <input
                id="settings-new-pw"
                className="input"
                type="password"
                minLength={8}
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                required
              />
            </div>
            <div className="form-actions-end">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {t.settings.passwordTitle}
              </button>
            </div>
          </form>
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2>{t.settings.mfaTitle}</h2>
            <span className={`badge ${activeFactor ? 'badge-success' : 'badge-neutral'}`}>
              <ShieldCheck size={13} />
              {activeFactor ? 'Enabled' : 'Not set up'}
            </span>
          </div>

          <div className="panel-body" style={{display: 'flex', flexDirection: 'column', gap: 14}}>
            <div className="alert-banner alert-banner-info">
              <span className="small">
                Safe-zone verification policy:{' '}
                <strong>
                  {mfaStatus?.enforceForZones
                    ? 'Required for safe-zone changes'
                    : 'Optional (development mode)'}
                </strong>
              </span>
            </div>

            {!activeFactor && !enrollData && (
              <div className="form-actions-end">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busy}
                  onClick={handleStartEnroll}
                >
                  {t.settings.enrollTotp}
                </button>
              </div>
            )}

            {enrollData && (
              <form
                onSubmit={handleActivateTotp}
                style={{display: 'flex', flexDirection: 'column', gap: 12}}
              >
                {qrDataUrl && (
                  <div style={{display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap'}}>
                    <img
                      src={qrDataUrl}
                      alt="TOTP QR code"
                      width={160}
                      height={160}
                      style={{borderRadius: 10, border: '1px solid var(--color-border)'}}
                    />
                    <div style={{flex: 1, minWidth: 180}}>
                      <p className="small">
                        Scan with Google Authenticator or Microsoft Authenticator, or enter key:
                      </p>
                      <code
                        className="mono small"
                        style={{
                          display: 'block',
                          marginTop: 8,
                          padding: 8,
                          borderRadius: 6,
                          background: 'var(--color-canvas)',
                          wordBreak: 'break-all',
                        }}
                      >
                        {enrollData.secret}
                      </code>
                    </div>
                  </div>
                )}

                <div className="field">
                  <label htmlFor="mfa-activate-code">Enter 6-digit code to activate</label>
                  <input
                    id="mfa-activate-code"
                    className="input otp-input"
                    inputMode="numeric"
                    maxLength={6}
                    value={activateCode}
                    onChange={(event) => setActivateCode(event.target.value)}
                    required
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {t.settings.activateTotp}
                </button>
              </form>
            )}

            {activeFactor && (
              <form
                onSubmit={(event) => handleRevokeFactor(activeFactor.factorId, event)}
                style={{display: 'flex', flexDirection: 'column', gap: 12}}
              >
                <p className="small muted">
                  Active factor: <strong>{activeFactor.label ?? activeFactor.factorType}</strong>
                </p>
                <div className="coord-pair">
                  <input
                    type="password"
                    className="input"
                    placeholder="Current password"
                    aria-label="Current password to revoke MFA"
                    value={revokePassword}
                    onChange={(event) => setRevokePassword(event.target.value)}
                    required
                  />
                  <input
                    className="input"
                    placeholder="6-digit TOTP code"
                    aria-label="6-digit TOTP code to revoke MFA"
                    maxLength={6}
                    value={revokeCode}
                    onChange={(event) => setRevokeCode(event.target.value)}
                    required
                  />
                </div>
                <button type="submit" className="btn btn-outline-danger" disabled={busy}>
                  {t.settings.revokeTotp}
                </button>
              </form>
            )}
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
              <Activity size={18} color="#188038" />
              <h2>{t.settings.healthTitle}</h2>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                void Promise.all([refreshAll().catch(() => undefined), loadSecurityAndHealth()]).finally(
                  () => setBusy(false),
                );
              }}
            >
              <RefreshCw size={14} />
              {t.common.retry}
            </button>
          </div>
          <div className="panel-body">
            <dl className="kv-list">
              <div className="kv-row">
                <dt>{t.settings.serviceStatus}</dt>
                <dd>
                  <span className={`badge ${isOperational ? 'badge-success' : 'badge-warning'}`}>
                    {isOperational ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
                    {isOperational ? t.settings.operational : t.settings.unavailable}
                  </span>
                </dd>
              </div>
              <div className="kv-row">
                <dt>{t.settings.liveChannel}</dt>
                <dd>
                  <span className={wsBadgeClass}>{wsLabel}</span>
                </dd>
              </div>
              <div className="kv-row">
                <dt>{t.settings.linkedFamily}</dt>
                <dd>
                  {childrenList.length} {childrenList.length === 1 ? 'child' : 'children'} ·{' '}
                  {activeDevicesCount} {activeDevicesCount === 1 ? 'active device' : 'active devices'}
                </dd>
              </div>
              <div className="kv-row">
                <dt>{t.settings.accountStatus}</dt>
                <dd>
                  <span className="badge badge-neutral">
                    {parent?.accountStatus ?? 'ACTIVE'}
                  </span>
                </dd>
              </div>
              <div className="kv-row">
                <dt>{t.settings.memberSince}</dt>
                <dd>{formatDateTime(parent?.createdAt)}</dd>
              </div>
              <div className="kv-row">
                <dt>{t.settings.lastSynced}</dt>
                <dd>{formatDateTime(lastSyncedAt)}</dd>
              </div>
            </dl>

            {import.meta.env.DEV && (
              <details style={{marginTop: 14, paddingTop: 10, borderTop: '1px solid var(--color-border-subtle)'}}>
                <summary className="tiny muted" style={{cursor: 'pointer'}}>
                  {t.settings.devDiagnostics}
                </summary>
                <div className="tiny muted mono" style={{marginTop: 8, display: 'grid', gap: 4}}>
                  <span>API: {health?.status ?? 'unreachable'}</span>
                  <span>MySQL: {health?.mysql ?? '—'}</span>
                  <span>Location Store: {health?.locationStore ?? '—'}</span>
                </div>
              </details>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
