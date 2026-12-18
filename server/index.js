// QuietSpot REST-Server
// Express + NeDB (NoSQL) + Datei-Upload (multer) + Web-Push (VAPID)
import express from 'express'
import multer from 'multer'
import * as webpush from 'web-push'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { openDatabase } from './db.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.PORT) || 3000
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'))
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads')
const DIST_DIR = path.resolve(__dirname, '..', 'dist', 'pwa')

const CATEGORIES = ['bibliothek', 'cafe', 'schule', 'zuhause', 'sonstiges']

fs.mkdirSync(UPLOAD_DIR, { recursive: true })
const db = openDatabase(DATA_DIR)

/* ---------------------------------------------------------------- Web-Push */

function loadVapidKeys () {
  const file = path.join(DATA_DIR, 'vapid.json')
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'))
  const keys = webpush.generateVAPIDKeys()
  fs.writeFileSync(file, JSON.stringify(keys, null, 2))
  return keys
}

const vapid = loadVapidKeys()
webpush.setVapidDetails('mailto:quietspot@example.com', vapid.publicKey, vapid.privateKey)

async function sendPush (subscriptionDocs, payload) {
  const body = JSON.stringify(payload)
  await Promise.all(subscriptionDocs.map(async (doc) => {
    try {
      await webpush.sendNotification(doc.subscription, body)
    } catch (err) {
      // Abgelaufene Subscriptions entfernen
      if (err.statusCode === 404 || err.statusCode === 410) {
        await db.subscriptions.removeAsync({ _id: doc._id })
      } else {
        console.warn('[push] Fehler:', err.statusCode || err.message)
      }
    }
  }))
}

/* ----------------------------------------------------------------- Helpers */

const toClient = ({ _id, ...rest }) => ({ id: _id, ...rest })

const isNum = (v) => typeof v === 'number' && Number.isFinite(v)
const numOrNull = (v) => (isNum(v) ? v : null)
const clampInt = (v, min, max, fallback) => {
  const n = Math.round(Number(v))
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const validId = (id) => typeof id === 'string' && /^[\w-]{8,64}$/.test(id)
const isoOrNull = (v) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null)

function sanitizeSpot (body) {
  return {
    name: str(body.name, 120),
    category: CATEGORIES.includes(body.category) ? body.category : 'sonstiges',
    lat: numOrNull(body.lat),
    lng: numOrNull(body.lng),
    note: str(body.note, 1000),
    favorite: Boolean(body.favorite)
  }
}

function sanitizeMeasurement (body) {
  return {
    spotId: str(body.spotId, 64),
    avgDb: isNum(body.avgDb) ? Math.round(body.avgDb * 10) / 10 : 0,
    peakDb: isNum(body.peakDb) ? Math.round(body.peakDb * 10) / 10 : 0,
    level: clampInt(body.level, 1, 5, 3),
    rating: clampInt(body.rating, 0, 5, 0),
    note: str(body.note, 1000),
    durationSec: clampInt(body.durationSec, 1, 86400, 15),
    profile: Array.isArray(body.profile) ? body.profile.filter(isNum).slice(0, 120).map(v => Math.round(v)) : [],
    lat: numOrNull(body.lat),
    lng: numOrNull(body.lng),
    // Dauermessung: alle Abschnitte einer Sitzung teilen sich die sessionId
    sessionId: validId(body.sessionId) ? body.sessionId : null,
    endedAt: isoOrNull(body.endedAt)
  }
}

function removeUpload (photoUrl) {
  if (!photoUrl || !photoUrl.startsWith('/uploads/')) return
  const file = path.join(UPLOAD_DIR, path.basename(photoUrl))
  fs.promises.unlink(file).catch(() => {})
}

const LEVEL_LABEL = { 5: 'sehr ruhig', 4: 'ruhig', 3: 'mäßig', 2: 'unruhig', 1: 'laut' }

/* --------------------------------------------------------------------- App */

const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '1mb' }))

const api = express.Router()

api.get('/health', (req, res) => res.json({ ok: true, time: new Date().toISOString() }))

/* ---- Lernorte ---- */

api.get('/spots', async (req, res) => {
  const docs = await db.spots.findAsync({}).sort({ createdAt: -1 })
  res.json(docs.map(toClient))
})

api.get('/spots/:id', async (req, res) => {
  const doc = await db.spots.findOneAsync({ _id: req.params.id })
  if (!doc) return res.status(404).json({ error: 'Lernort nicht gefunden' })
  res.json(toClient(doc))
})

// POST ist idempotent (Upsert über die vom Client erzeugte ID) –
// wichtig für die Offline-Synchronisation, falls ein Request doppelt ankommt.
api.post('/spots', async (req, res) => {
  const id = validId(req.body.id) ? req.body.id : crypto.randomUUID()
  const data = sanitizeSpot(req.body)
  if (!data.name) return res.status(400).json({ error: 'Name fehlt' })

  const existing = await db.spots.findOneAsync({ _id: id })
  const now = new Date().toISOString()
  const doc = {
    _id: id,
    ...data,
    photo: existing?.photo || null,
    createdAt: existing?.createdAt || req.body.createdAt || now,
    updatedAt: req.body.updatedAt || now
  }
  await db.spots.updateAsync({ _id: id }, doc, { upsert: true })
  res.status(existing ? 200 : 201).json(toClient(doc))
})

api.put('/spots/:id', async (req, res) => {
  const existing = await db.spots.findOneAsync({ _id: req.params.id })
  const data = sanitizeSpot({ ...existing, ...req.body })
  if (!data.name) return res.status(400).json({ error: 'Name fehlt' })
  const now = new Date().toISOString()
  const doc = {
    _id: req.params.id,
    ...data,
    photo: existing?.photo || null,
    createdAt: existing?.createdAt || req.body.createdAt || now,
    updatedAt: req.body.updatedAt || now
  }
  await db.spots.updateAsync({ _id: req.params.id }, doc, { upsert: true })
  res.json(toClient(doc))
})

api.delete('/spots/:id', async (req, res) => {
  const doc = await db.spots.findOneAsync({ _id: req.params.id })
  if (doc) removeUpload(doc.photo)
  await db.spots.removeAsync({ _id: req.params.id })
  const removedMeasurements = await db.measurements.removeAsync({ spotId: req.params.id }, { multi: true })
  res.json({ ok: true, removedMeasurements })
})

/* ---- Foto-Upload (Kamera) ---- */

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => {
      const ext = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }[file.mimetype] || '.jpg'
      cb(null, `${req.params.id}-${Date.now()}${ext}`)
    }
  }),
  limits: { fileSize: 6 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, /^image\/(jpeg|png|webp)$/.test(file.mimetype))
})

api.post('/spots/:id/photo', upload.single('photo'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Kein gültiges Bild (JPG, PNG, WebP; max. 6 MB)' })
  const doc = await db.spots.findOneAsync({ _id: req.params.id })
  if (!doc) {
    fs.promises.unlink(req.file.path).catch(() => {})
    return res.status(404).json({ error: 'Lernort nicht gefunden' })
  }
  removeUpload(doc.photo)
  const photo = `/uploads/${req.file.filename}`
  const updatedAt = new Date().toISOString()
  await db.spots.updateAsync({ _id: doc._id }, { $set: { photo, updatedAt } })
  res.json(toClient({ ...doc, photo, updatedAt }))
})

api.delete('/spots/:id/photo', async (req, res) => {
  const doc = await db.spots.findOneAsync({ _id: req.params.id })
  if (!doc) return res.status(404).json({ error: 'Lernort nicht gefunden' })
  removeUpload(doc.photo)
  await db.spots.updateAsync({ _id: doc._id }, { $set: { photo: null } })
  res.json(toClient({ ...doc, photo: null }))
})

/* ---- Messungen ---- */

api.get('/measurements', async (req, res) => {
  const query = req.query.spotId ? { spotId: String(req.query.spotId) } : {}
  const docs = await db.measurements.findAsync(query).sort({ createdAt: -1 })
  res.json(docs.map(toClient))
})

api.post('/measurements', async (req, res) => {
  const id = validId(req.body.id) ? req.body.id : crypto.randomUUID()
  const data = sanitizeMeasurement(req.body)
  const spot = await db.spots.findOneAsync({ _id: data.spotId })
  if (!spot) return res.status(400).json({ error: 'Unbekannter Lernort' })

  const existing = await db.measurements.findOneAsync({ _id: id })
  const doc = {
    _id: id,
    ...data,
    createdAt: existing?.createdAt || req.body.createdAt || new Date().toISOString()
  }
  await db.measurements.updateAsync({ _id: id }, doc, { upsert: true })
  res.status(existing ? 200 : 201).json(toClient(doc))

  // Push an alle anderen Geräte (nicht an den Absender)
  if (!existing) {
    const clientId = req.get('X-Client-Id') || ''
    const subs = await db.subscriptions.findAsync({ clientId: { $ne: clientId } })
    sendPush(subs, {
      title: `Neue Messung: ${spot.name}`,
      body: `${Math.round(doc.avgDb)} dB – ${LEVEL_LABEL[doc.level]}`,
      url: `/#/ort/${spot._id}`,
      tag: `measurement-${id}`,
      level: doc.level
    })
  }
})

api.put('/measurements/:id', async (req, res) => {
  const existing = await db.measurements.findOneAsync({ _id: req.params.id })
  const data = sanitizeMeasurement({ ...existing, ...req.body })
  const spot = await db.spots.findOneAsync({ _id: data.spotId })
  if (!spot) return res.status(400).json({ error: 'Unbekannter Lernort' })
  const doc = {
    _id: req.params.id,
    ...data,
    createdAt: existing?.createdAt || req.body.createdAt || new Date().toISOString()
  }
  await db.measurements.updateAsync({ _id: req.params.id }, doc, { upsert: true })
  res.json(toClient(doc))
})

api.delete('/measurements/:id', async (req, res) => {
  const n = await db.measurements.removeAsync({ _id: req.params.id })
  res.json({ ok: true, removed: n })
})

/* ---- Push-Subscriptions ---- */

api.get('/push/public-key', (req, res) => res.json({ publicKey: vapid.publicKey }))

api.post('/push/subscribe', async (req, res) => {
  const sub = req.body.subscription
  if (!sub || typeof sub.endpoint !== 'string') return res.status(400).json({ error: 'Ungültige Subscription' })
  await db.subscriptions.updateAsync(
    { endpoint: sub.endpoint },
    { endpoint: sub.endpoint, subscription: sub, clientId: str(req.body.clientId, 64), createdAt: new Date().toISOString() },
    { upsert: true }
  )
  res.status(201).json({ ok: true })
})

api.post('/push/unsubscribe', async (req, res) => {
  await db.subscriptions.removeAsync({ endpoint: String(req.body.endpoint || '') })
  res.json({ ok: true })
})

api.post('/push/test', async (req, res) => {
  const doc = await db.subscriptions.findOneAsync({ endpoint: String(req.body.endpoint || '') })
  if (!doc) return res.status(404).json({ error: 'Gerät ist nicht für Push angemeldet' })
  const count = await db.spots.countAsync({})
  await sendPush([doc], {
    title: 'QuietSpot',
    body: `Push funktioniert! Du hast ${count} Lernort${count === 1 ? '' : 'e'} gespeichert.`,
    url: '/#/',
    tag: 'push-test'
  })
  res.json({ ok: true })
})

app.use('/api', api)
app.use('/api', (req, res) => res.status(404).json({ error: 'Unbekannter Endpunkt' }))

/* ---- Hochgeladene Fotos ---- */
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d', immutable: true }))

/* ---- Gebaute PWA ausliefern (npm run build) ---- */
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR, {
    setHeaders (res, file) {
      // Service Worker und index.html nie cachen, damit Updates sofort erkannt werden
      if (/(sw\.js|index\.html|manifest\.json)$/.test(file)) res.setHeader('Cache-Control', 'no-cache')
    }
  }))
  app.use((req, res, next) => {
    if (req.method !== 'GET' || !req.accepts('html')) return next()
    res.setHeader('Cache-Control', 'no-cache')
    res.sendFile(path.join(DIST_DIR, 'index.html'))
  })
}

// Fehlerbehandlung (z. B. zu große Uploads)
app.use((err, req, res, next) => {
  console.error('[server]', err.message)
  res.status(err.status || (err.code === 'LIMIT_FILE_SIZE' ? 413 : 500)).json({ error: err.message })
})

app.listen(PORT, () => {
  console.log(`QuietSpot Server läuft auf http://localhost:${PORT}`)
  console.log(`  Daten: ${DATA_DIR}`)
  console.log(fs.existsSync(DIST_DIR) ? `  PWA:   ${DIST_DIR}` : '  PWA:   (noch nicht gebaut – "npm run build")')
})
