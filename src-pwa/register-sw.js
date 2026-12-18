// Registriert den Service Worker und meldet dessen Zustand an die App
// (siehe src/boot/app-init.js -> Pinia "app"-Store)
import { register } from 'register-service-worker'

const state = (window.__qsServiceWorker = { registration: null, updated: false })

const emit = (name, registration) =>
  window.dispatchEvent(new CustomEvent(name, { detail: registration }))

register(import.meta.env.QUASAR_SERVICE_WORKER_FILE, {
  ready (registration) {
    state.registration = registration
    emit('qs:sw-ready', registration)
  },

  registered (registration) {
    state.registration = registration
    // Stündlich nach einer neuen Version suchen
    setInterval(() => registration.update().catch(() => {}), 60 * 60 * 1000)
  },

  cached () {
    console.info('[sw] Inhalte für die Offline-Nutzung gecacht')
  },

  updatefound () {
    console.info('[sw] Neue Version wird geladen …')
  },

  updated (registration) {
    // Neuer Service Worker wartet -> App zeigt "Update verfügbar"
    state.registration = registration
    state.updated = true
    emit('qs:sw-updated', registration)
  },

  offline () {
    console.info('[sw] Keine Verbindung – App läuft offline')
  },

  error (err) {
    console.error('[sw] Registrierung fehlgeschlagen:', err)
  }
})
