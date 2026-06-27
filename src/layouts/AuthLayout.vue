<template>
  <div class="auth-page">
    <section class="auth-hero" aria-label="CloudTrail-Tracker">
      <div class="hero-glow hero-glow--top" />
      <div class="hero-glow hero-glow--bottom" />

      <div class="hero-brand">
        <span class="brand-mark">
          <VaIcon name="mso-cloud" size="22px" />
        </span>
        <span>CloudTrail-Tracker</span>
      </div>

      <div class="hero-copy">
        <span class="hero-kicker">{{ t('landing.kicker') }}</span>
        <h1>{{ t('landing.title') }}</h1>
        <p>{{ t('landing.description') }}</p>
      </div>

      <div class="hero-visual">
        <div class="visual-orbit" />
        <img
          src="/landing.png"
          class="hero-image"
          :alt="t('landing.imageAlt')"
        >
      </div>
    </section>

    <main class="auth-panel">
      <div class="mobile-brand">
        <span class="brand-mark"><VaIcon name="mso-cloud" size="20px" /></span>
        <span>CloudTrail-Tracker</span>
      </div>
      <div class="auth-card">
        <RouterView />
      </div>
      <p class="auth-note">{{ t('landing.secureAccess') }}</p>
      <footer class="auth-footer">
        <span>© <a
          href="https://grycap.upv.es/"
          target="_blank"
          rel="noopener noreferrer"
        >GRyCAP-I3M-UPV</a>, Universitat Politècnica de València, Spain.</span>
        <span class="footer-separator" aria-hidden="true">·</span>
        <a
          class="project-link"
          href="https://www.grycap.upv.es/cloudtrail-tracker/index.html"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="CloudTrail-Tracker website"
          title="CloudTrail-Tracker website"
        >
          <VaIcon name="mso-open_in_new" size="14px" aria-hidden="true" />
        </a>
      </footer>
    </main>
  </div>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<style scoped>
.auth-page {
  min-height: 100vh;
  display: grid;
  grid-template-columns: minmax(0, 1.18fr) minmax(430px, 0.82fr);
  background: #f5f8f7;
  color: #14251f;
}

.auth-hero {
  position: relative;
  min-height: 100vh;
  padding: clamp(2rem, 4vw, 4.5rem);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background:
    radial-gradient(circle at 82% 18%, rgba(65, 209, 155, 0.16), transparent 24rem),
    linear-gradient(145deg, #071b17 0%, #0c2e25 58%, #103d30 100%);
  color: #fff;
}

.hero-glow {
  position: absolute;
  border-radius: 999px;
  filter: blur(2px);
  pointer-events: none;
}

.hero-glow--top {
  width: 22rem;
  height: 22rem;
  top: -13rem;
  right: -5rem;
  border: 1px solid rgba(100, 235, 184, 0.22);
  box-shadow: 0 0 0 4rem rgba(65, 209, 155, 0.025), 0 0 0 8rem rgba(65, 209, 155, 0.02);
}

.hero-glow--bottom {
  width: 16rem;
  height: 16rem;
  bottom: -10rem;
  left: -7rem;
  background: rgba(53, 186, 138, 0.08);
}

.hero-brand,
.mobile-brand {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  font-size: 1rem;
  font-weight: 750;
  letter-spacing: -0.01em;
}

.brand-mark {
  width: 2.4rem;
  height: 2.4rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 0.75rem;
  color: #08251c;
  background: #55d5a6;
  box-shadow: 0 8px 24px rgba(53, 186, 138, 0.18);
}

.hero-copy {
  position: relative;
  z-index: 2;
  max-width: 42rem;
  margin-top: clamp(3rem, 8vh, 6.5rem);
}

.hero-kicker {
  display: inline-block;
  margin-bottom: 1.1rem;
  color: #75dfb8;
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.18em;
  text-transform: uppercase;
}

.hero-copy h1 {
  max-width: 38rem;
  margin: 0;
  font-size: clamp(2.65rem, 5vw, 5rem);
  font-weight: 780;
  line-height: 0.98;
  letter-spacing: -0.055em;
}

.hero-copy p {
  max-width: 35rem;
  margin: 1.5rem 0 0;
  color: rgba(229, 247, 240, 0.7);
  font-size: clamp(1rem, 1.4vw, 1.15rem);
  line-height: 1.65;
}

.hero-visual {
  position: relative;
  flex: 1;
  min-height: 20rem;
  margin-top: 1rem;
}

.hero-image {
  position: absolute;
  z-index: 1;
  right: -2%;
  bottom: -8%;
  width: min(58%, 32rem);
  max-height: 54vh;
  object-fit: contain;
  filter: drop-shadow(0 30px 45px rgba(0, 0, 0, 0.34));
}

.visual-orbit {
  position: absolute;
  right: 3%;
  bottom: 4%;
  width: min(52%, 29rem);
  aspect-ratio: 1;
  border: 1px solid rgba(116, 224, 184, 0.12);
  border-radius: 50%;
  box-shadow: 0 0 0 4rem rgba(80, 215, 166, 0.02), 0 0 0 8rem rgba(80, 215, 166, 0.015);
}

.auth-panel {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: clamp(2rem, 5vw, 5rem);
  background:
    radial-gradient(circle at 50% 15%, rgba(53, 186, 138, 0.09), transparent 22rem),
    #f6f9f8;
}

.auth-card {
  width: 100%;
  max-width: 28rem;
  padding: clamp(2rem, 4vw, 3rem);
  border: 1px solid rgba(12, 54, 42, 0.08);
  border-radius: 1.5rem;
  background: rgba(255, 255, 255, 0.9);
  box-shadow: 0 26px 70px rgba(19, 68, 53, 0.11);
}

.mobile-brand {
  display: none;
  margin-bottom: 2rem;
}

.auth-note {
  margin: 1.5rem 0 0;
  color: #7a8d87;
  font-size: 0.75rem;
}

.auth-footer {
  position: absolute;
  right: 1.5rem;
  bottom: 1.25rem;
  left: 1.5rem;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.25rem 0.45rem;
  color: #84938e;
  font-size: 0.7rem;
  line-height: 1.5;
  text-align: center;
}

.auth-footer a {
  color: #4f7568;
  text-decoration: none;
  transition: color 0.2s ease;
}

.project-link {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
}

.auth-footer a:hover,
.auth-footer a:focus-visible {
  color: var(--va-primary);
}

@media (max-width: 1023px) {
  .auth-page {
    grid-template-columns: minmax(0, 1fr);
  }

  .auth-hero {
    display: none;
  }

  .auth-panel {
    min-height: 100vh;
    padding: 2rem 1.25rem 5.5rem;
  }

  .mobile-brand {
    display: flex;
  }
}

@media (max-width: 480px) {
  .auth-card {
    padding: 1.75rem 1.35rem;
    border-radius: 1.2rem;
  }
}
</style>
