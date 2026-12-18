// Offline-Warteschlange für CUD-Operationen
//
//  Create / Update  -> IndexedDB-Store "outbox" (ein Eintrag pro Objekt, neueste Version gewinnt)
//  Delete           -> Local Storage "qs-pending-deletes" (Zwischenspeicher für Offline-Delete)
//
// Beim nächsten Online-Gehen werden zuerst alle Upserts (Orte vor Messungen)
// und danach alle Deletes an den Server geschickt.
import { localdb } from './localdb.js'

const DELETE_KEY = 'qs-pending-deletes'

const keyOf = (entity, id) => `${entity}:${id}`

function readDeletes () {
  try {
    return JSON.parse(localStorage.getItem(DELETE_KEY)) || []
  } catch {
    return []
  }
}

function writeDeletes (list) {
  localStorage.setItem(DELETE_KEY, JSON.stringify(list))
}

export const outbox = {
  async upserts () {
    const all = await localdb.getAll('outbox')
    // Orte zuerst, damit Messungen einen existierenden Ort referenzieren
    return all.sort((a, b) =>
      (a.entity === b.entity ? a.ts - b.ts : a.entity === 'spot' ? -1 : 1))
  },

  deletes () {
    return readDeletes()
  },

  async queueUpsert (entity, data) {
    await localdb.put('outbox', { key: keyOf(entity, data.id), entity, id: data.id, data, ts: Date.now() })
  },

  async queueDelete (entity, id, { relatedMeasurementIds = [] } = {}) {
    // Ein noch nicht gesendetes Upsert wird hinfällig
    await localdb.delete('outbox', keyOf(entity, id))
    for (const mId of relatedMeasurementIds) await localdb.delete('outbox', keyOf('measurement', mId))

    const list = readDeletes().filter(d => !(d.entity === entity && d.id === id))
    list.push({ entity, id, ts: Date.now() })
    writeDeletes(list)
  },

  async removeUpsert (entity, id, ts) {
    if (ts !== undefined) {
      // Wurde der Eintrag während des Sendens erneut geändert, bleibt die neue Version in der Outbox
      const current = (await localdb.getAll('outbox')).find(x => x.key === keyOf(entity, id))
      if (current && current.ts !== ts) return
    }
    await localdb.delete('outbox', keyOf(entity, id))
  },

  removeDelete (entity, id) {
    writeDeletes(readDeletes().filter(d => !(d.entity === entity && d.id === id)))
  },

  async count () {
    return (await localdb.getAll('outbox')).length + readDeletes().length
  }
}
