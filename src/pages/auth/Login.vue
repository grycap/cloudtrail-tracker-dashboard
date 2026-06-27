<template>
  <VaForm
    ref="form"
    class="login-form"
    @submit.prevent="submit"
  >
    <span class="login-kicker">{{ t('auth.welcomeBack') }}</span>
    <h1>{{ t('auth.login') }}</h1>
    <p class="login-intro">{{ t('auth.loginHelp') }}</p>
    <VaInput
      v-model="formData.username"
      :rules="[validators.required]"
      class="login-input"
      :label="t('common.username')"
      type="username"
      background="textInput"
      @keydown.enter="submit"
    />
    <VaValue
      v-slot="isPasswordVisible"
      :default-value="false"
    >
      <VaInput
        v-model="formData.password"
        :rules="[validators.required]"
        :type="isPasswordVisible.value ? 'text' : 'password'"
        class="login-input"
        :label="t('auth.password')"
        background="textInput"
        @keydown.enter="submit"
        @clickAppendInner.stop="isPasswordVisible.value = !isPasswordVisible.value"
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

    <div class="login-options">
      <VaCheckbox
        v-model="formData.keepLoggedIn"
        :label="t('auth.keepSignedIn')"
      />
    </div>

    <div class="login-action">
      <VaButton
        class="login-button"
        size="large"
        @click="submit"
      >
        {{ t('auth.login') }}
      </VaButton>
    </div>
  </VaForm>
</template>

<script lang="ts" setup>
import { reactive } from 'vue'
import { useRouter } from 'vue-router'
import { useForm, useToast } from 'vuestic-ui'
import { validators } from '../../services/utils'
import { useAuthStore } from '../../stores/auth'
import { useI18n } from 'vue-i18n'

const { validate } = useForm('form')
const { push } = useRouter()
const { init } = useToast()
const authStore = useAuthStore()
const { t } = useI18n()

const getErrorMessage = (error: unknown) => error instanceof Error ? error.message : t('common.unknownError')

const formData = reactive({
  username: '',
  password: '',
  keepLoggedIn: false,
})

const submit = async () => {
  if (validate()) {
    try {
      await authStore.login(formData.username, formData.password)
      // init({ message: 'Login successful', color: 'success' })
      push({ name: 'dashboard' })
    } catch (error) {
      init({ message: t('auth.loginError', { error: getErrorMessage(error) }), color: 'danger' })
    }
  }
}
</script>
<style scoped>
.login-form h1 {
  margin: 0;
  color: #13251f;
  font-size: clamp(2rem, 4vw, 2.65rem);
  font-weight: 780;
  line-height: 1.1;
  letter-spacing: -0.045em;
}

.login-kicker {
  display: block;
  margin-bottom: 0.75rem;
  color: #258361;
  font-size: 0.7rem;
  font-weight: 800;
  letter-spacing: 0.15em;
  text-transform: uppercase;
}

.login-intro {
  margin: 0.8rem 0 2rem;
  color: #70817c;
  font-size: 0.92rem;
  line-height: 1.55;
}

.login-input {
  display: block;
  margin-bottom: 1rem;
}

.login-options {
  display: flex;
  align-items: center;
  min-height: 2rem;
  margin-top: 0.15rem;
}

.login-action {
  margin-top: 1.5rem;
}

.login-button {
  width: 100%;
  min-height: 3rem;
  border-radius: 0.75rem;
  box-shadow: 0 12px 26px rgba(53, 186, 138, 0.22);
}

:deep(.va-input-wrapper__field) {
  min-height: 3.15rem;
  border-radius: 0.75rem;
  border-color: rgba(18, 72, 55, 0.1);
}

:deep(.va-input-wrapper__field:has(input:-webkit-autofill)) {
  background-color: var(--va-text-input) !important;
}

:deep(.va-input-wrapper__field input:-webkit-autofill) {
  -webkit-box-shadow: 0 0 0 1000px var(--va-text-input) inset;
  transition: background-color 5000s ease-in-out 0s;
}
</style>
