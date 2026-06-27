<template>
  <div>
    <h1 class="font-semibold text-4xl mb-4">
      {{ t('auth.checkEmail') }}
    </h1>
    <p class="text-base mb-4 leading-5">
      {{ t('auth.checkEmailHelp') }}
    </p>

    <div class="flex justify-center mt-4">
      <VaButton
        :to="{ name: 'login' }"
        class="w-full"
      >
        {{ t('auth.backToLogin') }}
      </VaButton>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>
