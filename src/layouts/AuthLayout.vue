<template>
  <div class="auth-page">
    <section class="auth-hero" aria-labelledby="landing-title">
      <div class="hero-brand">
        <span class="brand-mark"><VaIcon name="mso-cloud" size="21px" /></span>
        <span>CloudTrail-Tracker</span>
      </div>

      <div class="hero-content">
        <div class="hero-copy">
          <h1 id="landing-title">{{ t('landing.title') }}</h1>
          <p>{{ t('landing.description') }}</p>
        </div>
        <img src="/landing.png" class="hero-image" :alt="t('landing.imageAlt')">
      </div>
    </section>

    <main class="auth-panel">
      <div class="panel-header">
        <div class="mobile-brand">
          <span class="brand-mark"><VaIcon name="mso-cloud" size="19px" /></span>
          <span>CloudTrail-Tracker</span>
        </div>
        <div class="language-switcher" :aria-label="t('landing.language')">
          <button type="button" :class="{ active: locale === 'es' }" :aria-pressed="locale === 'es'" @click="setLocale('es')">ES</button>
          <button type="button" :class="{ active: locale === 'gb' }" :aria-pressed="locale === 'gb'" @click="setLocale('gb')">EN</button>
        </div>
      </div>

      <div class="auth-card"><RouterView /></div>

      <footer class="auth-footer">
        <span>© GRyCAP-I3M-UPV · Universitat Politècnica de València</span>
        <a href="https://www.grycap.upv.es/cloudtrail-tracker/index.html" target="_blank" rel="noopener noreferrer">
          {{ t('landing.projectWebsite') }}
          <VaIcon name="mso-open_in_new" size="13px" aria-hidden="true" />
        </a>
      </footer>
    </main>
  </div>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n'

const { locale, t } = useI18n()

const setLocale = (nextLocale: 'es' | 'gb') => {
  locale.value = nextLocale
  localStorage.setItem('locale', nextLocale)
}
</script>

<style scoped>
.auth-page {
  min-height: 100vh;
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(400px, 0.9fr);
  background: #f7f9f8;
  color: #14251f;
}

.auth-hero {
  min-height: 100vh;
  padding: clamp(2rem, 4vw, 4rem);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #0b2d24;
  color: #fff;
}

.hero-brand,
.mobile-brand {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  font-size: 1rem;
  font-weight: 750;
  letter-spacing: -0.01em;
}

.brand-mark {
  width: 2.35rem;
  height: 2.35rem;
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  border-radius: 0.65rem;
  color: #08251c;
  background: #62d2a6;
}

.hero-content {
  min-height: 0;
  flex: 1;
  display: grid;
  grid-template-columns: minmax(17rem, 0.85fr) minmax(18rem, 1.15fr);
  align-items: center;
  gap: clamp(1rem, 3vw, 3rem);
}

.hero-copy {
  position: relative;
  z-index: 1;
  max-width: 31rem;
}

.hero-copy h1 {
  margin: 0;
  font-size: clamp(2.4rem, 4vw, 4.25rem);
  font-weight: 760;
  line-height: 1.02;
  letter-spacing: -0.05em;
}

.hero-copy p {
  max-width: 29rem;
  margin: 1.25rem 0 0;
  color: rgba(235, 248, 243, 0.74);
  font-size: clamp(1rem, 1.3vw, 1.12rem);
  line-height: 1.6;
}

.hero-image {
  width: min(100%, 29rem);
  max-height: 72vh;
  justify-self: center;
  object-fit: contain;
}

.auth-panel {
  position: relative;
  min-height: 100vh;
  padding: clamp(2rem, 5vw, 4.5rem);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: #f7f9f8;
}

.panel-header {
  position: absolute;
  top: 1.5rem;
  right: 1.5rem;
  left: 1.5rem;
  display: flex;
  align-items: center;
  justify-content: flex-end;
}

.mobile-brand {
  display: none;
}

.language-switcher {
  display: inline-flex;
  padding: 0.2rem;
  border: 1px solid #dbe4e0;
  border-radius: 0.65rem;
  background: #fff;
}

.language-switcher button {
  min-width: 2.5rem;
  min-height: 2rem;
  border: 0;
  border-radius: 0.45rem;
  color: #6d7d77;
  background: transparent;
  cursor: pointer;
  font: inherit;
  font-size: 0.72rem;
  font-weight: 750;
}

.language-switcher button.active {
  color: #123f31;
  background: #e2f4ed;
}

.language-switcher button:focus-visible,
.auth-footer a:focus-visible {
  outline: 2px solid #258361;
  outline-offset: 2px;
}

.auth-card {
  width: 100%;
  max-width: 27rem;
  padding: clamp(2rem, 4vw, 2.75rem);
  border: 1px solid #e0e7e4;
  border-radius: 1rem;
  background: #fff;
  box-shadow: 0 12px 36px rgba(19, 68, 53, 0.07);
}

.auth-footer {
  position: absolute;
  right: 1.5rem;
  bottom: 1.25rem;
  left: 1.5rem;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.35rem 0.8rem;
  color: #7a8984;
  font-size: 0.7rem;
  line-height: 1.5;
  text-align: center;
}

.auth-footer a {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  color: #386d5c;
  text-decoration: none;
}

.auth-footer a:hover {
  color: #174f3d;
  text-decoration: underline;
}

@media (max-width: 1180px) {
  .hero-content {
    grid-template-columns: 1fr;
    align-content: center;
  }

  .hero-image {
    width: min(70%, 22rem);
    max-height: 43vh;
  }
}

@media (max-width: 900px) {
  .auth-page {
    grid-template-columns: minmax(0, 1fr);
  }

  .auth-hero {
    display: none;
  }

  .auth-panel {
    padding: 6rem 1.25rem 5.5rem;
  }

  .panel-header {
    justify-content: space-between;
  }

  .mobile-brand {
    display: flex;
  }
}

@media (max-width: 480px) {
  .auth-card {
    padding: 1.75rem 1.35rem;
  }

  .mobile-brand {
    font-size: 0.9rem;
  }
}
</style>
