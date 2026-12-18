// NoSQL-Datenbank (NeDB = MongoDB-kompatible API, speichert in Dateien)
import Datastore from '@seald-io/nedb'
import fs from 'node:fs'
import path from 'node:path'

export function openDatabase (dataDir) {
  fs.mkdirSync(dataDir, { recursive: true })

  const db = {
    spots: new Datastore({ filename: path.join(dataDir, 'spots.db'), autoload: true }),
    measurements: new Datastore({ filename: path.join(dataDir, 'measurements.db'), autoload: true }),
    subscriptions: new Datastore({ filename: path.join(dataDir, 'subscriptions.db'), autoload: true })
  }

  db.measurements.ensureIndexAsync({ fieldName: 'spotId' })
  db.subscriptions.ensureIndexAsync({ fieldName: 'endpoint', unique: true })

  // Dateien regelmäßig kompaktieren (NeDB hängt Änderungen nur an)
  for (const store of Object.values(db)) {
    store.setAutocompactionInterval(10 * 60 * 1000)
  }

  return db
}
