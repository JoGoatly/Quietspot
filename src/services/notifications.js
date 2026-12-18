// Lokale Benachrichtigungen (über den Service Worker) und Web-Push-Abo
import { api } from './api.js'

export const notificationsSupported = () => 'Notification' in window && 'serviceWorker' in navigator
export const pushSupported = () => notificationsSupported() && 'PushManager' in window

export const permission = () => (notificationsSupported() ? Notification.permission : 'unsupported')

export async function requestPermission () {
  if (!notificationsSupported()) return 'unsupported'
  if (Notification.permission !== 'default') return Notification.permission
  return Notification.requestPermission()
}

async function registration () {
  if (!('serviceWorker' in navigator)) return null
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise(resolve => setTimeout(() => resolve(null), 3000))
  ])
}

/**
 * Zeigt eine lokale Benachrichtigung über den Service Worker an.
 * Funktioniert auch, wenn die App im Hintergrund ist (Tab nicht sichtbar).
 */
export async function showLocalNotification (title, { body, tag, url = '/#/', vibrate = [80, 60, 80] } = {}) {
  if (permission() !== 'granted') return false
  const reg = await registration()
  const options = {
    body,
    tag,
    icon: 'icons/icon-192x192.png',
    badge: 'icons/badge-96x96.png',
    vibrate,
    data: { url }
  }
  if (reg) {
    await reg.showNotification(title, options)
  } else {
    new Notification(title, options) // eslint-disable-line no-new
  }
  return true
}

function urlBase64ToUint8Array (base64) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from([...raw].map(c => c.charCodeAt(0)))
}

export async function currentSubscription () {
  if (!pushSupported()) return null
  const reg = await registration()
  return reg ? reg.pushManager.getSubscription() : null
}

export async function subscribePush () {
  if (!pushSupported()) throw new Error('Push wird von diesem Browser nicht unterstützt')
  const perm = await requestPermission()
  if (perm !== 'granted') throw new Error('Benachrichtigungen wurden nicht erlaubt')
  const reg = await registration()
  if (!reg) throw new Error('Service Worker ist nicht aktiv')

  const { publicKey } = await api.pushPublicKey()
  let sub = await reg.pushManager.getSubscription()
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey)
    })
  }
  await api.pushSubscribe(sub.toJSON())
  return sub
}

export async function unsubscribePush () {
  const sub = await currentSubscription()
  if (!sub) return
  await api.pushUnsubscribe(sub.endpoint).catch(() => {})
  await sub.unsubscribe()
}

export async function sendTestPush () {
  const sub = await currentSubscription()
  if (!sub) throw new Error('Dieses Gerät ist nicht für Push angemeldet')
  await api.pushTest(sub.endpoint)
}
