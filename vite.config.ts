import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['favicon.png', 'apple-touch-icon.png', 'offline.html'],
      manifest: {
        name: 'Sahaja — Local services, verified skills',
        short_name: 'Sahaja',
        description: 'Local services. Verified skills. Nearby people.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#fbfaf9',
        theme_color: '#fbfaf9',
        lang: 'en-IN',
        icons: [
          { src: '/pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Only the static application shell is precached. Supabase API, auth and
        // storage responses are never cached (no runtimeCaching for them).
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}', 'brand/*.webp'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/auth\/v1/, /^\/rest\/v1/, /^\/storage\/v1/],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  server: { port: 5173 },
})
