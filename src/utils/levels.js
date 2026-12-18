// Umrechnung Lärmpegel -> Ruhe-Stufe (1 = laut … 5 = sehr ruhig)

export const LEVELS = {
  5: { label: 'sehr ruhig', short: 'sehr ruhig', icon: 'spa', hint: 'Ideal zum Lernen' },
  4: { label: 'ruhig', short: 'ruhig', icon: 'self_improvement', hint: 'Gut zum Konzentrieren' },
  3: { label: 'mäßig', short: 'mäßig', icon: 'record_voice_over', hint: 'Mit Kopfhörern okay' },
  2: { label: 'unruhig', short: 'unruhig', icon: 'groups', hint: 'Eher ablenkend' },
  1: { label: 'laut', short: 'laut', icon: 'volume_up', hint: 'Zum Lernen ungeeignet' }
}

// Grenzwerte in dB (ungefähr, Handy-Mikrofone sind nicht kalibriert)
export const THRESHOLDS = [35, 45, 55, 65]

export function dbToLevel (db) {
  if (db == null || Number.isNaN(db)) return null
  if (db < THRESHOLDS[0]) return 5
  if (db < THRESHOLDS[1]) return 4
  if (db < THRESHOLDS[2]) return 3
  if (db < THRESHOLDS[3]) return 2
  return 1
}

export const levelColor = (level) => (level ? `var(--qs-level-${level})` : 'var(--qs-border)')
export const levelLabel = (level) => (level ? LEVELS[level].label : 'noch nicht gemessen')
