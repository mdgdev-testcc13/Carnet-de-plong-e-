import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    // GitHub Pages sert le site sous /<nom-du-depot>/ : le workflow renseigne VITE_BASE_PATH.
    base: env.VITE_BASE_PATH || '/',
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    build: {
      rollupOptions: {
        output: {
          // Bibliothèques dans des fichiers séparés : mieux mis en cache entre deux déploiements
          manualChunks(id) {
            if (!id.includes('node_modules')) return
            if (id.includes('@supabase')) return 'supabase'
            if (id.includes('@tanstack')) return 'react-query'
            if (/node_modules\/(react|react-dom|react-router|scheduler)\//.test(id)) return 'react'
          },
        },
      },
    },
  }
})
