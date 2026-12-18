// Kurzmessung (Standard 15 s) mit dem Mikrofon.
// Es wird KEIN Ton aufgezeichnet – nur der Pegel wird ausgewertet (siehe services/micLevel.js).
import { ref, onBeforeUnmount } from 'vue'
import { energyMean } from '@/utils/stats.js'
import { openMicLevel, toDb, micSupported, MicError } from '@/services/micLevel.js'

export function useSoundMeter () {
  const current = ref(null)  // aktueller Pegel in dB
  const elapsed = ref(0)     // vergangene Sekunden
  const running = ref(false)
  const error = ref(null)

  let mic = null
  let cancelFn = null

  function cleanup () {
    mic?.stop()
    mic = null
    running.value = false
  }

  /**
   * Startet eine Messung.
   * @returns {Promise<{avgDb:number, peakDb:number, profile:number[], durationSec:number} | null>}
   */
  async function measure ({ durationSec = 15, calibration = 0 } = {}) {
    error.value = null
    const samples = []
    let startedAt = null
    let done = null
    const finished = new Promise(resolve => { done = resolve })

    const onLevel = (dbfs) => {
      if (startedAt == null) startedAt = performance.now()
      const db = toDb(dbfs, calibration)
      const t = (performance.now() - startedAt) / 1000
      samples.push({ t, db })
      current.value = db
      elapsed.value = Math.min(t, durationSec)

      if (t >= durationSec) {
        cleanup()
        cancelFn = null
        // Verlauf: ein Wert pro Sekunde
        const profile = []
        for (let s = 0; s < Math.ceil(durationSec); s++) {
          const sec = samples.filter(x => x.t >= s && x.t < s + 1).map(x => x.db)
          if (sec.length) profile.push(Math.round(energyMean(sec)))
        }
        done({
          avgDb: energyMean(samples.map(x => x.db)),
          peakDb: Math.max(...samples.map(x => x.db)),
          profile,
          durationSec
        })
      }
    }

    try {
      mic = await openMicLevel(onLevel)
    } catch (err) {
      error.value = err instanceof MicError ? err.message : 'Mikrofon konnte nicht gestartet werden.'
      return null
    }

    running.value = true
    elapsed.value = 0
    current.value = null
    cancelFn = () => { cleanup(); done(null) }
    return finished
  }

  function cancel () {
    if (cancelFn) cancelFn()
    cancelFn = null
  }

  onBeforeUnmount(cancel)

  return { current, elapsed, running, error, supported: micSupported, measure, cancel }
}
