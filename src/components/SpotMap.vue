<!-- Kartendarstellung der GPS-Koordinaten (Leaflet + OpenStreetMap) -->
<template>
  <div ref="el" class="spot-map" :style="{ height }" role="region" aria-label="Karte" />
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import { useRouter } from 'vue-router'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { dbToLevel, levelLabel } from '@/utils/levels.js'

const props = defineProps({
  // [{ id, name, lat, lng, avgDb }]
  points: { type: Array, default: () => [] },
  height: { type: String, default: '240px' },
  me: { type: Object, default: null }, // { lat, lng, accuracy }
  interactive: { type: Boolean, default: true },
  zoom: { type: Number, default: 16 },
  zoomPosition: { type: String, default: 'topleft' }
})

const router = useRouter()
const el = ref(null)
let map = null
let layer = null
let meLayer = null

const cssVar = (name) => getComputedStyle(document.body).getPropertyValue(name).trim() || '#4F7A58'
const escapeHtml = (s) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

function render (fit = true) {
  if (!map) return
  layer.clearLayers()
  const pts = props.points.filter(p => p.lat != null && p.lng != null)

  for (const p of pts) {
    const level = dbToLevel(p.avgDb)
    const color = level ? cssVar(`--qs-level-${level}`) : '#8A94A0'
    const marker = L.circleMarker([p.lat, p.lng], {
      radius: 12,
      color: '#fff',
      weight: 3,
      fillColor: color,
      fillOpacity: 0.95
    })
    const db = p.avgDb != null ? `${Math.round(p.avgDb)} dB · ${levelLabel(level)}` : 'noch nicht gemessen'
    marker.bindPopup(`<strong>${escapeHtml(p.name)}</strong><br>${db}<br><a href="#/ort/${encodeURIComponent(p.id)}" data-id="${escapeHtml(p.id)}">Details ansehen</a>`)
    marker.on('popupopen', (e) => {
      e.popup.getElement()?.querySelector('a')?.addEventListener('click', (ev) => {
        ev.preventDefault()
        router.push({ name: 'spot', params: { id: p.id } })
      })
    })
    layer.addLayer(marker)
  }

  meLayer.clearLayers()
  if (props.me) {
    meLayer.addLayer(L.circle([props.me.lat, props.me.lng], { radius: props.me.accuracy || 30, color: '#4A6C8C', weight: 1, fillOpacity: 0.12 }))
    meLayer.addLayer(L.circleMarker([props.me.lat, props.me.lng], { radius: 7, color: '#fff', weight: 2, fillColor: '#4A6C8C', fillOpacity: 1 }))
  }

  if (!fit) return
  const all = [...pts.map(p => [p.lat, p.lng]), ...(props.me ? [[props.me.lat, props.me.lng]] : [])]
  if (all.length === 1) map.setView(all[0], props.zoom)
  else if (all.length > 1) map.fitBounds(L.latLngBounds(all), { padding: [40, 40], maxZoom: 17 })
  else map.setView([48.2082, 16.3738], 12) // Wien als Standard
}

onMounted(() => {
  map = L.map(el.value, {
    zoomControl: false,
    dragging: props.interactive,
    scrollWheelZoom: props.interactive,
    attributionControl: true
  })
  if (props.interactive) L.control.zoom({ position: props.zoomPosition }).addTo(map)
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map)
  layer = L.layerGroup().addTo(map)
  meLayer = L.layerGroup().addTo(map)
  render()

  // Größe neu berechnen, wenn sich das Layout ändert (Drehen, Drawer …)
  const ro = new ResizeObserver(() => map?.invalidateSize())
  ro.observe(el.value)
  onBeforeUnmount(() => ro.disconnect())
})

watch(() => props.points, () => render(true), { deep: true })
watch(() => props.me, () => render(true))

onBeforeUnmount(() => {
  map?.remove()
  map = null
})
</script>

<style lang="scss" scoped>
.spot-map {
  width: 100%;
  border-radius: 16px;
  overflow: hidden;
  z-index: 0;
}
</style>
