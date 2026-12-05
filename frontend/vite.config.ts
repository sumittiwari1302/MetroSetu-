import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'node:path';

export default defineConfig({
  plugins: [
    react(),
    !process.env.VITEST &&
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: null,
        manifest: false,
        filename: 'sw.js',
        includeAssets: ['manifest.webmanifest', 'icons/*.svg'],
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,json,webmanifest}'],
          runtimeCaching: [
            {
              urlPattern: /\/api\/(stations|interchange\/district-court|shuttles|fare\/tariff)/,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'metrosetu-static-api-v1',
                expiration: {
                  maxEntries: 32,
                  maxAgeSeconds: 60 * 60 * 24 * 7,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
      }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@shared': path.resolve(__dirname, '../shared'),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/tests/setup.ts',
  },
});
