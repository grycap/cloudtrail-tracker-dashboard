import { defineStore } from 'pinia'
import {
  getCurrentUser,
  signIn,
  signOut,
  updatePassword,
  confirmResetPassword,
  resetPassword,
} from 'aws-amplify/auth'
import { clearCredentialCache } from './oteador'

interface AuthUserState {
  username: string
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null as AuthUserState | null,
  }),

  getters: {
    isProfessor: (state) => {
      return (
        state.user?.username === 'admin' ||
        state.user?.username.startsWith('gmolto') ||
        state.user?.username.startsWith('amcaar')
      )
    },
    isStudent: (state) => {
      const uname = state.user?.username || ''
      return uname.startsWith('alucloud')
    },
    username(): string {
      return this.user?.username || ''
    },
  },

  actions: {
    async refreshUser() {
      try {
        const { username } = await getCurrentUser()
        this.user = { username }
      } catch {
        this.user = null
        window.localStorage.removeItem('session')
      }
    },
    async login(email: string, password: string) {
      try {
        await signIn({ username: email, password })
        await this.refreshUser()

        return true
      } catch (error) {
        console.error('Login error:', error)
        throw error
      }
    },
    async logout() {
      try {
        await signOut()
        this.user = null
        window.localStorage.removeItem('session')
        window.localStorage.removeItem('EC2 instances_regions')
        clearCredentialCache()
        return true
      } catch (error) {
        console.error('Logout error:', error)
        this.user = null
        window.localStorage.removeItem('session')
        throw error
      }
    },
    async changePassword(oldPass: string, newPass: string) {
      try {
        await updatePassword({
          oldPassword: oldPass,
          newPassword: newPass,
        })
        return { success: true }
      } catch (error) {
        console.error('Error al actualizar la contraseña:', error)
        throw error
      }
    },
    async confirmResetPassword(username: string, code: string, newPass: string) {
      await confirmResetPassword({
        username,
        confirmationCode: code,
        newPassword: newPass,
      })
      return { success: true }
    },
    async resetPassword(username: string) {
      await resetPassword({ username })
      return { success: true }
    },
  },
})
