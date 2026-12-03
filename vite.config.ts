import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    // GitHub Pages sert le site sous /<nom-du-depot>/ : le workflow renseigne VITE_BASE_PATH.
    base: env.VITE_BASE_PATH || '/',
    plugins: [
      react(),
      tailwindcss(),
      // Mode hors ligne : l'application (HTML, JS, CSS, polices, icônes) est mise en cache
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'auto',
        manifest: false, // public/manifest.webmanifest
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,woff,woff2,webmanifest}'],
          // Modules facultatifs et lourds (import .fit, export PDF) : chargés en ligne à la demande
          globIgnores: ['**/fit-*.js', '**/jspdf*.js', '**/html2canvas*.js', '**/purify*.js', '**/index.es-*.js', '**/icons/*-192.png', '**/icons/*-512.png'],
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
          navigateFallback: 'index.html',
          cleanupOutdatedCaches: true,
          runtimeCaching: [
            {
              // Photos et documents déjà consultés : disponibles hors ligne (le jeton de l'URL signée est ignoré)
              urlPattern: ({ url }) => url.pathname.includes('/storage/v1/object/sign/') && !url.searchParams.has('download'),
              handler: 'CacheFirst',
              options: {
                cacheName: 'carnet-files',
                matchOptions: { ignoreSearch: true },
                expiration: { maxEntries: 400, maxAgeSeconds: 60 * 24 * 3600 },
                cacheableResponse: { statuses: [200] },
              },
            },
            {
              // Fonds de carte OpenStreetMap déjà affichés
              urlPattern: ({ url }) => url.hostname === 'tile.openstreetmap.org',
              handler: 'CacheFirst',
              options: {
                cacheName: 'carnet-tiles',
                expiration: { maxEntries: 600, maxAgeSeconds: 30 * 24 * 3600 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
      }),
    ],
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
