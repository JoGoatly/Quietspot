// Lernorte & Messungen – Pinia Store
//
// Datenfluss (offline-first):
//  1. Jede Änderung wird sofort im State + in IndexedDB gespeichert (bleibt nach Refresh erhalten)
//  2. Die Änderung landet in der Outbox (IndexedDB bzw. Local Storage für Deletes)
//  3. flush() schickt die Outbox an den REST-Server, sobald eine Verbindung besteht
//  4. sync() holt danach den aktuellen Server-Stand und legt noch offene lokale Änderungen darüber
import { defineStore } from 'pinia'
import { Notify } from 'quasar'
import { api, NetworkError } from '@/services/api.js'
import { localdb } from '@/services/localdb.js'
import { outbox } from '@/services/outbox.js'
import { showLocalNotification } from '@/services/notifications.js'
import { vibrate } from '@/services/feedback.js'
import { spotStats } from '@/utils/stats.js'
import { uuid } from '@/utils/format.js'
import { useAppStore } from './app.js'
import { useSettingsStore } from './settings.js'

let flushPromise = null
let flushRequested = false // während eines laufenden Sync kam etwas Neues in die Outbox

const SPOT_FIELDS = ['name', 'category', 'lat', 'lng', 'note', 'favorite']
const MEASUREMENT_FIELDS = ['spotId', 'avgDb', 'peakDb', 'level', 'rating', 'note', 'durationSec', 'profile', 'lat', 'lng', 'sessionId', 'endedAt']

const pick = (obj, keys) => Object.fromEntries(keys.filter(k => k in obj).map(k => [k, obj[k]]))
const now = () => new Date().toISOString()
const byNewest = (a, b) => (a.createdAt < b.createdAt ? 1 : -1)

export const useSpotsStore = defineStore('spots', {
  state: () => ({
    spots: [],
    measurements: [],
    loaded: false,
    syncing: false,
    pending: 0,
    lastSync: localStorage.getItem('qs-last-sync')
  }),

  getters: {
    byId: (s) => (id) => s.spots.find(x => x.id === id),

    measurementsOf: (s) => (spotId) => s.measurements.filter(m => m.spotId === spotId).sort(byNewest),

    // Statistik pro Ort (Ø-Pegel, ruhigste Tageszeit, Bewertung …)
    stats (s) {
      const grouped = {}
      for (const m of s.measurements) (grouped[m.spotId] ||= []).push(m)
      return Object.fromEntries(s.spots.map(spot => [spot.id, spotStats(grouped[spot.id] || [])]))
    },

    // Rangliste: ruhigster Ort zuerst, Orte ohne Messung am Ende
    ranking () {
      return [...this.spots]
        .filter(spot => this.stats[spot.id].avgDb != null)
        .sort((a, b) => this.stats[a.id].avgDb - this.stats[b.id].avgDb)
        .map(spot => spot.id)
    }
  },

  actions: {
    /* ------------------------------------------------------------ Laden */

    async init () {
      const [spots, measurements] = await Promise.all([
        localdb.getAll('spots'),
        localdb.getAll('measurements')
      ])
      this.spots = spots.sort(byNewest)
      this.measurements = measurements.sort(byNewest)
      this.loaded = true
      await this.refreshPending()
      this.sync()
    },

    async refreshPending () {
      this.pending = await outbox.count()
    },

    /** Outbox an den Server senden. Gibt die Anzahl übertragener Änderungen zurück. */
    flush () {
      const app = useAppStore()
      if (!app.browserOnline) return Promise.resolve(0)
      if (flushPromise) {
        flushRequested = true
        return flushPromise
      }

      flushPromise = (async () => {
        let sent = 0
        try {
          do {
            flushRequested = false
            sent += await this.flushOnce()
          } while (flushRequested)
          app.serverReachable = true
        } catch (err) {
          if (err instanceof NetworkError) app.markServerUnreachable()
          else throw err
        } finally {
          await this.refreshPending()
          flushPromise = null
        }
        return sent
      })()
      return flushPromise
    },

    /** Ein Durchlauf durch die Outbox (wirft NetworkError, wenn der Server weg ist) */
    async flushOnce () {
      let sent = 0

      for (const item of await outbox.upserts()) {
        try {
          if (item.entity === 'spot') await api.saveSpot(item.data)
          else await api.saveMeasurement(item.data)
        } catch (err) {
          if (err instanceof NetworkError) throw err
          console.warn('[sync] verworfen:', item.key, err.message) // ungültig -> verwerfen
        }
        // nur entfernen, wenn der Eintrag inzwischen nicht erneut geändert wurde
        await outbox.removeUpsert(item.entity, item.id, item.ts)
        sent++
      }

      for (const del of outbox.deletes()) {
        try {
          if (del.entity === 'spot') await api.deleteSpot(del.id)
          else await api.deleteMeasurement(del.id)
        } catch (err) {
          if (err instanceof NetworkError) throw err
        }
        outbox.removeDelete(del.entity, del.id)
        sent++
      }
      return sent
    },

    /** Outbox senden und danach den Server-Stand laden. */
    async sync () {
      const app = useAppStore()
      if (!app.browserOnline) return false
      if (!app.serverReachable && !(await app.checkServer())) return false
      if (this.syncing) return true

      this.syncing = true
      try {
        const sent = await this.flush()
        const [spots, measurements] = await Promise.all([api.getSpots(), api.getMeasurements()])

        // Noch offene lokale Änderungen über den Server-Stand legen
        const upserts = await outbox.upserts()
        const deletes = outbox.deletes()
        const merge = (list, entity) => {
          const map = new Map(list.map(x => [x.id, x]))
          for (const u of upserts.filter(u => u.entity === entity)) map.set(u.id, { ...map.get(u.id), ...u.data })
          for (const d of deletes.filter(d => d.entity === entity)) map.delete(d.id)
          return [...map.values()].sort(byNewest)
        }

        this.spots = merge(spots, 'spot')
        const spotIds = new Set(this.spots.map(s => s.id))
        this.measurements = merge(measurements, 'measurement').filter(m => spotIds.has(m.spotId))

        await localdb.replaceAll('spots', this.spots)
        await localdb.replaceAll('measurements', this.measurements)

        this.lastSync = now()
        localStorage.setItem('qs-last-sync', this.lastSync)

        if (sent > 0) this.announceSync(sent)
        return true
      } catch (err) {
        if (err instanceof NetworkError) app.markServerUnreachable()
        console.warn('[sync]', err.message)
        return false
      } finally {
        this.syncing = false
      }
    },

    announceSync (count) {
      const text = `${count} Offline-Änderung${count === 1 ? '' : 'en'} synchronisiert`
      vibrate('synced')
      if (document.hidden && useSettingsStore().backgroundNotify) {
        // App im Hintergrund -> lokale Benachrichtigung über den Service Worker
        showLocalNotification('QuietSpot ist wieder online', { body: text, tag: 'sync', vibrate: [20, 40, 20] })
      } else {
        Notify.create({ message: text, icon: 'cloud_done', color: 'primary' })
      }
    },

    /** Änderung lokal sichern, in die Outbox legen und (wenn möglich) gleich senden */
    async commit (entity, item) {
      await localdb.put(entity === 'spot' ? 'spots' : 'measurements', item)
      const fields = entity === 'spot' ? SPOT_FIELDS : MEASUREMENT_FIELDS
      await outbox.queueUpsert(entity, {
        id: item.id,
        ...pick(item, fields),
        createdAt: item.createdAt,
        updatedAt: item.updatedAt
      })
      await this.refreshPending()
      this.flush().catch(err => console.warn('[sync]', err.message))
    },

    /* ------------------------------------------------------- Lernorte */

    async addSpot (data) {
      const spot = {
        id: uuid(),
        name: data.name.trim(),
        category: data.category || 'sonstiges',
        lat: data.lat ?? null,
        lng: data.lng ?? null,
        note: data.note || '',
        favorite: Boolean(data.favorite),
        photo: null,
        createdAt: now(),
        updatedAt: now()
      }
      this.spots.unshift(spot)
      await this.commit('spot', spot)
      return spot
    },

    async updateSpot (id, patch) {
      const spot = this.byId(id)
      if (!spot) return null
      Object.assign(spot, pick(patch, SPOT_FIELDS), { updatedAt: now() })
      await this.commit('spot', spot)
      return spot
    },

    toggleFavorite (id) {
      const spot = this.byId(id)
      return spot && this.updateSpot(id, { favorite: !spot.favorite })
    },

    async deleteSpot (id) {
      const relatedMeasurementIds = this.measurements.filter(m => m.spotId === id).map(m => m.id)
      this.spots = this.spots.filter(s => s.id !== id)
      this.measurements = this.measurements.filter(m => m.spotId !== id)
      await localdb.delete('spots', id)
      await localdb.deleteMeasurementsOfSpot(id)
      await outbox.queueDelete('spot', id, { relatedMeasurementIds })
      await this.refreshPending()
      this.flush().catch(() => {})
    },

    /* ------------------------------------------- Foto (nur online) */

    async uploadPhoto (id, blob) {
      await this.flush() // Ort muss am Server existieren
      const saved = await api.uploadPhoto(id, blob)
      const spot = this.byId(id)
      if (spot) {
        spot.photo = saved.photo
        await localdb.put('spots', spot)
      }
      return saved.photo
    },

    async removePhoto (id) {
      await api.deletePhoto(id)
      const spot = this.byId(id)
      if (spot) {
        spot.photo = null
        await localdb.put('spots', spot)
      }
    },

    /* ------------------------------------------------------ Messungen */

    async addMeasurement (data) {
      const m = {
        id: data.id || uuid(),
        spotId: data.spotId,
        avgDb: data.avgDb,
        peakDb: data.peakDb,
        level: data.level,
        rating: data.rating || 0,
        note: data.note || '',
        durationSec: data.durationSec,
        profile: data.profile || [],
        lat: data.lat ?? null,
        lng: data.lng ?? null,
        // Dauermessung: Abschnitt bekommt seine echte Start-/Endzeit und die Sitzungs-ID
        sessionId: data.sessionId || null,
        endedAt: data.endedAt || null,
        createdAt: data.createdAt || now()
      }
      // gleiche ID (z. B. nachgetragener Abschnitt) -> ersetzen statt doppelt anlegen
      this.measurements = [m, ...this.measurements.filter(x => x.id !== m.id)].sort(byNewest)
      await this.commit('measurement', m)

      // Ort ohne Standort bekommt automatisch die GPS-Position der Messung
      const spot = this.byId(m.spotId)
      if (spot && spot.lat == null && m.lat != null) {
        await this.updateSpot(spot.id, { lat: m.lat, lng: m.lng })
      }
      return m
    },

    async updateMeasurement (id, patch) {
      const m = this.measurements.find(x => x.id === id)
      if (!m) return null
      Object.assign(m, pick(patch, ['rating', 'note']))
      await this.commit('measurement', m)
      return m
    },

    async deleteMeasurement (id) {
      this.measurements = this.measurements.filter(m => m.id !== id)
      await localdb.delete('measurements', id)
      await outbox.queueDelete('measurement', id)
      await this.refreshPending()
      this.flush().catch(() => {})
    }
  }
})
