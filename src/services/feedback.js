// Outputs: Vibration (unterschiedliche Muster je Ereignis) und Sprachausgabe (Text-to-Speech)
import { useSettingsStore } from '@/stores/settings.js'

export const VIBRATION = {
  start: [40],
  quiet: [80, 60, 80],          // ruhiger Ort: zwei sanfte Impulse
  moderate: [150],              // mäßig: ein mittlerer Impuls
  loud: [300, 100, 300, 100, 300], // laut: deutliches Warnmuster
  saved: [30],
  deleted: [60, 40, 60],
  synced: [20, 40, 20, 40, 20],
  error: [120, 60, 120]
}

export const canVibrate = () => typeof navigator !== 'undefined' && 'vibrate' in navigator
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window

export function vibrate (name) {
  const settings = useSettingsStore()
  if (!settings.vibration || !canVibrate()) return
  try { navigator.vibrate(VIBRATION[name] || name) } catch { /* nicht unterstützt */ }
}

export function vibrateForLevel (level) {
  vibrate(level >= 4 ? 'quiet' : level === 3 ? 'moderate' : 'loud')
}

export function speak (text, { force = false } = {}) {
  const settings = useSettingsStore()
  if ((!settings.speech && !force) || !canSpeak()) return
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'de-DE'
  utterance.rate = 0.95
  const voice = window.speechSynthesis.getVoices().find(v => v.lang && v.lang.startsWith('de'))
  if (voice) utterance.voice = voice
  window.speechSynthesis.speak(utterance)
}
