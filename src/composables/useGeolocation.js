// Sensor 2: GPS / Geolocation – Standort einer Messung bzw. eines Lernorts
import { ref } from 'vue'

export const geoSupported = () => 'geolocation' in navigator

export function getPosition ({ timeout = 12000, highAccuracy = true } = {}) {
  return new Promise((resolve, reject) => {
    if (!geoSupported()) return reject(new Error('Standortbestimmung wird nicht unterstützt'))
    navigator.geolocation.getCurrentPosition(
      pos => resolve({
        lat: Math.round(pos.coords.latitude * 1e6) / 1e6,
        lng: Math.round(pos.coords.longitude * 1e6) / 1e6,
        accuracy: Math.round(pos.coords.accuracy)
      }),
      err => reject(new Error(
        err.code === 1 ? 'Standortzugriff wurde verweigert'
          : err.code === 3 ? 'Standort konnte nicht rechtzeitig ermittelt werden'
            : 'Standort nicht verfügbar'
      )),
      { enableHighAccuracy: highAccuracy, timeout, maximumAge: 30000 }
    )
  })
}

export function useGeolocation () {
  const position = ref(null)
  const loading = ref(false)
  const error = ref(null)

  async function locate (opts) {
    loading.value = true
    error.value = null
    try {
      position.value = await getPosition(opts)
    } catch (err) {
      error.value = err.message
      position.value = null
    } finally {
      loading.value = false
    }
    return position.value
  }

  return { position, loading, error, locate, supported: geoSupported() }
}
