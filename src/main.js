import { createApp } from 'vue'
import { createPinia } from 'pinia'
import router from './router/index.js'
import '@fontsource-variable/dm-sans'
import '@fontsource/anton/latin-400.css'
import '@fontsource/permanent-marker/latin-400.css'
import './styles.css'
import App from './App.vue'
import { i18n, setLanguage } from './i18n.js'
import '@fontsource-variable/plus-jakarta-sans'
import '@fontsource/noto-sans-tamil/tamil-400.css'
import './experience.css'
setLanguage(i18n.global.locale.value)

createApp(App).use(createPinia()).use(router).use(i18n).mount('#app')
