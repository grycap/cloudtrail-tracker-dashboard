import './scss/main.scss'

import { createApp } from 'vue'
import App from './App.vue'
import i18n from './i18n'
import { createVuestic } from 'vuestic-ui'

import { createPinia } from 'pinia'
import router from './router'
import vuesticGlobalConfig from './services/vuestic-ui/global-config'
import { Amplify } from 'aws-amplify'
import { amplifyConfig } from './amplifyConfig'

Amplify.configure({
  Auth: {
    Cognito: {
      userPoolId: amplifyConfig.Auth.Cognito.userPoolId,
      userPoolClientId: amplifyConfig.Auth.Cognito.userPoolClientId,
    },
  },
})
const app = createApp(App)

app.use(createPinia())
app.use(router)
app.use(i18n)
app.use(createVuestic({ config: vuesticGlobalConfig }))

app.mount('#app')
