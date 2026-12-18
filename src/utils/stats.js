// Berechnete Werte: Ø Lautstärke pro Ort, ruhigste Tageszeit, Rangliste
import { dbToLevel } from './levels.js'

export const TIME_SLOTS = [
  { key: 'morgen', label: 'Morgen', range: '6–10 Uhr', from: 6, to: 10 },
  { key: 'vormittag', label: 'Vormittag', range: '10–12 Uhr', from: 10, to: 12 },
  { key: 'mittag', label: 'Mittag', range: '12–14 Uhr', from: 12, to: 14 },
  { key: 'nachmittag', label: 'Nachmittag', range: '14–18 Uhr', from: 14, to: 18 },
  { key: 'abend', label: 'Abend', range: '18–22 Uhr', from: 18, to: 22 },
  { key: 'nacht', label: 'Nacht', range: '22–6 Uhr', from: 22, to: 30 }
]

export function slotOf (date) {
  const h = new Date(date).getHours()
  const hh = h < 6 ? h + 24 : h
  return TIME_SLOTS.find(s => hh >= s.from && hh < s.to) || TIME_SLOTS[5]
}

// Energetischer Mittelwert (Leq) – so mittelt man Dezibel korrekt
export function energyMean (values) {
  const list = values.filter(v => Number.isFinite(v))
  if (!list.length) return null
  const mean = list.reduce((sum, v) => sum + Math.pow(10, v / 10), 0) / list.length
  return 10 * Math.log10(mean)
}

const avg = (values) => {
  const list = values.filter(v => Number.isFinite(v) && v > 0)
  return list.length ? list.reduce((a, b) => a + b, 0) / list.length : null
}

export function slotStats (measurements) {
  return TIME_SLOTS.map(slot => {
    const inSlot = measurements.filter(m => slotOf(m.createdAt).key === slot.key)
    const db = energyMean(inSlot.map(m => m.avgDb))
    return { ...slot, count: inSlot.length, avgDb: db, level: dbToLevel(db) }
  })
}

export function spotStats (measurements) {
  if (!measurements.length) {
    return { count: 0, avgDb: null, level: null, peakDb: null, rating: null, quietestSlot: null, lastAt: null }
  }
  const avgDb = energyMean(measurements.map(m => m.avgDb))
  const slots = slotStats(measurements).filter(s => s.count > 0)
  const quietestSlot = slots.length ? slots.reduce((a, b) => (b.avgDb < a.avgDb ? b : a)) : null
  return {
    count: measurements.length,
    avgDb,
    level: dbToLevel(avgDb),
    peakDb: Math.max(...measurements.map(m => m.peakDb || 0)),
    rating: avg(measurements.map(m => m.rating)),
    quietestSlot,
    lastAt: measurements.reduce((a, m) => (m.createdAt > a ? m.createdAt : a), '')
  }
}
