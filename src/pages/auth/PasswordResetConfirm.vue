<template>
  <VaForm
    ref="confirmForm"
    @submit.prevent="handleConfirm"
  >
    <h1 class="font-semibold text-4xl mb-4">
      {{ t('auth.confirmReset') }}
    </h1>

    <VaInput
      v-model="username"
      :label="t('common.username')"
      class="mb-4"
      background="textInput"
      :rules="[validators.required]"
      @keydown.enter="handleConfirm"
    />

    <VaInput
      v-model="code"
      :label="t('auth.confirmationCode')"
      class="mb-4"
      background="textInput"
      :rules="[validators.required]"
      @keydown.enter="handleConfirm"
    />

    <VaValue
      v-slot="isPasswordVisible"
      :default-value="false"
    >
      <VaInput
        v-model="password"
        :label="t('auth.newPassword')"
        class="mb-4"
        :type="isPasswordVisible.value ? 'text' : 'password'"
        background="textInput"
        :rules="[validators.required]"
        @clickAppendInner.stop="isPasswordVisible.value = !isPasswordVisible.value"
        @keydown.enter="handleConfirm"
      >
        <template #appendInner>
          <VaIcon
            :name="isPasswordVisible.value ? 'mso-visibility_off' : 'mso-visibility'"
            class="cursor-pointer"
            color="secondary"
          />
        </template>
      </VaInput>
    </VaValue>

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
        @click="handleConfirm"
      >
        {{ t('auth.confirmPasswordReset') }}
      </VaButton>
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
const router = useRouter()
const { init } = useToast()
const { validate } = useForm('confirmForm')
const { t } = useI18n()

const username = ref('')
const code = ref('')
const password = ref('')
const error = ref(false)
const errorMessage = ref('')
const processing = ref(false)
const getErrorMessage = (err: unknown) => err instanceof Error ? err.message : t('common.unknownError')

const handleConfirm = async () => {
  if (!validate()) return

  processing.value = true
  error.value = false

  try {
    await authStore.confirmResetPassword(username.value, code.value, password.value)
    init({ message: t('auth.passwordResetSuccess'), color: 'success' })
    router.replace({ name: 'login' })
  } catch (err) {
    error.value = true
    errorMessage.value = getErrorMessage(err)
  } finally {
    processing.value = false
  }
}
</script>
