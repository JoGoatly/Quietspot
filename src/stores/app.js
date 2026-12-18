// App-Status: Online/Offline, Service Worker, Update, Installation
import { defineStore } from 'pinia'
import { api } from '@/services/api.js'

export const useAppStore = defineStore('app', {
  state: () => ({
    browserOnline: navigator.onLine,
    serverReachable: true,
    swRegistration: null,
    swActive: false,
    updateAvailable: false,
    installPrompt: null,
    installed: window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
    version: import.meta.env.APP_VERSION,
    buildTime: import.meta.env.BUILD_TIME
  }),

  getters: {
    online: (s) => s.browserOnline && s.serverReachable,
    offlineReason: (s) => (!s.browserOnline
      ? 'Keine Internetverbindung'
      : !s.serverReachable ? 'Server nicht erreichbar' : '')
  },

  actions: {
    setBrowserOnline (value) {
      this.browserOnline = value
      if (value) this.checkServer()
    },

    async checkServer () {
      if (!this.browserOnline) return false
      try {
        await api.health()
        this.serverReachable = true
      } catch {
        this.serverReachable = false
      }
      return this.serverReachable
    },

    markServerUnreachable () {
      this.serverReachable = false
    },

    setRegistration (reg) {
      this.swRegistration = reg
      this.swActive = Boolean(reg && reg.active)
    },

    setUpdateAvailable (reg) {
      this.swRegistration = reg
      this.updateAvailable = true
    },

    async checkForUpdate () {
      const reg = this.swRegistration || (await navigator.serviceWorker?.getRegistration())
      if (!reg) return false
      await reg.update()
      return Boolean(reg.waiting) || this.updateAvailable
    },

    applyUpdate () {
      const waiting = this.swRegistration?.waiting
      if (waiting) {
        waiting.postMessage({ type: 'SKIP_WAITING' })
        // Neu laden passiert über das "controllerchange"-Event (siehe boot/app-init.js)
      } else {
        window.location.reload()
      }
    },

    async install () {
      if (!this.installPrompt) return false
      this.installPrompt.prompt()
      const { outcome } = await this.installPrompt.userChoice
      this.installPrompt = null
      if (outcome === 'accepted') this.installed = true
      return outcome === 'accepted'
    }
  }
})
