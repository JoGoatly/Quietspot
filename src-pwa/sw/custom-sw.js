/*
 * QuietSpot Service Worker (Workbox, InjectManifest-Modus)
 *
 *  - Precaching aller statischen Inhalte (JS, CSS, Fonts, Icons, index.html)
 *  - Runtime-Caching:
 *      GET /api/*        NetworkFirst  -> Daten sind auch offline lesbar
 *      /uploads/*        CacheFirst    -> Fotos der Lernorte
 *      Kartenkacheln     StaleWhileRevalidate
 *  - Update-Handling: neuer SW wartet, bis der Benutzer "Aktualisieren" klickt
 *  - Push-Nachrichten vom Server + Klick auf Benachrichtigungen
 */
import { clientsClaim } from 'workbox-core'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { NetworkFirst, CacheFirst, StaleWhileRevalidate } from 'workbox-strategies'
import { ExpirationPlugin } from 'workbox-expiration'
import { CacheableResponsePlugin } from 'workbox-cacheable-response'
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute
} from 'workbox-precaching'

// Kein automatisches skipWaiting -> die App fragt den Benutzer (Update-Funktionalität)
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting()
})
clientsClaim()

/* ---------------------------------------------------- Precaching (statisch) */
precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()

if (import.meta.env.QUASAR_PROD) {
  // Alle Navigationen -> index.html aus dem Cache (SPA funktioniert offline)
  registerRoute(
    new NavigationRoute(
      createHandlerBoundToURL(import.meta.env.QUASAR_PWA_FALLBACK_HTML),
      {
        denylist: [
          new RegExp(import.meta.env.QUASAR_PWA_SERVICE_WORKER_REGEX),
          /workbox-(.)*\.js$/,
          /^\/api\//,
          /^\/uploads\//
        ]
      }
    )
  )
}

/* ------------------------------------------- Runtime-Caching: REST (GET) */
registerRoute(
  ({ url, request }) => request.method === 'GET' && url.origin === self.location.origin && url.pathname.startsWith('/api/') && !url.pathname.startsWith('/api/health'),
  new NetworkFirst({
    cacheName: 'qs-api',
    networkTimeoutSeconds: 4,
    plugins: [
      new CacheableResponsePlugin({ statuses: [200] }),
      new ExpirationPlugin({ maxEntries: 50, maxAgeSeconds: 30 * 24 * 60 * 60 })
    ]
  })
)

/* ------------------------------------------- Runtime-Caching: Fotos */
registerRoute(
  ({ url }) => url.origin === self.location.origin && url.pathname.startsWith('/uploads/'),
  new CacheFirst({
    cacheName: 'qs-photos',
    plugins: [
      new CacheableResponsePlugin({ statuses: [200] }),
      new ExpirationPlugin({ maxEntries: 80, maxAgeSeconds: 60 * 24 * 60 * 60 })
    ]
  })
)

/* ------------------------------------------- Runtime-Caching: Karte */
registerRoute(
  ({ url }) => url.hostname.endsWith('tile.openstreetmap.org'),
  new StaleWhileRevalidate({
    cacheName: 'qs-map-tiles',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 400, maxAgeSeconds: 14 * 24 * 60 * 60 })
    ]
  })
)

/* ------------------------------------------- Push-Nachrichten (Server -> Client) */
const VIBRATE_BY_LEVEL = {
  5: [80, 60, 80],
  4: [80, 60, 80],
  3: [150],
  2: [300, 100, 300],
  1: [300, 100, 300, 100, 300]
}

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data?.text() }
  }

  event.waitUntil(
    self.registration.showNotification(data.title || 'QuietSpot', {
      body: data.body || '',
      tag: data.tag,
      icon: 'icons/icon-192x192.png',
      badge: 'icons/badge-96x96.png',
      vibrate: VIBRATE_BY_LEVEL[data.level] || [100, 50, 100],
      data: { url: data.url || '/#/' }
    })
  )
})

/* ------------------------------------------- Klick auf Benachrichtigung */
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = event.notification.data?.url || '/#/'

  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const client = all.find(c => c.url.startsWith(self.location.origin))
    if (client) {
      await client.focus()
      client.postMessage({ type: 'navigate', url })
    } else {
      await self.clients.openWindow(url)
    }
  })())
})
