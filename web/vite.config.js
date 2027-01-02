import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => ({
  base: mode === 'native' ? '/' : '/ntac-platform/',
  build: { outDir: mode === 'native' ? 'dist-native' : 'dist' },

  plugins: [
    react(),

    mode !== 'native' && VitePWA({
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

        theme_color: '#18191D',
        background_color: '#18191D',

        display: 'standalone',
        start_url: '/ntac-platform/',
        scope: '/ntac-platform/',

        icons: [
          {
            src: '/ntac-platform/club-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/ntac-platform/club-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: '/ntac-platform/club-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
}))
