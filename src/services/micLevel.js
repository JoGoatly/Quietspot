// Sensor 1: Mikrofon (getUserMedia + Web Audio API)
//
// Liefert alle 100 ms den Pegel in dBFS. Es wird KEIN Ton aufgezeichnet – nur der
// Pegel wird berechnet. Die Berechnung läuft in einem AudioWorklet (eigener
// Audio-Thread): Das wird im Hintergrund nicht gedrosselt wie setInterval, daher
// funktioniert auch die Dauermessung über Stunden. Ältere Browser: AnalyserNode.

const WINDOW_SEC = 0.1

// RMS über jedes 100-ms-Fenster, ohne Lücken (alle Audio-Samples werden genutzt)
const WORKLET_SOURCE = `
class QsLevelProcessor extends AudioWorkletProcessor {
  constructor () {
    super()
    this.sum = 0
    this.n = 0
    this.target = Math.round(sampleRate * ${WINDOW_SEC})
  }
  process (inputs) {
    const ch = inputs[0] && inputs[0][0]
    if (ch) {
      for (let i = 0; i < ch.length; i++) this.sum += ch[i] * ch[i]
      this.n += ch.length
      if (this.n >= this.target) {
        this.port.postMessage(this.sum / this.n)
        this.sum = 0
        this.n = 0
      }
    }
    return true
  }
}
registerProcessor('qs-level', QsLevelProcessor)
`

// Handy-Mikrofone liefern dBFS (0 = Vollausschlag). Mit diesem Offset
// landet ein ruhiger Raum bei ca. 30–35 dB, ein Gespräch bei ca. 60 dB.
const BASE_OFFSET = 100

/** dBFS -> ungefähre dB(A)-Anzeige inkl. Kalibrierung aus den Einstellungen */
export const toDb = (dbfs, calibration = 0) => Math.min(130, Math.max(0, dbfs + BASE_OFFSET + calibration))

export const micSupported = () =>
  Boolean(navigator.mediaDevices?.getUserMedia) && Boolean(window.AudioContext || window.webkitAudioContext)

export class MicError extends Error {}

const toDbfs = (meanSquare) => 10 * Math.log10(Math.max(meanSquare, 1e-16))

/**
 * Öffnet das Mikrofon und ruft onLevel(dbfs) ca. 10× pro Sekunde auf.
 * @returns {Promise<{ stop: () => void }>}
 */
export async function openMicLevel (onLevel) {
  if (!micSupported()) throw new MicError('Dein Browser unterstützt keinen Mikrofon-Zugriff.')

  let stream
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      video: false
    })
  } catch (err) {
    throw new MicError(err.name === 'NotAllowedError'
      ? 'Mikrofon-Zugriff wurde verweigert. Bitte in den Browser-Einstellungen erlauben.'
      : 'Kein Mikrofon gefunden.')
  }

  const AudioCtx = window.AudioContext || window.webkitAudioContext
  const ctx = new AudioCtx()
  if (ctx.state === 'suspended') await ctx.resume().catch(() => {})
  const source = ctx.createMediaStreamSource(stream)

  let timer = null
  let blobUrl = null

  try {
    if (!ctx.audioWorklet) throw new Error('kein AudioWorklet')
    blobUrl = URL.createObjectURL(new Blob([WORKLET_SOURCE], { type: 'application/javascript' }))
    await ctx.audioWorklet.addModule(blobUrl)
    const node = new AudioWorkletNode(ctx, 'qs-level', { numberOfInputs: 1, numberOfOutputs: 1 })
    node.port.onmessage = (e) => onLevel(toDbfs(e.data))
    // Stumm an den Ausgang hängen, damit der Graph sicher verarbeitet wird
    const mute = ctx.createGain()
    mute.gain.value = 0
    source.connect(node).connect(mute).connect(ctx.destination)
  } catch {
    // Fallback: Momentaufnahme per AnalyserNode
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 2048
    source.connect(analyser)
    const buffer = new Float32Array(analyser.fftSize)
    timer = setInterval(() => {
      analyser.getFloatTimeDomainData(buffer)
      let sum = 0
      for (let i = 0; i < buffer.length; i++) sum += buffer[i] * buffer[i]
      onLevel(toDbfs(sum / buffer.length))
    }, WINDOW_SEC * 1000)
  }

  // Manche Browser pausieren den AudioContext im Hintergrund -> beim Zurückkehren fortsetzen
  const resume = () => { if (!document.hidden && ctx.state === 'suspended') ctx.resume().catch(() => {}) }
  document.addEventListener('visibilitychange', resume)

  return {
    stop () {
      document.removeEventListener('visibilitychange', resume)
      clearInterval(timer)
      stream.getTracks().forEach(t => t.stop())
      ctx.close().catch(() => {})
      if (blobUrl) URL.revokeObjectURL(blobUrl)
    }
  }
}
