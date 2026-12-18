// Einstellungen – persistent im Local Storage
import { defineStore } from 'pinia'
import { Dark } from 'quasar'

const KEY = 'qs-settings'

const DEFAULTS = {
  darkMode: 'auto',      // 'auto' | 'light' | 'dark'
  durationSec: 15,       // Messdauer laut Konzept: 15 Sekunden
  calibration: 0,        // Korrektur in dB (Handy-Mikrofone sind unterschiedlich empfindlich)
  autoLocation: true,    // GPS-Position bei jeder Messung speichern
  vibration: true,
  speech: true,          // Ergebnis vorlesen (Text-to-Speech)
  backgroundNotify: true // Hinweis, wenn Messung/Sync im Hintergrund fertig wird
}

function load () {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }
  } catch {
    return { ...DEFAULTS }
  }
}

export const useSettingsStore = defineStore('settings', {
  state: () => load(),

  actions: {
    set (key, value) {
      this[key] = value
      this.persist()
      if (key === 'darkMode') this.applyDark()
    },

    persist () {
      const data = Object.fromEntries(Object.keys(DEFAULTS).map(k => [k, this[k]]))
      localStorage.setItem(KEY, JSON.stringify(data))
    },

    applyDark () {
      Dark.set(this.darkMode === 'auto' ? 'auto' : this.darkMode === 'dark')
      // Theme-Farbe der Browser-Leiste mitziehen
      const meta = document.querySelector('meta[name="theme-color"]')
      if (meta) meta.setAttribute('content', Dark.isActive ? '#14213D' : '#4F7A58')
    }
  }
})
