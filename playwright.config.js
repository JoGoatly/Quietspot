// End-2-End-Tests für QuietSpot
//   npm run build      (einmalig: PWA bauen)
//   npm run test:e2e
import { defineConfig } from '@playwright/test'

const PORT = 3123

export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  workers: 1,
  fullyParallel: false,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'tests/report' }]],

  use: {
    baseURL: `http://localhost:${PORT}`,
    // installierter Edge-Browser (kein extra Download nötig); alternativ: npx playwright install chromium
    channel: process.env.PW_CHANNEL || 'msedge',
    locale: 'de-AT',
    permissions: ['microphone', 'geolocation', 'notifications'],
    geolocation: { latitude: 48.2082, longitude: 16.3738, accuracy: 15 },
    launchOptions: {
      // Fake-Mikrofon liefert einen Testton -> echte Messung ohne Hardware
      args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream']
    },
    serviceWorkers: 'allow',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },

  webServer: {
    // frische Test-Datenbank, dann den echten REST-Server (liefert auch die gebaute PWA aus)
    command: 'node tests/test-server.js',
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: false,
    env: { PORT: String(PORT), DATA_DIR: 'tests/.data' }
  }
})
