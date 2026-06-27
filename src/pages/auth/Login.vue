<template>
  <VaForm
    ref="form"
    @submit.prevent="submit"
  >
    <h1 class="font-semibold text-4xl mb-4">
      {{ t('auth.login') }}
    </h1>
    <VaInput
      v-model="formData.username"
      :rules="[validators.required]"
      class="mb-4"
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
        class="mb-4"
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

    <div class="auth-layout__options flex flex-col sm:flex-row items-start sm:items-center justify-between">
      <VaCheckbox
        v-model="formData.keepLoggedIn"
        class="mb-2 sm:mb-0"
        :label="t('auth.keepSignedIn')"
      />
      <RouterLink
        :to="{ name: 'recover-password' }"
        class="mt-2 sm:mt-0 sm:ml-1 font-semibold text-primary"
      >
        {{ t('auth.forgotPassword') }}
      </RouterLink>
    </div>

    <div class="flex justify-center mt-4">
      <VaButton
        class="w-full"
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
:deep(.va-input-wrapper__field:has(input:-webkit-autofill)) {
  background-color:var(--va-text-input)  !important;
}

:deep(.va-input-wrapper__field input:-webkit-autofill) {
  -webkit-box-shadow: 0 0 0px 1000px var(--va-text-input)  inset;
  transition: background-color 5000s ease-in-out 0s;
}
</style>
