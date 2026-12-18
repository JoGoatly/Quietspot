// App-Start: Schrift, Dark Mode, Online-Status, Service-Worker-Events, Daten laden
import { defineBoot } from '#q-app'
import '@fontsource-variable/inter'
import { useAppStore } from '@/stores/app.js'
import { useSettingsStore } from '@/stores/settings.js'
import { useSpotsStore } from '@/stores/spots.js'
import { useMonitorStore } from '@/stores/monitor.js'

export default defineBoot(({ store }) => {
  const app = useAppStore(store)
  const settings = useSettingsStore(store)
  const spots = useSpotsStore(store)

  settings.applyDark()

  /* ---- Online / Offline ---- */
  window.addEventListener('online', async () => {
    app.setBrowserOnline(true)
    if (await app.checkServer()) spots.sync()
  })
  window.addEventListener('offline', () => app.setBrowserOnline(false))

  // Server war nicht erreichbar -> regelmäßig erneut prüfen
  setInterval(async () => {
    if (app.browserOnline && !app.serverReachable && (await app.checkServer())) spots.sync()
  }, 15000)

  // Beim Zurückkehren in die App aktualisieren
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && app.online) spots.sync()
  })

  /* ---- Installation (Add to Home Screen) ---- */
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    app.installPrompt = event
  })
  window.addEventListener('appinstalled', () => {
    app.installPrompt = null
    app.installed = true
  })

  /* ---- Service Worker (Events kommen aus src-pwa/register-sw.js) ---- */
  const sw = window.__qsServiceWorker || {}
  if (sw.registration) app.setRegistration(sw.registration)
  if (sw.updated) app.setUpdateAvailable(sw.registration)
  window.addEventListener('qs:sw-ready', e => app.setRegistration(e.detail))
  window.addEventListener('qs:sw-updated', e => app.setUpdateAvailable(e.detail))

  if ('serviceWorker' in navigator) {
    let reloading = false
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      // Nur neu laden, wenn der Benutzer das Update bestätigt hat
      if (reloading || !app.updateAvailable) return
      reloading = true
      window.location.reload()
    })
    // Klick auf eine Push-Benachrichtigung bei offener App
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data?.type === 'navigate' && event.data.url) {
        window.location.hash = event.data.url.split('#')[1] || '/'
      }
    })
  }

  /* ---- Daten aus IndexedDB laden und mit Server synchronisieren ---- */
  // danach eine unterbrochene Dauermessung (App wurde beendet) nachtragen
  spots.init().then(() => useMonitorStore(store).recover())
})
