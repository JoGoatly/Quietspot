<!--
  Weiche Kreise als Pegelanzeige (statt harter Balken):
  - äußerer Ring = Fortschritt der Messung (optional)
  - innerer Kreis wächst mit der Lautstärke und färbt sich je Ruhe-Stufe
-->
<template>
  <div
    class="level-circle"
    :class="{ 'level-circle--live': live }"
    :style="{ width: `${size}px`, height: `${size}px`, '--lc-color': color }"
    role="img"
    :aria-label="ariaLabel"
  >
    <svg :viewBox="`0 0 ${VB} ${VB}`" class="level-circle__svg">
      <circle class="level-circle__halo" :cx="C" :cy="C" :r="C - 2" />
      <g class="level-circle__blob" :style="{ transform: `scale(${scale})` }">
        <circle :cx="C" :cy="C" :r="C - 14" class="level-circle__fill" />
      </g>
      <circle
        v-if="progress != null"
        class="level-circle__track"
        :cx="C" :cy="C" :r="R_RING"
      />
      <circle
        v-if="progress != null"
        class="level-circle__ring"
        :cx="C" :cy="C" :r="R_RING"
        :stroke-dasharray="CIRC"
        :stroke-dashoffset="CIRC * (1 - progress)"
      />
    </svg>

    <div class="level-circle__content">
      <slot>
        <div class="qs-number level-circle__value" :style="{ fontSize: `${size * valueScale}px` }">
          {{ db == null ? '–' : Math.round(db) }}
        </div>
        <div v-if="showUnit" class="level-circle__unit" :style="{ fontSize: `${Math.max(11, size * 0.075)}px` }">dB</div>
      </slot>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { dbToLevel, levelColor, levelLabel } from '@/utils/levels.js'

const props = defineProps({
  db: { type: Number, default: null },
  level: { type: Number, default: null },
  size: { type: Number, default: 64 },
  progress: { type: Number, default: null }, // 0..1
  live: { type: Boolean, default: false },
  showUnit: { type: Boolean, default: true },
  valueScale: { type: Number, default: 0.3 }
})

const VB = 200
const C = VB / 2
const R_RING = C - 4
const CIRC = 2 * Math.PI * R_RING

const lvl = computed(() => props.level ?? dbToLevel(props.db))
const color = computed(() => levelColor(lvl.value))

// 20 dB -> kleiner Kreis, 90 dB -> voller Kreis
const scale = computed(() => {
  if (props.db == null) return 0.55
  const t = Math.min(1, Math.max(0, (props.db - 20) / 70))
  return 0.45 + t * 0.55
})

const ariaLabel = computed(() =>
  props.db == null ? 'Noch keine Messung' : `${Math.round(props.db)} Dezibel, ${levelLabel(lvl.value)}`)
</script>

<style lang="scss" scoped>
.level-circle {
  position: relative;
  flex: none;

  &__svg { width: 100%; height: 100%; display: block; overflow: visible; }

  &__halo {
    fill: var(--lc-color);
    opacity: .12;
    transition: fill .4s ease;
  }

  &__blob {
    transform-origin: 50% 50%;
    transform-box: fill-box;
    transition: transform .25s ease-out;
  }

  &__fill {
    fill: var(--lc-color);
    opacity: .28;
    transition: fill .4s ease;
  }

  &__track {
    fill: none;
    stroke: var(--qs-border);
    stroke-width: 5;
  }

  &__ring {
    fill: none;
    stroke: var(--lc-color);
    stroke-width: 5;
    stroke-linecap: round;
    transform: rotate(-90deg);
    transform-origin: 50% 50%;
    transition: stroke-dashoffset .1s linear, stroke .4s ease;
  }

  &__content {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    color: var(--qs-text);
  }

  &__value { font-weight: 400; }

  &__unit {
    color: var(--qs-text-muted);
    font-weight: 600;
    letter-spacing: .06em;
    margin-top: 2px;
  }

  &--live .level-circle__halo { animation: breathe 3.2s ease-in-out infinite; }
}

@keyframes breathe {
  0%, 100% { opacity: .10; }
  50% { opacity: .22; }
}
</style>
