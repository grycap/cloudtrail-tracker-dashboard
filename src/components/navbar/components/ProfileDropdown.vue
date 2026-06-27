<template>
  <div class="profile-dropdown-wrapper">
    <VaDropdown
      v-model="isShown"
      :offset="[8, 0]"
      :close-on-content-click="false"
      stick-to-edges
    >
      <template #anchor>
        <VaButton
          preset="secondary"
          color="textPrimary"
          :aria-label="t('preferences.open')"
          class="profile-dropdown__trigger"
        >
          <span class="profile-dropdown__identity">
            <VaAvatar
              :size="32"
              color="info"
              src="/student.png"
              style="background-color: var(--va-warning);"
            />
            <span class="profile-dropdown__username">{{ username }}</span>
            <VaIcon
              name="mso-keyboard_arrow_down"
              size="18px"
              class="profile-dropdown__chevron"
              :class="{ 'profile-dropdown__chevron--open': isShown }"
            />
          </span>
        </VaButton>
      </template>

      <VaDropdownContent class="profile-dropdown__content">
        <section class="profile-dropdown__section">
          <span class="profile-dropdown__label">{{ t('preferences.language') }}</span>
          <div class="profile-dropdown__language-options">
            <VaButton
              v-for="option in languageOptions"
              :key="option.value"
              size="small"
              :preset="locale === option.value ? 'primary' : 'secondary'"
              :color="locale === option.value ? 'primary' : 'textPrimary'"
              @click="setLocale(option.value)"
            >
              {{ option.label }}
            </VaButton>
          </div>
        </section>

        <section class="profile-dropdown__section profile-dropdown__theme-row">
          <span>
            <span class="profile-dropdown__label">{{ t('preferences.appearance') }}</span>
            <span class="profile-dropdown__value">
              {{ isDarkTheme ? t('buttonSelect.dark') : t('buttonSelect.light') }}
            </span>
          </span>
          <VaSwitch
            v-model="isDarkTheme"
            size="small"
            color="primary"
            :aria-label="themeButtonLabel"
          />
        </section>

        <section class="profile-dropdown__section">
          <VaButton
            preset="secondary"
            color="danger"
            icon="mso-logout"
            :loading="isLoggingOut"
            class="profile-dropdown__logout"
            @click="logout"
          >
            {{ t('user.logout') }}
          </VaButton>
        </section>
      </VaDropdownContent>
    </VaDropdown>
  </div>
</template>

<script lang="ts" setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useColors } from 'vuestic-ui'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '../../../stores/auth'
const { applyPreset, currentPresetName } = useColors()
const THEME_STORAGE_KEY = 'theme-preset'
const LOCALE_STORAGE_KEY = 'locale'

const isDarkTheme = computed({
  get: () => currentPresetName.value === 'dark',
  set: (value: boolean) => {
    applyPreset(value ? 'dark' : 'light')
  },
})

const { t, locale } = useI18n()
const authStore = useAuthStore()
const router = useRouter()
const { username } = storeToRefs(authStore)
const isShown = ref(false)
const isLoggingOut = ref(false)
const languageOptions = [
  { value: 'es', label: 'Español' },
  { value: 'gb', label: 'English' },
] as const
const themeButtonLabel = computed(() =>
  isDarkTheme.value ? t('buttonSelect.switchToLight') : t('buttonSelect.switchToDark'),
)

const setLocale = (value: 'es' | 'gb') => {
  locale.value = value
  localStorage.setItem(LOCALE_STORAGE_KEY, value)
}

const logout = async () => {
  if (isLoggingOut.value) return

  isLoggingOut.value = true
  try {
    await authStore.logout()
  } catch (error) {
    console.error('Error signing out:', error)
  } finally {
    isLoggingOut.value = false
    isShown.value = false
    await router.push({ name: 'login' })
  }
}

onMounted(() => {
  const savedTheme = localStorage.getItem(THEME_STORAGE_KEY)
  if (savedTheme === 'dark' || savedTheme === 'light') {
    applyPreset(savedTheme)
    return
  }

  if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
    applyPreset('dark')
  }
})

watch(currentPresetName, (preset) => {
  if (preset === 'dark' || preset === 'light') {
    localStorage.setItem(THEME_STORAGE_KEY, preset)
  }
})
</script>

<style lang="scss" scoped>
.profile-dropdown {
  &__trigger {
    border-radius: 999px;
  }

  &__username {
    max-width: 12rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__identity {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
  }

  &__chevron {
    transition: transform 160ms ease;

    &--open {
      transform: rotate(180deg);
    }
  }

  &__content {
    width: 16rem;
    max-width: calc(100vw - 1rem);
    padding: 0.75rem;
  }

  &__section {
    padding: 0.5rem;

    & + & {
      border-top: 1px solid var(--va-background-border);
      margin-top: 0.5rem;
      padding-top: 1rem;
    }
  }

  &__label {
    display: block;
    color: var(--va-secondary);
    font-size: 0.75rem;
    font-weight: 600;
    margin-bottom: 0.5rem;
  }

  &__value {
    display: block;
    font-size: 0.875rem;
  }

  &__language-options {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
  }

  &__theme-row {
    display: flex;
    align-items: center;
    justify-content: space-between;

    .profile-dropdown__label {
      margin-bottom: 0.125rem;
    }
  }

  &__logout {
    width: 100%;
    justify-content: flex-start;
  }

  @media screen and (max-width: 640px) {
    &__username {
      display: none;
    }
  }
}
</style>
