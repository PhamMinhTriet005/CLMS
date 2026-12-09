import {useState, type FormEvent} from 'react';
import {Link, Navigate, useNavigate} from 'react-router-dom';
import {ArrowLeft} from 'lucide-react';
import {useClms} from '../../app/ClmsProvider';
import {BrandLogoSvg} from '../../components/Illustrations';
import {LanguageSwitch, useI18n} from '../../i18n/I18nContext';

/** Clean Google/Microsoft-styled parent registration screen. */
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
      <div className="auth-topbar">
        <Link className="btn btn-ghost btn-sm" to="/">
          <ArrowLeft size={16} />
          {t.common.backToHome}
        </Link>
        <LanguageSwitch />
      </div>

      <section className="auth-card auth-card-wide">
        <div className="auth-card-head">
          <div style={{display: 'inline-flex', justifyContent: 'center'}}>
            <BrandLogoSvg size={52} />
          </div>
          <h1>{t.auth.registerTitle}</h1>
          <p className="muted small">{t.auth.registerSubtitle}</p>
        </div>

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
            className="btn btn-primary btn-pill btn-block"
            style={{marginTop: 4}}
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
