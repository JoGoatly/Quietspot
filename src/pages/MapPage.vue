<template>
  <q-page class="map-page" :style-fn="fullHeight">
    <spot-map :points="points" :me="geo.position.value" height="100%" zoom-position="bottomright" class="map-page__map" />

    <!-- Overlay oben: Status & Legende -->
    <div class="map-page__overlay">
      <q-card flat class="qs-card map-page__info">
        <div class="row items-center no-wrap">
          <div class="col">
            <div class="text-subtitle1 text-weight-bold">Karte</div>
            <div class="text-caption text-muted">
              {{ points.length }} von {{ store.spots.length }} Orten mit Standort
            </div>
          </div>
          <q-btn
            round unelevated color="primary" icon="my_location"
            :loading="geo.loading.value"
            :disable="!geo.supported"
            aria-label="Meinen Standort zeigen"
            @click="locate"
          >
            <q-tooltip>Meinen Standort zeigen</q-tooltip>
          </q-btn>
        </div>
        <div class="legend q-mt-sm">
          <span v-for="l in [5, 4, 3, 2, 1]" :key="l" class="legend__item">
            <span class="qs-dot" :style="{ background: levelColor(l) }" /> {{ LEVELS[l].label }}
          </span>
        </div>
        <div v-if="!app.online" class="text-caption q-mt-sm row items-center no-wrap" style="color: var(--qs-level-2)">
          <q-icon name="cloud_off" size="16px" class="q-mr-xs" />
          Offline – nur bereits geladene Kartenteile sind sichtbar.
        </div>
      </q-card>
    </div>
  </q-page>
</template>

<script setup>
import { computed } from 'vue'
import { useQuasar } from 'quasar'
import SpotMap from '@/components/SpotMap.vue'
import { useSpotsStore } from '@/stores/spots.js'
import { useAppStore } from '@/stores/app.js'
import { useGeolocation } from '@/composables/useGeolocation.js'
import { levelColor, LEVELS } from '@/utils/levels.js'

const $q = useQuasar()
const store = useSpotsStore()
const app = useAppStore()
const geo = useGeolocation()

const points = computed(() => store.spots
  .filter(s => s.lat != null && s.lng != null)
  .map(s => ({ id: s.id, name: s.name, lat: s.lat, lng: s.lng, avgDb: store.stats[s.id]?.avgDb ?? null })))

const fullHeight = (offset, height) => ({ height: `${height - offset}px` })

async function locate () {
  await geo.locate()
  if (geo.error.value) $q.notify({ message: geo.error.value, icon: 'location_off', color: 'negative' })
}
</script>

<style lang="scss" scoped>
.map-page {
  position: relative;

  &__map {
    position: absolute;
    inset: 0;
    border-radius: 0 !important;
  }

  &__overlay {
    position: absolute;
    top: 12px;
    left: 12px;
    right: 12px;
    z-index: 500;
    pointer-events: none;

    @media (min-width: 600px) { right: auto; width: 340px; }
  }

  &__info {
    pointer-events: auto;
    padding: 12px 14px;
    background: color-mix(in srgb, var(--qs-surface) 94%, transparent);
    backdrop-filter: blur(6px);
  }
}

.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  font-size: .75rem;
  color: var(--qs-text-muted);

  &__item { display: inline-flex; align-items: center; gap: 5px; }
}

// Handy quer: Legende ausblenden, damit die Karte Platz hat
@media (orientation: landscape) and (max-height: 560px) {
  .legend { display: none; }
}
</style>
