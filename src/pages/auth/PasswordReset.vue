<template>
  <VaForm
    ref="passwordResetForm"
    @submit.prevent="handleReset"
  >
    <h1 class="font-semibold text-4xl mb-4 text-center">
      {{ t('auth.passwordReset') }}
    </h1>

    <p class="text-base mb-6 leading-5 text-center">
      {{ t('auth.passwordResetHelp') }}
    </p>

    <VaInput
      v-model="username"
      :label="t('common.username')"
      class="mb-4"
      :rules="[validators.required]"
      background="textInput"
      :placeholder="t('auth.enterUsername')"
      @keydown.enter="handleReset"
    />

    <VaAlert
      v-if="error"
      color="danger"
      class="mb-4"
    >
      {{ errorMessage }}
    </VaAlert>

    <div class="flex justify-center mt-4">
      <VaButton
        class="w-full"
        :loading="processing"
        @click="handleReset"
      >
        {{ t('auth.recoverPassword') }}
      </VaButton>
    </div>

    <div class="mt-4 text-center">
      <RouterLink
        :to="{ name: 'login' }"
        class="font-semibold text-primary"
      >
        {{ t('auth.backToLogin') }}
      </RouterLink>
    </div>
  </VaForm>
</template>

<script lang="ts" setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useForm, useToast } from 'vuestic-ui'
import { useAuthStore } from '../../stores/auth'
import { validators } from '../../services/utils'
import { useI18n } from 'vue-i18n'

const authStore = useAuthStore()
const { t } = useI18n()
const router = useRouter()
const { init } = useToast()
const { validate } = useForm('passwordResetForm')

const username = ref('')
const error = ref(false)
const errorMessage = ref('')
const processing = ref(false)
const getErrorMessage = (err: unknown) => err instanceof Error ? err.message : 'Failed to initiate password reset'

const handleReset = async () => {
  if (!validate()) return

  processing.value = true
  error.value = false

  try {
    await authStore.resetPassword(username.value)

    init({ message: 'Reset code sent to your email', color: 'success' })
    router.push({ name: 'confirm-password-reset' })
  } catch (err) {
    error.value = true
    errorMessage.value = getErrorMessage(err)
  } finally {
    processing.value = false
  }
}
</script>
