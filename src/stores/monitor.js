// Dauermessung – misst nebenbei, z. B. 2 Stunden in der Bibliothek.
//
//  • Die Messung wird in Abschnitte geteilt, die an der Uhr ausgerichtet sind
//    (10:00, 10:15, 10:30 …). Jeder fertige Abschnitt wird sofort als eigene
//    Messung gespeichert – mit seiner echten Uhrzeit. Dadurch landet jede
//    Viertelstunde in der richtigen Tageszeit-Statistik („ruhigste Tageszeit“).
//  • Alle Abschnitte einer Sitzung teilen sich eine sessionId und werden in der
//    Detailansicht als eine Dauermessung zusammengefasst.
//  • Der laufende Abschnitt wird regelmäßig in den Local Storage geschrieben.
//    Wird die App unerwartet beendet (Akku leer, Tab geschlossen), wird er beim
//    nächsten Start nachgetragen.
//  • Der Store lebt unabhängig von der Seite: Man kann während der Messung in
//    der App herumklicken, die Messung läuft weiter.
import { defineStore } from 'pinia'
import { Notify } from 'quasar'
import { openMicLevel, toDb, MicError } from '@/services/micLevel.js'
import { dbToLevel, LEVELS } from '@/utils/levels.js'
import { uuid, formatTime, formatDuration } from '@/utils/format.js'
import { vibrate, vibrateForLevel, speak } from '@/services/feedback.js'
import { showLocalNotification } from '@/services/notifications.js'
import { useSpotsStore } from './spots.js'
import { useSettingsStore } from './settings.js'

const CHECKPOINT_KEY = 'qs-monitor-checkpoint'
const LIMIT_KEY = 'qs-monitor-limit'
const PROFILE_STEP_SEC = 30 // Verlauf im Abschnitt: ein Wert pro 30 s
const MAX_GAP_SEC = 2       // Pausen (z. B. pausierter Audio-Kontext) zählen nicht als Messzeit

export const AUTO_STOP_OPTIONS = [
  { value: 30, label: '30 min' },
  { value: 60, label: '1 h' },
  { value: 120, label: '2 h' },
  { value: 240, label: '4 h' },
  { value: 0, label: 'ohne Limit' }
]

// Abschnittslänge: 15 min (für E2E-Tests per Local Storage verkürzbar)
function blockSec () {
  const debug = Number(localStorage.getItem('qs-debug-block-sec'))
  return debug > 0 ? debug : 15 * 60
}
export const blockMinutes = () => Math.round(blockSec() / 60)
// kürzere Reste (z. B. 20 s vor dem Beenden) werden nicht gespeichert
const minBlockSec = () => Math.min(60, blockSec() / 3)

// nächste Viertelstunde – Zeitzonen sind immer Vielfache von 15 min
const nextBoundary = (ms) => (Math.floor(ms / (blockSec() * 1000)) + 1) * blockSec() * 1000

const toEnergy = (db) => Math.pow(10, db / 10)
const fromEnergy = (sum, n) => (n ? 10 * Math.log10(sum / n) : null)

const newBlock = (startMs) => ({
  id: uuid(),
  start: startMs,
  last: startMs,
  end: nextBoundary(startMs),
  eSum: 0,
  n: 0,
  peak: 0,
  measured: 0,
  buckets: {}
})

// Nicht-reaktiver Laufzeitzustand (wird 10× pro Sekunde geändert)
let mic = null
let block = null
let session = null
let minuteAcc = null
let lastSampleAt = null
let ticker = null
let wakeLock = null
let lastCheckpoint = 0
let saveChain = Promise.resolve()

function warnOnUnload (event) {
  event.preventDefault()
  event.returnValue = ''
}

export const useMonitorStore = defineStore('monitor', {
  state: () => ({
    running: false,
    starting: false,
    stopping: false,
    spotId: null,
    sessionId: null,
    startedAt: null,
    autoStopMin: Number(localStorage.getItem(LIMIT_KEY) ?? 120),
    current: null,
    elapsedSec: 0,
    measuredSec: 0,
    avgDb: null,
    peakDb: null,
    blocksSaved: 0,
    nextSaveAt: null,
    minutes: [],     // Ø pro Minute für den Verlauf
    position: null,
    error: null,
    summary: null    // Ergebnis nach dem Beenden
  }),

  getters: {
    // Verlauf auf höchstens 60 Punkte zusammenfassen
    timeline (s) {
      const list = s.minutes
      if (list.length <= 60) return list
      const size = Math.ceil(list.length / 60)
      const out = []
      for (let i = 0; i < list.length; i += size) {
        const chunk = list.slice(i, i + size)
        out.push(Math.round(fromEnergy(chunk.reduce((a, db) => a + toEnergy(db), 0), chunk.length)))
      }
      return out
    },
    limitProgress (s) {
      return s.autoStopMin ? Math.min(1, s.elapsedSec / (s.autoStopMin * 60)) : null
    }
  },

  actions: {
    setLimit (min) {
      this.autoStopMin = min
      localStorage.setItem(LIMIT_KEY, String(min))
    },

    setPosition (pos) {
      this.position = pos ? { lat: pos.lat, lng: pos.lng } : null
    },

    async start ({ spotId }) {
      if (this.running || this.starting) return false
      this.error = null
      this.summary = null
      this.starting = true
      const settings = useSettingsStore()

      try {
        mic = await openMicLevel(dbfs => this.onSample(toDb(dbfs, settings.calibration)))
      } catch (err) {
        this.error = err instanceof MicError ? err.message : 'Mikrofon konnte nicht gestartet werden.'
        return false
      } finally {
        this.starting = false
      }

      const now = Date.now()
      Object.assign(this, {
        running: true,
        spotId,
        sessionId: uuid(),
        startedAt: now,
        current: null,
        elapsedSec: 0,
        measuredSec: 0,
        avgDb: null,
        peakDb: null,
        blocksSaved: 0,
        minutes: [],
        position: null
      })
      block = newBlock(now)
      session = { eSum: 0, n: 0, peak: 0 }
      minuteAcc = { idx: 0, eSum: 0, n: 0 }
      lastSampleAt = null
      this.nextSaveAt = block.end

      ticker = setInterval(() => this.tick(), 1000)
      window.addEventListener('beforeunload', warnOnUnload)
      window.addEventListener('pagehide', this.checkpoint)
      document.addEventListener('visibilitychange', this.onVisibility)
      this.keepAwake(true)
      vibrate('start')
      return true
    },

    /** Ein Pegelwert (alle 100 ms) */
    onSample (db) {
      if (!this.running) return
      const now = Date.now()
      if (now >= block.end) this.rollBlock(now)

      const dt = lastSampleAt == null ? 0.1 : Math.min((now - lastSampleAt) / 1000, MAX_GAP_SEC)
      lastSampleAt = now
      const e = toEnergy(db)

      block.eSum += e
      block.n++
      block.peak = Math.max(block.peak, db)
      block.measured += dt
      block.last = now
      const bucket = (block.buckets[Math.floor((now - block.start) / (PROFILE_STEP_SEC * 1000))] ||= [0, 0])
      bucket[0] += e
      bucket[1]++

      session.eSum += e
      session.n++
      session.peak = Math.max(session.peak, db)

      const idx = Math.floor((now - this.startedAt) / 60000)
      if (idx !== minuteAcc.idx) {
        if (minuteAcc.n) this.minutes.push(Math.round(fromEnergy(minuteAcc.eSum, minuteAcc.n)))
        minuteAcc = { idx, eSum: 0, n: 0 }
      }
      minuteAcc.eSum += e
      minuteAcc.n++

      this.current = db
      this.measuredSec += dt
    },

    /** Jede Sekunde: Anzeige, Abschnittswechsel, Sicherung, Zeitlimit */
    tick () {
      if (!this.running || this.stopping) return
      const now = Date.now()
      this.elapsedSec = (now - this.startedAt) / 1000
      this.avgDb = fromEnergy(session.eSum, session.n)
      this.peakDb = session.n ? session.peak : null

      if (!useSpotsStore().byId(this.spotId)) return this.stop('deleted')
      if (now >= block.end) this.rollBlock(now) // auch wenn gerade keine Werte kommen
      if (now - lastCheckpoint > 15000) this.checkpoint()
      if (this.autoStopMin && this.elapsedSec >= this.autoStopMin * 60) this.stop('limit')
    },

    context () {
      return { spotId: this.spotId, sessionId: this.sessionId, position: this.position }
    },

    rollBlock (now) {
      const finished = block
      block = newBlock(now)
      this.nextSaveAt = block.end
      this.queueSave(finished, this.context())
      this.checkpoint()
    },

    queueSave (b, ctx) {
      saveChain = saveChain
        .then(() => this.saveBlock(b, ctx))
        .then(saved => { if (saved && ctx.sessionId === this.sessionId) this.blocksSaved++ })
        .catch(err => console.warn('[monitor] Abschnitt nicht gespeichert:', err))
      return saveChain
    },

    /** Abschnitt als normale Messung speichern (offline-fähig über den Spots-Store) */
    async saveBlock (b, ctx) {
      const spots = useSpotsStore()
      if (!b || !b.n || b.measured < minBlockSec() || !spots.byId(ctx.spotId)) return null
      const avgDb = fromEnergy(b.eSum, b.n)
      const profile = Object.keys(b.buckets)
        .map(Number)
        .sort((x, y) => x - y)
        .map(k => Math.round(fromEnergy(b.buckets[k][0], b.buckets[k][1])))

      return spots.addMeasurement({
        id: b.id,
        spotId: ctx.spotId,
        avgDb,
        peakDb: b.peak,
        level: dbToLevel(avgDb),
        profile,
        durationSec: Math.max(1, Math.round(b.measured)),
        rating: 0,
        note: '',
        lat: ctx.position?.lat ?? null,
        lng: ctx.position?.lng ?? null,
        createdAt: new Date(b.start).toISOString(),
        endedAt: new Date(b.last).toISOString(),
        sessionId: ctx.sessionId
      })
    },

    /** Laufenden Abschnitt sichern, falls die App unerwartet beendet wird */
    checkpoint () {
      if (!this.running || !block) return
      lastCheckpoint = Date.now()
      try {
        localStorage.setItem(CHECKPOINT_KEY, JSON.stringify({ ctx: this.context(), block }))
      } catch { /* Speicher voll */ }
    },

    onVisibility () {
      if (!this.running) return
      if (document.hidden) this.checkpoint()
      else this.keepAwake(true) // Wake Lock geht beim Verlassen der App verloren
    },

    async keepAwake (on) {
      try {
        if (on && 'wakeLock' in navigator && !document.hidden) wakeLock = await navigator.wakeLock.request('screen')
        else if (!on) { await wakeLock?.release(); wakeLock = null }
      } catch { /* nicht unterstützt */ }
    },

    /** Messung beenden; der angefangene Abschnitt wird noch gespeichert */
    async stop (reason = 'user') {
      if (!this.running || this.stopping) return
      this.stopping = true
      const ctx = this.context()
      const last = block

      mic?.stop()
      mic = null
      clearInterval(ticker)
      ticker = null
      window.removeEventListener('beforeunload', warnOnUnload)
      window.removeEventListener('pagehide', this.checkpoint)
      document.removeEventListener('visibilitychange', this.onVisibility)
      this.keepAwake(false)

      this.elapsedSec = (Date.now() - this.startedAt) / 1000
      this.avgDb = fromEnergy(session.eSum, session.n)
      this.peakDb = session.n ? session.peak : null
      this.running = false
      this.current = null
      if (minuteAcc?.n) this.minutes.push(Math.round(fromEnergy(minuteAcc.eSum, minuteAcc.n)))

      await this.queueSave(last, ctx)
      localStorage.removeItem(CHECKPOINT_KEY)
      block = null

      const endedAt = Date.now()
      this.summary = {
        spotId: ctx.spotId,
        sessionId: ctx.sessionId,
        startedAt: this.startedAt,
        endedAt,
        durationSec: Math.round((endedAt - this.startedAt) / 1000),
        measuredSec: Math.round(this.measuredSec),
        avgDb: this.avgDb,
        peakDb: this.peakDb,
        level: dbToLevel(this.avgDb),
        blocks: this.blocksSaved,
        reason
      }
      this.stopping = false
      this.announce()
    },

    announce () {
      const s = this.summary
      const settings = useSettingsStore()
      const spot = useSpotsStore().byId(s.spotId)
      if (!s.blocks) return
      vibrateForLevel(s.level)
      speak(`Dauermessung beendet. ${formatDuration(s.durationSec, true)}, durchschnittlich ${Math.round(s.avgDb)} Dezibel. ${LEVELS[s.level].label}.`)

      if (document.hidden && settings.backgroundNotify) {
        showLocalNotification('Dauermessung beendet', {
          body: `${spot?.name || 'Lernort'}: ${formatDuration(s.durationSec)}, Ø ${Math.round(s.avgDb)} dB – ${LEVELS[s.level].label}`,
          tag: 'long-measurement',
          url: '/#/messen'
        })
      }
    },

    measurementsOfSummary () {
      const id = this.summary?.sessionId
      return id ? useSpotsStore().measurements.filter(m => m.sessionId === id) : []
    },

    /** Bewertung und Notiz für alle Abschnitte der Sitzung übernehmen */
    async finish ({ rating = 0, note = '' } = {}) {
      const spots = useSpotsStore()
      if (rating || note) {
        for (const m of this.measurementsOfSummary()) await spots.updateMeasurement(m.id, { rating, note })
      }
      this.summary = null
    },

    async discard () {
      const spots = useSpotsStore()
      for (const m of this.measurementsOfSummary()) await spots.deleteMeasurement(m.id)
      this.summary = null
    },

    /** Beim App-Start: abgebrochene Dauermessung nachtragen */
    async recover () {
      if (this.running) return
      let cp = null
      try { cp = JSON.parse(localStorage.getItem(CHECKPOINT_KEY)) } catch { /* kaputt */ }
      localStorage.removeItem(CHECKPOINT_KEY)
      if (!cp?.block || !cp.ctx) return
      const saved = await this.saveBlock(cp.block, cp.ctx)
      if (saved) {
        Notify.create({
          message: `Dauermessung wurde unterbrochen – Werte bis ${formatTime(new Date(cp.block.last).toISOString())} gespeichert.`,
          icon: 'history',
          color: 'primary'
        })
      }
    }
  }
})
