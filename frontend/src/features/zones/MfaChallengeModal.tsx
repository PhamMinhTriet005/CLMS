import {useState, type FormEvent} from 'react';
import {ShieldCheck} from 'lucide-react';
import {Modal} from '../../components/Modal';
import {useI18n} from '../../i18n/I18nContext';

interface MfaChallengeModalProps {
  onClose: () => void;
  onVerify: (code: string) => Promise<void>;
}

/** Step-up TOTP verification dialog invoked when `403 MFA_REQUIRED` occurs. */
export function MfaChallengeModal({onClose, onVerify}: MfaChallengeModalProps) {
  const {t} = useI18n();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await onVerify(code.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={t.zones.mfaTitle} onClose={onClose} dismissible={!busy}>
      <div className="alert-banner alert-banner-info" style={{marginBottom: 16}}>
        <ShieldCheck size={18} style={{flexShrink: 0, marginTop: 2}} />
        <span className="small">{t.zones.mfaDesc}</span>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="zone-mfa-otp">{t.zones.mfaCodeLabel}</label>
          <input
            id="zone-mfa-otp"
            className="input otp-input"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            required
            disabled={busy}
          />
        </div>

        {error && (
          <p className="field-error" style={{marginTop: 10}} role="alert">
            {error}
          </p>
        )}

        <div className="dialog-actions">
          <button type="button" className="btn" disabled={busy} onClick={onClose}>
            {t.common.cancel}
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? t.common.loading : t.zones.mfaVerifyBtn}
          </button>
        </div>
      </form>
    </Modal>
  );
}
