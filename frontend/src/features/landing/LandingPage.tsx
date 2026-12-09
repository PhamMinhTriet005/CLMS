import {useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight, BellRing, Mail, MapPin, Radar} from 'lucide-react';
import {useClms} from '../../app/ClmsProvider';
import {
  BrandLogoSvg,
  FeatureAlertsSvg,
  FeatureGeofenceSvg,
  FeatureHistorySvg,
  FeaturePrivacySvg,
  HeroShowcaseSvg,
  type HeroPreviewMode,
} from '../../components/Illustrations';
import {LanguageSwitch, useI18n} from '../../i18n/I18nContext';

/**
 * Public product introduction landing page (`/`) designed in the editorial
 * Google Workspace & Microsoft aesthetic with custom vector illustrations.
 */
export function LandingPage() {
  const {parent} = useClms();
  const {t} = useI18n();
  const [previewMode, setPreviewMode] = useState<HeroPreviewMode>('map');

  return (
    <div className="landing-page">
      <header className="landing-nav-wrap">
        <div className="landing-container landing-nav">
          <div className="landing-nav-left">
            <Link className="brand-lockup" to="/">
              <BrandLogoSvg size={38} />
              <span>{t.common.brandName}</span>
            </Link>

            <nav className="landing-links" aria-label="Primary sections">
              <a href="#overview">{t.nav.overview}</a>
              <a href="#safe-zones">{t.nav.safeZones}</a>
              <a href="#alerts">{t.nav.alerts}</a>
              <a href="#history">{t.nav.history}</a>
              <a href="#security">{t.nav.security}</a>
            </nav>
          </div>

          <div className="landing-actions">
            <LanguageSwitch />
            {parent ? (
              <Link className="btn btn-primary btn-pill" to="/monitoring">
                {t.common.openDashboard}
              </Link>
            ) : (
              <>
                <Link className="btn btn-pill" to="/login">
                  {t.common.signIn}
                </Link>
                <Link className="btn btn-primary btn-pill" to="/register">
                  {t.common.getStarted}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="main">
        <section id="overview" className="landing-hero">
          <div className="landing-container hero-grid">
            <div>
              <div className="hero-product-lockup">
                <BrandLogoSvg size={28} />
                <span>{t.common.brandTagline}</span>
              </div>

              <h1 className="hero-title">{t.landing.heroTitle}</h1>
              <p className="hero-subtitle">{t.landing.heroSubtitle}</p>

              <div className="hero-cta-row">
                {parent ? (
                  <Link className="btn btn-primary btn-pill btn-lg" to="/monitoring">
                    {t.common.openDashboard}
                    <ArrowRight size={17} />
                  </Link>
                ) : (
                  <>
                    <Link className="btn btn-primary btn-pill btn-lg" to="/register">
                      {t.landing.ctaPrimary}
                    </Link>
                    <Link className="btn btn-pill btn-lg" to="/login">
                      {t.landing.ctaSecondary}
                    </Link>
                  </>
                )}
              </div>
            </div>

            <div className="hero-visual-col">
              <HeroShowcaseSvg mode={previewMode} />

              <div
                className="hero-mode-switcher"
                role="group"
                aria-label="Interactive product preview"
              >
                <button
                  type="button"
                  aria-pressed={previewMode === 'map'}
                  onClick={() => setPreviewMode('map')}
                >
                  {t.landing.modeMap}
                </button>
                <button
                  type="button"
                  aria-pressed={previewMode === 'zones'}
                  onClick={() => setPreviewMode('zones')}
                >
                  {t.landing.modeZones}
                </button>
                <button
                  type="button"
                  aria-pressed={previewMode === 'alerts'}
                  onClick={() => setPreviewMode('alerts')}
                >
                  {t.landing.modeAlerts}
                </button>
              </div>
            </div>
          </div>
        </section>

        <div className="landing-container jump-pill-wrap">
          <nav className="jump-pill-nav" aria-label="Jump to section">
            <a href="#overview">{t.nav.overview}</a>
            <a href="#safe-zones">{t.nav.safeZones}</a>
            <a href="#alerts">{t.nav.alerts}</a>
            <a href="#history">{t.nav.history}</a>
            <a href="#security">{t.nav.security}</a>
          </nav>
        </div>

        <section className="landing-container ms-quick-strip" aria-label="Quick highlights">
          <div className="ms-quick-item">
            <MapPin size={30} strokeWidth={1.6} color="#202124" />
            <a href="#history">{t.landing.quickMapLink}</a>
          </div>
          <div className="ms-quick-item">
            <Radar size={30} strokeWidth={1.6} color="#202124" />
            <a href="#safe-zones">{t.landing.quickZonesLink}</a>
          </div>
          <div className="ms-quick-item">
            <BellRing size={30} strokeWidth={1.6} color="#202124" />
            <a href="#alerts">{t.landing.quickSosLink}</a>
          </div>
        </section>

        <section id="safe-zones" className="editorial-band editorial-band-alt">
          <div className="landing-container editorial-row">
            <div className="editorial-copy">
              <h2>{t.landing.sectionZonesTitle}</h2>
              <p>{t.landing.sectionZonesDesc}</p>
              <Link className="editorial-link" to={parent ? '/zones' : '/register'}>
                {t.landing.sectionZonesLink}
                <ArrowRight size={16} />
              </Link>
            </div>
            <div>
              <FeatureGeofenceSvg />
            </div>
          </div>
        </section>

        <section id="alerts" className="editorial-band">
          <div className="landing-container editorial-row editorial-row-reverse">
            <div className="editorial-copy">
              <h2>{t.landing.sectionAlertsTitle}</h2>
              <p>{t.landing.sectionAlertsDesc}</p>
              <Link className="editorial-link" to={parent ? '/alerts' : '/register'}>
                {t.landing.sectionAlertsLink}
                <ArrowRight size={16} />
              </Link>
            </div>
            <div>
              <FeatureAlertsSvg />
            </div>
          </div>
        </section>

        <section id="history" className="editorial-band editorial-band-alt">
          <div className="landing-container editorial-row">
            <div className="editorial-copy">
              <h2>{t.landing.sectionHistoryTitle}</h2>
              <p>{t.landing.sectionHistoryDesc}</p>
              <Link className="editorial-link" to={parent ? '/history' : '/register'}>
                {t.landing.sectionHistoryLink}
                <ArrowRight size={16} />
              </Link>
            </div>
            <div>
              <FeatureHistorySvg />
            </div>
          </div>
        </section>

        <section id="security" className="editorial-band">
          <div className="landing-container editorial-row editorial-row-reverse">
            <div className="editorial-copy">
              <h2>{t.landing.sectionPrivacyTitle}</h2>
              <p>{t.landing.sectionPrivacyDesc}</p>
              <Link className="editorial-link" to={parent ? '/settings' : '/register'}>
                {t.landing.sectionPrivacyLink}
                <ArrowRight size={16} />
              </Link>
            </div>
            <div>
              <FeaturePrivacySvg />
            </div>
          </div>
        </section>

        <section className="landing-bottom-cta">
          <div className="landing-container">
            <h2>{t.landing.bottomCtaTitle}</h2>
            <p>{t.landing.bottomCtaSubtitle}</p>
            <div style={{display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap'}}>
              <Link
                className="btn btn-primary btn-pill btn-lg"
                to={parent ? '/monitoring' : '/register'}
              >
                {parent ? t.common.openDashboard : t.common.getStarted}
              </Link>
              {!parent && (
                <Link className="btn btn-pill btn-lg" to="/login">
                  {t.common.signIn}
                </Link>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-container landing-footer-inner">
          <div style={{display: 'inline-flex', alignItems: 'center', gap: 14, flexWrap: 'wrap'}}>
            <img
              src="/hcmut-logo.png"
              alt="HCMUT — Ho Chi Minh City University of Technology"
              style={{height: 44, width: 'auto', display: 'block'}}
            />
            <span style={{color: '#DADCE0'}} aria-hidden="true">
              |
            </span>
            <span>{t.landing.footerBrand}</span>
          </div>
          <div style={{display: 'flex', gap: 20}}>
            <a href="#overview">{t.nav.overview}</a>
            <Link to="/login">{t.common.signIn}</Link>
            <Link to="/register">{t.common.signUp}</Link>
          </div>
        </div>
        <div className="landing-container landing-footer-credit">
          <span>
            {t.common.logoCreditNotice}{' '}
            <a
              href="https://hcmut.edu.vn/gioi-thieu/nhan-dien-thuong-hieu"
              target="_blank"
              rel="noopener noreferrer"
            >
              {t.common.logoCreditLabel}
            </a>
          </span>
          <span className="footer-contact-link">
            <Mail size={13} aria-hidden="true" />
            <span>{t.common.contactLabel}</span>
            <a href="mailto:phamtriet15@gmail.com">phamtriet15@gmail.com</a>
          </span>
        </div>
      </footer>
    </div>
  );
}
