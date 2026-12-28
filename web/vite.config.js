import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// Preserve the current Pages build until the production-host cutover.
const appBase = process.env.VITE_APP_BASE_PATH || '/ntac-platform/'
if (!/^\/(?:[a-zA-Z0-9_-]+\/)*$/.test(appBase)) {
  throw new Error('VITE_APP_BASE_PATH must be a local path ending in /')
}

export default defineConfig({
  base: appBase,

  plugins: [
    react(),

    VitePWA({
      registerType: 'prompt',

      injectRegister: false,

      workbox: {
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
      },

      manifest: {
        name: 'NTAC Platform',
        short_name: 'NTAC',
        description: 'NTAC Athlete Training Platform',
        lang: 'ko',

        theme_color: '#101214',
        background_color: '#101214',

        display: 'standalone',
        start_url: appBase,
        scope: appBase,

        icons: [
          {
            src: `${appBase}pwa-192x192.png`,
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: `${appBase}pwa-512x512.png`,
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      },
    }),
  ],
})
