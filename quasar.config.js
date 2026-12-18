// QuietSpot – Quasar Konfiguration
// https://v2.quasar.dev/quasar-cli-vite/quasar-config-file

import { defineConfig } from '#q-app'
import { readFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

export default defineConfig(() => {
  return {
    boot: ['app-init'],
    css: ['app.scss'],
    extras: ['material-icons'],

    build: {
      target: {},
      vueRouterMode: 'hash',
      defineEnv: {
        APP_VERSION: pkg.version,
        BUILD_TIME: new Date().toISOString()
      }
    },

    devServer: {
      open: false,
      port: 9000,
      // REST-Server (server/index.js) läuft im Dev-Modus auf Port 3000
      proxy: {
        '/api': { target: 'http://localhost:3000', changeOrigin: true },
        '/uploads': { target: 'http://localhost:3000', changeOrigin: true }
      }
    },

    framework: {
      config: {
        dark: 'auto',
        notify: { position: 'top', timeout: 2500 }
      },
      iconSet: 'material-icons',
      lang: 'de-DE',
      plugins: ['Notify', 'Dialog', 'LocalStorage', 'Loading']
    },

    animations: ['fadeIn', 'fadeOut'],

    pwa: {
      // eigener Service Worker (src-pwa/sw/custom-sw.js) – Workbox injiziert das Precache-Manifest
      workboxMode: 'InjectManifest',
      swFilename: 'sw.js',
      manifestFilename: 'manifest.json',
      injectPWAMetaTags: true,
      extendPWAInjectManifestOptions (cfg) {
        // Fonts & Icons ebenfalls precachen (Workbox: statische Inhalte)
        cfg.globPatterns = ['**/*.{js,css,html,png,svg,ico,woff,woff2,json}']
        cfg.maximumFileSizeToCacheInBytes = 4 * 1024 * 1024
      }
    }
  }
})
