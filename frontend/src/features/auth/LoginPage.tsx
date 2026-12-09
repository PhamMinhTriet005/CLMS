import {useState, type FormEvent} from 'react';
import {Link, Navigate, useNavigate} from 'react-router-dom';
import {ArrowLeft, Shield, Smartphone} from 'lucide-react';
import {useClms} from '../../app/ClmsProvider';
import {LanguageSwitch, useI18n} from '../../i18n/I18nContext';

/** Parent sign-in page styled after the CLMS Android Login screen. */
export function LoginPage() {
  const {parent, signIn} = useClms();
  const {t} = useI18n();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  if (parent) {
    return <Navigate to="/monitoring" replace />;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setPending(true);
    try {
      await signIn(username, password);
      navigate('/monitoring', {replace: true});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setPending(false);
    }
  }

  return (
    <main id="main" className="auth-page">
      <section className="auth-showcase">
        <Link
          className="brand-lockup"
          to="/"
          style={{color: '#FFFFFF'}}
        >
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
            <Smartphone size={18} />
            <strong>{t.auth.showcaseCardTitle}</strong>
          </div>
          <p className="small">{t.auth.showcaseCardBody}</p>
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
          <h2>{t.auth.loginTitle}</h2>
          <p className="muted small">{t.auth.loginSubtitle}</p>

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="login-username">{t.auth.username}</label>
              <input
                id="login-username"
                className="input"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                autoComplete="username"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="login-password">{t.auth.password}</label>
              <input
                id="login-password"
                className="input"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                required
              />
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
              {pending ? t.auth.loginBusy : t.auth.loginSubmit}
            </button>
          </form>

          <div className="auth-switch-row">
            {t.auth.noAccount}{' '}
            <Link to="/register" style={{fontWeight: 600}}>
              {t.common.signUp}
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
