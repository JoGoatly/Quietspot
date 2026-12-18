<template>
  <q-card
    flat
    class="spot-card qs-card cursor-pointer"
    tabindex="0"
    role="link"
    :aria-label="`${spot.name} öffnen`"
    data-test="spot-card"
    @click="open"
    @keydown.enter="open"
  >
    <div class="row no-wrap items-center q-pa-md">
      <div class="spot-card__circle">
        <level-circle :db="stats.avgDb" :size="68" :value-scale="0.32" />
        <div v-if="rank" class="spot-card__rank" :aria-label="`Platz ${rank}`">{{ rank }}</div>
      </div>

      <div class="col q-pl-md" style="min-width: 0">
        <div class="row items-center no-wrap">
          <div class="spot-card__name ellipsis" data-test="spot-card-name">{{ spot.name }}</div>
        </div>
        <div class="row items-center text-caption text-muted q-mt-xs no-wrap">
          <q-icon :name="category.icon" size="16px" class="q-mr-xs" />
          <span class="ellipsis">{{ category.label }}</span>
          <template v-if="stats.count">
            <span class="q-mx-xs">·</span>
            <span class="no-wrap">{{ stats.count }} {{ stats.count === 1 ? 'Messung' : 'Messungen' }}</span>
          </template>
        </div>
        <div class="row items-center q-mt-sm no-wrap">
          <span class="qs-dot q-mr-sm" :style="{ background: levelColor(stats.level) }" />
          <span class="text-body2 ellipsis">
            {{ stats.level ? levelLabel(stats.level) : 'Noch nicht gemessen' }}
            <span v-if="stats.quietestSlot" class="text-muted"> · am ruhigsten {{ stats.quietestSlot.label.toLowerCase() }}</span>
          </span>
        </div>
      </div>

      <q-btn
        flat round
        :icon="spot.favorite ? 'star' : 'star_border'"
        :color="spot.favorite ? 'accent' : 'grey-6'"
        :aria-label="spot.favorite ? 'Favorit entfernen' : 'Als Favorit markieren'"
        :aria-pressed="spot.favorite"
        data-test="spot-favorite"
        @click.stop="store.toggleFavorite(spot.id)"
      />
    </div>
  </q-card>
</template>

<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import LevelCircle from './LevelCircle.vue'
import { useSpotsStore } from '@/stores/spots.js'
import { categoryOf } from '@/utils/categories.js'
import { levelColor, levelLabel } from '@/utils/levels.js'

const props = defineProps({
  spot: { type: Object, required: true },
  rank: { type: Number, default: null }
})

const store = useSpotsStore()
const router = useRouter()
const stats = computed(() => store.stats[props.spot.id])
const category = computed(() => categoryOf(props.spot.category))

const open = () => router.push({ name: 'spot', params: { id: props.spot.id } })
</script>

<style lang="scss" scoped>
.spot-card {
  height: 100%;
  transition: transform .15s ease, box-shadow .15s ease;

  &:hover, &:focus-visible {
    transform: translateY(-2px);
    box-shadow: 0 2px 4px rgba(47, 58, 68, .08), 0 10px 24px rgba(47, 58, 68, .10);
    outline: none;
  }

  &__circle { position: relative; }

  &__rank {
    position: absolute;
    top: -4px;
    left: -4px;
    min-width: 22px;
    height: 22px;
    padding: 0 6px;
    border-radius: 11px;
    background: var(--qs-sage);
    color: var(--qs-page);
    font-size: .72rem;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__name {
    font-size: 1.05rem;
    font-weight: 600;
    line-height: 1.3;
  }
}
</style>
