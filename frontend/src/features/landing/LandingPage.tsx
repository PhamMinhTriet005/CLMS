import {Link} from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BellRing,
  CheckCircle2,
  Lock,
  MapPin,
  Radar,
  Shield,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import {useClms} from '../../app/ClmsProvider';
import {LanguageSwitch, useI18n} from '../../i18n/I18nContext';

/**
 * Public introduction landing page (`/`) styled after modern Microsoft/Google
 * cloud product pages with direct Sign In and Sign Up entry points.
 */
export function LandingPage() {
  const {parent} = useClms();
  const {t} = useI18n();

  return (
    <div className="landing-page">
      <header className="landing-nav-wrap">
        <div className="landing-container landing-nav">
          <Link className="brand-lockup" to="/">
            <span className="brand-icon" aria-hidden="true">
              <Shield size={20} />
            </span>
            <span>
              {t.common.brandName}
              <small className="brand-sub">{t.common.brandTagline}</small>
            </span>
          </Link>

          <nav className="landing-links" aria-label="Landing sections">
            <a href="#features">{t.nav.features}</a>
            <a href="#workflow">{t.nav.howItWorks}</a>
            <a href="#safety">{t.nav.safety}</a>
          </nav>

          <div className="landing-actions">
            <LanguageSwitch />
            {parent ? (
              <Link className="btn btn-primary" to="/monitoring">
                {t.common.openDashboard}
                <ArrowRight size={16} />
              </Link>
            ) : (
              <>
                <Link className="btn" to="/login">
                  {t.common.signIn}
                </Link>
                <Link className="btn btn-primary" to="/register">
                  {t.common.getStarted}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="main">
        <section className="landing-hero">
          <div className="landing-container hero-grid">
            <div>
              <span className="hero-pill">
                <Activity size={15} />
                {t.landing.heroPill}
              </span>
              <h1 className="hero-title">
                {t.landing.heroTitlePrefix}
                <span>{t.landing.heroTitleHighlight}</span>
              </h1>
              <p className="hero-subtitle">{t.landing.heroSubtitle}</p>

              <div className="hero-cta-row">
                {parent ? (
                  <Link className="btn btn-primary btn-lg" to="/monitoring">
                    {t.common.openDashboard}
                    <ArrowRight size={18} />
                  </Link>
                ) : (
                  <>
                    <Link className="btn btn-primary btn-lg" to="/register">
                      {t.landing.ctaPrimary}
                      <ArrowRight size={18} />
                    </Link>
                    <Link className="btn btn-lg" to="/login">
                      {t.landing.ctaSecondary}
                    </Link>
                  </>
                )}
              </div>

              <div className="hero-trust-strip">
                <span className="hero-trust-item">
                  <CheckCircle2 size={15} color="#15803D" />
                  {t.landing.trust1}
                </span>
                <span className="hero-trust-item">
                  <CheckCircle2 size={15} color="#15803D" />
                  {t.landing.trust2}
                </span>
                <span className="hero-trust-item">
                  <CheckCircle2 size={15} color="#15803D" />
                  {t.landing.trust3}
                </span>
              </div>
            </div>

            <div className="hero-preview-card" aria-label="Live monitoring preview">
              <div className="preview-card-header">
                <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
                  <span className="brand-icon" style={{width: 32, height: 32}}>
                    <MapPin size={16} />
                  </span>
                  <div>
                    <strong style={{display: 'block', fontSize: '0.9rem'}}>
                      {t.landing.previewChild}
                    </strong>
                    <span className="tiny muted">{t.landing.previewZoneLabel}</span>
                  </div>
                </div>
                <span className="badge badge-success">{t.landing.previewSafe}</span>
              </div>

              <div className="preview-map-canvas">
                <div className="preview-geofence-ring" />
                <div className="preview-child-pin">
                  <span className="preview-pulse-dot" />
                  <span>{t.landing.previewSafe}</span>
                </div>
              </div>

              <div className="preview-metrics-grid">
                <div className="preview-metric-tile">
                  <span>Cadence</span>
                  <strong>{t.landing.previewCadence}</strong>
                </div>
                <div className="preview-metric-tile">
                  <span>GPS</span>
                  <strong>{t.landing.previewAccuracy}</strong>
                </div>
                <div className="preview-metric-tile">
                  <span>Device</span>
                  <strong>{t.landing.previewBattery}</strong>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="landing-section landing-section-alt">
          <div className="landing-container">
            <div className="section-header">
              <p className="section-eyebrow">{t.landing.featuresEyebrow}</p>
              <h2>{t.landing.featuresTitle}</h2>
              <p className="muted">{t.landing.featuresSubtitle}</p>
            </div>

            <div className="features-grid">
              <article className="feature-card">
                <div
                  className="feature-icon"
                  style={{background: '#EFF6FF', color: '#1488D8'}}
                >
                  <MapPin size={22} />
                </div>
                <h3>{t.landing.feature1Title}</h3>
                <p>{t.landing.feature1Desc}</p>
              </article>

              <article className="feature-card">
                <div
                  className="feature-icon"
                  style={{background: '#F0FDF4', color: '#15803D'}}
                >
                  <Radar size={22} />
                </div>
                <h3>{t.landing.feature2Title}</h3>
                <p>{t.landing.feature2Desc}</p>
              </article>

              <article className="feature-card">
                <div
                  className="feature-icon"
                  style={{background: '#FFF1F2', color: '#D81445'}}
                >
                  <BellRing size={22} />
                </div>
                <h3>{t.landing.feature3Title}</h3>
                <p>{t.landing.feature3Desc}</p>
              </article>

              <article className="feature-card">
                <div
                  className="feature-icon"
                  style={{background: '#FFFBEB', color: '#D97706'}}
                >
                  <Lock size={22} />
                </div>
                <h3>{t.landing.feature4Title}</h3>
                <p>{t.landing.feature4Desc}</p>
              </article>
            </div>
          </div>
        </section>

        <section id="workflow" className="landing-section">
          <div className="landing-container">
            <div className="section-header">
              <p className="section-eyebrow">{t.landing.stepsEyebrow}</p>
              <h2>{t.landing.stepsTitle}</h2>
            </div>

            <div className="steps-grid">
              <article className="step-card">
                <div className="step-number">1</div>
                <h3>{t.landing.step1Title}</h3>
                <p>{t.landing.step1Desc}</p>
              </article>

              <article className="step-card">
                <div className="step-number">2</div>
                <h3>{t.landing.step2Title}</h3>
                <p>{t.landing.step2Desc}</p>
              </article>

              <article className="step-card">
                <div className="step-number">3</div>
                <h3>{t.landing.step3Title}</h3>
                <p>{t.landing.step3Desc}</p>
              </article>
            </div>
          </div>
        </section>

        <section id="safety" className="landing-section landing-section-alt">
          <div className="landing-container">
            <div className="section-header">
              <p className="section-eyebrow">{t.landing.safetyEyebrow}</p>
              <h2>{t.landing.safetyTitle}</h2>
            </div>

            <div className="safety-grid" style={{marginBottom: 40}}>
              <div className="safety-pillar">
                <ShieldCheck size={20} color="#1488D8" style={{marginBottom: 8}} />
                <strong>{t.landing.pillar1Title}</strong>
                <p>{t.landing.pillar1Desc}</p>
              </div>
              <div className="safety-pillar">
                <Smartphone size={20} color="#D97706" style={{marginBottom: 8}} />
                <strong>{t.landing.pillar2Title}</strong>
                <p>{t.landing.pillar2Desc}</p>
              </div>
              <div className="safety-pillar">
                <Lock size={20} color="#15803D" style={{marginBottom: 8}} />
                <strong>{t.landing.pillar3Title}</strong>
                <p>{t.landing.pillar3Desc}</p>
              </div>
            </div>

            <div className="landing-cta-banner">
              <div>
                <h2 style={{fontSize: '1.5rem', fontWeight: 800}}>{t.landing.ctaBannerTitle}</h2>
                <p>{t.landing.ctaBannerSubtitle}</p>
              </div>
              <div style={{display: 'flex', gap: 12, flexWrap: 'wrap'}}>
                <Link
                  className="btn btn-lg"
                  style={{background: '#FFFFFF', color: '#1565C0', borderColor: '#FFFFFF'}}
                  to={parent ? '/monitoring' : '/register'}
                >
                  {parent ? t.common.openDashboard : t.common.getStarted}
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-container landing-footer-inner">
          <span>{t.landing.footerNote}</span>
          <div style={{display: 'flex', gap: 16}}>
            <Link to="/login">{t.common.signIn}</Link>
            <Link to="/register">{t.common.signUp}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
