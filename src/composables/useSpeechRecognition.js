// Sensor 4: Spracherkennung – Notizen diktieren (funktioniert nur online)
import { ref, onBeforeUnmount } from 'vue'

const Recognition = typeof window !== 'undefined'
  ? (window.SpeechRecognition || window.webkitSpeechRecognition)
  : null

export function useSpeechRecognition () {
  const listening = ref(false)
  const error = ref(null)
  const supported = Boolean(Recognition)
  let rec = null

  function start (onText) {
    if (!supported || listening.value) return
    error.value = null
    rec = new Recognition()
    rec.lang = 'de-AT'
    rec.interimResults = false
    rec.maxAlternatives = 1
    rec.continuous = false

    rec.onresult = (event) => {
      const text = Array.from(event.results).map(r => r[0].transcript).join(' ').trim()
      if (text) onText(text)
    }
    rec.onerror = (event) => {
      error.value = event.error === 'not-allowed'
        ? 'Mikrofon-Zugriff verweigert'
        : event.error === 'network' ? 'Spracherkennung braucht eine Internetverbindung' : 'Nichts verstanden'
    }
    rec.onend = () => { listening.value = false }

    listening.value = true
    rec.start()
  }

  function stop () {
    rec?.stop()
    listening.value = false
  }

  onBeforeUnmount(() => rec?.abort())

  return { supported, listening, error, start, stop }
}
