// Website Storage: IndexedDB (über die "idb"-Bibliothek)
// - spots / measurements: lokale Kopie aller Daten (offline lesbar)
// - outbox: offline angelegte/geänderte Einträge, die noch zum Server müssen
import { openDB } from 'idb'

const DB_NAME = 'quietspot'
const DB_VERSION = 1

let dbPromise

function db () {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade (database) {
        database.createObjectStore('spots', { keyPath: 'id' })
        const m = database.createObjectStore('measurements', { keyPath: 'id' })
        m.createIndex('spotId', 'spotId')
        database.createObjectStore('outbox', { keyPath: 'key' })
      }
    })
  }
  return dbPromise
}

// Vue-Proxies in reine Objekte umwandeln (IndexedDB kann keine Proxies klonen)
const plain = (obj) => JSON.parse(JSON.stringify(obj))

export const localdb = {
  async getAll (store) {
    return (await db()).getAll(store)
  },

  async put (store, value) {
    return (await db()).put(store, plain(value))
  },

  async delete (store, key) {
    return (await db()).delete(store, key)
  },

  async replaceAll (store, values) {
    const tx = (await db()).transaction(store, 'readwrite')
    await tx.store.clear()
    await Promise.all(values.map(v => tx.store.put(plain(v))))
    await tx.done
  },

  async deleteMeasurementsOfSpot (spotId) {
    const tx = (await db()).transaction('measurements', 'readwrite')
    let cursor = await tx.store.index('spotId').openCursor(spotId)
    while (cursor) {
      await cursor.delete()
      cursor = await cursor.continue()
    }
    await tx.done
  }
}
