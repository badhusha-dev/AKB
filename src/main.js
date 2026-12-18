import { createApp } from 'vue'
import { createPinia } from 'pinia'
import router from './router/index.js'
import '@fontsource-variable/dm-sans'
import '@fontsource/anton/latin-400.css'
import '@fontsource/permanent-marker/latin-400.css'
import './styles.css'
import App from './App.vue'

createApp(App).use(createPinia()).use(router).mount('#app')
