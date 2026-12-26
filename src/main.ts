import './assets/main.scss'
import './assets/identity.scss'
import './assets/insights.scss'

import { createApp } from 'vue'
import App from './TrackerApp.vue'
import { registerServiceWorker } from './lib/pwa'

const app = createApp(App)

app.mount('#app')
registerServiceWorker()
