import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    plugins: [vue(), tailwindcss(), {
      name: 'catalog-preconnect',
      transformIndexHtml() {
        const endpoint = process.env.VITE_SUPABASE_URL || env.VITE_SUPABASE_URL
        if (!endpoint) return
        const url = new URL(endpoint)
        if (url.protocol !== 'https:') return
        return [{ tag: 'link', attrs: { rel: 'preconnect', href: url.origin, crossorigin: true } }]
      },
    }],
  }
})
