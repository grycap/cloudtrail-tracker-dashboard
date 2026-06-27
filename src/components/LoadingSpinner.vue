<template>
  <span
    class="loading-spinner"
    role="status"
    :aria-label="t('common.loading')"
  />
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<style scoped>
.loading-spinner {
  width: 60px;
  height: 60px;
  border: 5px solid color-mix(in srgb, var(--va-primary) 20%, transparent);
  border-top-color: var(--va-primary);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .loading-spinner {
    animation-duration: 1.6s;
  }
}
</style>
