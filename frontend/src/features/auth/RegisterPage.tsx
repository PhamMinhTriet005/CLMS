import {useState, type FormEvent} from 'react';
import {Link, Navigate, useNavigate} from 'react-router-dom';
import {ArrowLeft, Shield, ShieldCheck} from 'lucide-react';
import {useClms} from '../../app/ClmsProvider';
import {LanguageSwitch, useI18n} from '../../i18n/I18nContext';

/** Parent sign-up page creating a new guardian account and signing in automatically. */
export function RegisterPage() {
  const {parent, signUp} = useClms();
  const {t} = useI18n();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  if (parent) {
    return <Navigate to="/monitoring" replace />;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError(t.auth.passwordMismatch);
      return;
    }
    setPending(true);
    try {
      await signUp({
        fullName: fullName.trim(),
        username: username.trim(),
        email: email.trim() || null,
        phoneNumber: phoneNumber.trim() || null,
        password,
      });
      navigate('/monitoring', {replace: true});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register account.');
    } finally {
      setPending(false);
    }
  }

  return (
    <main id="main" className="auth-page">
      <section className="auth-showcase">
        <Link className="brand-lockup" to="/" style={{color: '#FFFFFF'}}>
          <span
            className="brand-icon"
            style={{background: 'rgba(255, 255, 255, 0.2)', boxShadow: 'none'}}
          >
            <Shield size={20} />
          </span>
          <span>
            {t.common.brandName}
            <small className="brand-sub" style={{color: '#E0F2FE'}}>
              {t.common.brandTagline}
            </small>
          </span>
        </Link>

        <div>
          <h1>{t.auth.showcaseTitle}</h1>
          <p>{t.auth.showcaseSubtitle}</p>
        </div>

        <div className="auth-showcase-card">
          <div style={{display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8}}>
            <ShieldCheck size={18} />
            <strong>{t.landing.trust1}</strong>
          </div>
          <p className="small">{t.landing.pillar3Desc}</p>
        </div>
      </section>

      <section className="auth-form-panel">
        <div className="auth-form-top">
          <Link className="btn btn-ghost btn-sm" to="/">
            <ArrowLeft size={16} />
            {t.common.backToHome}
          </Link>
          <LanguageSwitch />
        </div>

        <div className="auth-form-box">
          <h2>{t.auth.registerTitle}</h2>
          <p className="muted small">{t.auth.registerSubtitle}</p>

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="reg-fullname">{t.auth.fullName}</label>
              <input
                id="reg-fullname"
                className="input"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="reg-username">{t.auth.username}</label>
              <input
                id="reg-username"
                className="input"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                pattern="^[A-Za-z0-9_.-]+$"
                minLength={3}
                autoComplete="username"
                required
              />
            </div>

            <div className="coord-pair">
              <div className="field">
                <label htmlFor="reg-email">{t.auth.email}</label>
                <input
                  id="reg-email"
                  className="input"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="reg-phone">{t.auth.phoneNumber}</label>
                <input
                  id="reg-phone"
                  className="input"
                  value={phoneNumber}
                  onChange={(event) => setPhoneNumber(event.target.value)}
                />
              </div>
            </div>

            <div className="coord-pair">
              <div className="field">
                <label htmlFor="reg-password">{t.auth.password}</label>
                <input
                  id="reg-password"
                  className="input"
                  type="password"
                  minLength={8}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="new-password"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="reg-confirm">{t.auth.confirmPassword}</label>
                <input
                  id="reg-confirm"
                  className="input"
                  type="password"
                  minLength={8}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                  required
                />
              </div>
            </div>

            {error && (
              <p className="field-error" role="alert">
                {error}
              </p>
            )}

            <button
              className="btn btn-primary btn-block btn-lg"
              type="submit"
              disabled={pending}
            >
              {pending ? t.auth.registerBusy : t.auth.registerSubmit}
            </button>
          </form>

          <div className="auth-switch-row">
            {t.auth.haveAccount}{' '}
            <Link to="/login" style={{fontWeight: 600}}>
              {t.common.signIn}
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
