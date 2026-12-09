import {useState, type FormEvent} from 'react';
import {Link, Navigate, useNavigate} from 'react-router-dom';
import {ArrowLeft} from 'lucide-react';
import {useClms} from '../../app/ClmsProvider';
import {BrandLogoSvg} from '../../components/Illustrations';
import {LanguageSwitch, useI18n} from '../../i18n/I18nContext';

/** Clean Google/Microsoft-styled parent sign-in screen. */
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
      <div className="auth-topbar">
        <Link className="btn btn-ghost btn-sm" to="/">
          <ArrowLeft size={16} />
          {t.common.backToHome}
        </Link>
        <LanguageSwitch />
      </div>

      <section className="auth-card">
        <div className="auth-card-head">
          <div style={{display: 'inline-flex', justifyContent: 'center'}}>
            <BrandLogoSvg size={52} />
          </div>
          <h1>{t.auth.loginTitle}</h1>
          <p className="muted small">{t.auth.loginSubtitle}</p>
        </div>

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
            className="btn btn-primary btn-pill btn-block"
            style={{marginTop: 4}}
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
      </section>

      <footer className="auth-footer">
        <div>{t.auth.footerNote}</div>
        <div className="tiny" style={{marginTop: 6}}>
          {t.common.logoCreditNotice}{' '}
          <a
            href="https://hcmut.edu.vn/gioi-thieu/nhan-dien-thuong-hieu"
            target="_blank"
            rel="noopener noreferrer"
          >
            {t.common.logoCreditLabel}
          </a>
        </div>
        <div className="tiny" style={{marginTop: 4}}>
          {t.common.contactLabel}{' '}
          <a href="mailto:phamtriet15@gmail.com">phamtriet15@gmail.com</a>
        </div>
      </footer>
    </main>
  );
}
