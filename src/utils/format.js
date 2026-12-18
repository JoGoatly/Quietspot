const dateTimeFmt = new Intl.DateTimeFormat('de-AT', { dateStyle: 'medium', timeStyle: 'short' })
const dateFmt = new Intl.DateTimeFormat('de-AT', { weekday: 'short', day: '2-digit', month: '2-digit' })
const timeFmt = new Intl.DateTimeFormat('de-AT', { hour: '2-digit', minute: '2-digit' })
const relFmt = new Intl.RelativeTimeFormat('de', { numeric: 'auto' })

export const formatDateTime = (iso) => (iso ? dateTimeFmt.format(new Date(iso)) : '–')
export const formatDate = (iso) => (iso ? dateFmt.format(new Date(iso)) : '–')
export const formatTime = (iso) => (iso ? timeFmt.format(new Date(iso)) : '–')
export const formatDb = (db) => (db == null ? '–' : Math.round(db).toString())

export function formatRelative (iso) {
  if (!iso) return 'nie'
  const diff = (new Date(iso).getTime() - Date.now()) / 1000
  const abs = Math.abs(diff)
  if (abs < 60) return 'gerade eben'
  if (abs < 3600) return relFmt.format(Math.round(diff / 60), 'minute')
  if (abs < 86400) return relFmt.format(Math.round(diff / 3600), 'hour')
  if (abs < 86400 * 30) return relFmt.format(Math.round(diff / 86400), 'day')
  return formatDate(iso)
}

/** 3725 -> "1 h 02 min", 900 -> "15 min", 40 -> "40 s" (spoken: "1 Stunde 2 Minuten") */
export function formatDuration (sec, spoken = false) {
  const s = Math.max(0, Math.round(sec || 0))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (spoken) {
    const parts = []
    if (h) parts.push(`${h} ${h === 1 ? 'Stunde' : 'Stunden'}`)
    if (m || !h) parts.push(`${m} ${m === 1 ? 'Minute' : 'Minuten'}`)
    return parts.join(' ')
  }
  if (h) return `${h} h ${String(m).padStart(2, '0')} min`
  if (m) return `${m} min`
  return `${s} s`
}

/** Stoppuhr: 3725 -> "1:02:05", 65 -> "1:05" */
export function formatClock (sec) {
  const s = Math.max(0, Math.floor(sec || 0))
  const h = Math.floor(s / 3600)
  const mm = String(Math.floor((s % 3600) / 60))
  const ss = String(s % 60).padStart(2, '0')
  return h ? `${h}:${mm.padStart(2, '0')}:${ss}` : `${mm}:${ss}`
}

export const formatCoords =(lat, lng) =>
  lat == null || lng == null ? '–' : `${lat.toFixed(5)}, ${lng.toFixed(5)}`

export const uuid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`)
