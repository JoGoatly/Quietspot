// REST-Client für den QuietSpot-Server
import { uuid } from '@/utils/format.js'

// Eindeutige Geräte-ID (damit der Server Push-Nachrichten nicht an den Absender schickt)
export function clientId () {
  let id = localStorage.getItem('qs-client-id')
  if (!id) {
    id = uuid()
    localStorage.setItem('qs-client-id', id)
  }
  return id
}

export class NetworkError extends Error {
  constructor (message) {
    super(message)
    this.name = 'NetworkError'
  }
}

export class ApiError extends Error {
  constructor (message, status) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function request (method, url, body, { timeout = 10000 } = {}) {
  const headers = { 'X-Client-Id': clientId() }
  let payload
  if (body instanceof FormData) {
    payload = body
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }

  let res
  try {
    res = await fetch(`/api${url}`, {
      method,
      headers,
      body: payload,
      signal: AbortSignal.timeout(timeout)
    })
  } catch (err) {
    throw new NetworkError(err.name === 'TimeoutError' ? 'Zeitüberschreitung' : 'Server nicht erreichbar')
  }

  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(data.error || `Fehler ${res.status}`, res.status)
  return data
}

export const api = {
  health: () => request('GET', '/health', undefined, { timeout: 4000 }),

  getSpots: () => request('GET', '/spots'),
  saveSpot: (spot) => request('POST', '/spots', spot),
  deleteSpot: (id) => request('DELETE', `/spots/${encodeURIComponent(id)}`),

  uploadPhoto (id, blob) {
    const form = new FormData()
    form.append('photo', blob, 'foto.jpg')
    return request('POST', `/spots/${encodeURIComponent(id)}/photo`, form, { timeout: 30000 })
  },
  deletePhoto: (id) => request('DELETE', `/spots/${encodeURIComponent(id)}/photo`),

  getMeasurements: () => request('GET', '/measurements'),
  saveMeasurement: (m) => request('POST', '/measurements', m),
  deleteMeasurement: (id) => request('DELETE', `/measurements/${encodeURIComponent(id)}`),

  pushPublicKey: () => request('GET', '/push/public-key'),
  pushSubscribe: (subscription) => request('POST', '/push/subscribe', { subscription, clientId: clientId() }),
  pushUnsubscribe: (endpoint) => request('POST', '/push/unsubscribe', { endpoint }),
  pushTest: (endpoint) => request('POST', '/push/test', { endpoint })
}
