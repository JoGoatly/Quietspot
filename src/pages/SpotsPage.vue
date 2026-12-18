<template>
  <q-page class="qs-container">
    <div class="row items-end q-mb-lg q-col-gutter-md">
      <div class="col-12 col-md">
        <h1 class="qs-page-title">Deine Lernorte</h1>
        <div class="text-body2 text-muted q-mt-xs">
          <template v-if="store.spots.length">
            {{ store.spots.length }} {{ store.spots.length === 1 ? 'Ort' : 'Orte' }} ·
            {{ store.measurements.length }} {{ store.measurements.length === 1 ? 'Messung' : 'Messungen' }}
          </template>
          <template v-else>Sammle ruhige Orte und finde heraus, wann sie am ruhigsten sind.</template>
        </div>
      </div>
      <div v-if="$q.screen.gt.sm" class="col-auto">
        <q-btn unelevated no-caps color="primary" icon="add" label="Lernort anlegen" data-test="add-spot" @click="createSpot" />
      </div>
    </div>

    <!-- Bester Ort (Highlight) -->
    <q-card v-if="best" flat class="qs-card best-card q-mb-lg" data-test="best-spot">
      <div class="row items-center no-wrap q-pa-md q-pa-sm-lg">
        <level-circle :db="store.stats[best.id].avgDb" :size="$q.screen.gt.xs ? 96 : 76" />
        <div class="col q-pl-md" style="min-width: 0">
          <div class="qs-overline">Dein ruhigster Ort</div>
          <div class="text-h6 ellipsis q-mt-xs">{{ best.name }}</div>
          <div class="text-body2 text-muted">
            Ø {{ formatDb(store.stats[best.id].avgDb) }} dB
            <template v-if="store.stats[best.id].quietestSlot">
              · am ruhigsten {{ store.stats[best.id].quietestSlot.label.toLowerCase() }}
              ({{ store.stats[best.id].quietestSlot.range }})
            </template>
          </div>
        </div>
        <q-btn
          v-if="$q.screen.gt.xs"
          flat no-caps color="primary" icon-right="chevron_right" label="Öffnen"
          :to="{ name: 'spot', params: { id: best.id } }"
        />
      </div>
    </q-card>

    <!-- Filter & Sortierung -->
    <div v-if="store.spots.length" class="filter-bar q-mb-md">
      <q-input
        v-model="search"
        dense outlined clearable
        placeholder="Suchen …"
        class="filter-bar__search"
        aria-label="Lernorte durchsuchen"
        data-test="search"
      >
        <template #prepend><q-icon name="search" /></template>
      </q-input>

      <q-select
        v-model="sort"
        dense outlined emit-value map-options
        :options="SORTS"
        class="filter-bar__sort"
        aria-label="Sortierung"
        data-test="sort"
      >
        <template v-if="$q.screen.gt.xs" #prepend><q-icon name="sort" /></template>
      </q-select>

      <div class="filter-bar__chips qs-stack">
        <q-chip
          clickable
          :class="{ 'qs-chip-off': !onlyFavorites }"
          :color="onlyFavorites ? 'accent' : undefined"
          :text-color="onlyFavorites ? 'white' : undefined"
          icon="star"
          :aria-pressed="onlyFavorites"
          @click="onlyFavorites = !onlyFavorites"
        >Favoriten</q-chip>
        <q-chip
          v-for="c in CATEGORIES"
          :key="c.value"
          clickable
          :class="{ 'qs-chip-off': category !== c.value }"
          :color="category === c.value ? 'primary' : undefined"
          :text-color="category === c.value ? 'white' : undefined"
          :icon="c.icon"
          :aria-pressed="category === c.value"
          @click="category = category === c.value ? null : c.value"
        >{{ c.label }}</q-chip>
      </div>
    </div>

    <!-- Liste -->
    <div v-if="visible.length" class="row q-col-gutter-md" data-test="spot-list">
      <div v-for="spot in visible" :key="spot.id" class="col-12 col-sm-6 col-lg-4">
        <spot-card :spot="spot" :rank="rankOf(spot.id)" />
      </div>
    </div>

    <!-- Leerzustände -->
    <div v-else-if="!store.spots.length && store.loaded" class="empty column items-center text-center q-py-xl">
      <level-circle :db="null" :size="140" live :show-unit="false">
        <q-icon name="local_library" size="44px" color="primary" />
      </level-circle>
      <div class="text-h6 q-mt-lg">Noch keine Lernorte</div>
      <p class="text-body2 text-muted q-mt-sm" style="max-width: 380px">
        Lege deinen ersten Lernort an oder starte gleich eine Messung –
        QuietSpot merkt sich, wie ruhig es dort ist.
      </p>
      <div class="qs-stack justify-center q-mt-sm">
        <q-btn unelevated no-caps color="primary" icon="add" label="Lernort anlegen" data-test="add-first-spot" @click="createSpot" />
        <q-btn outline no-caps color="primary" icon="graphic_eq" label="Jetzt messen" to="/messen" />
      </div>
    </div>

    <div v-else-if="store.loaded" class="text-center text-muted q-py-xl">
      <q-icon name="filter_alt_off" size="40px" />
      <div class="q-mt-sm">Keine Orte passen zum Filter.</div>
      <q-btn flat no-caps color="primary" label="Filter zurücksetzen" class="q-mt-sm" @click="resetFilter" />
    </div>

    <q-page-sticky v-if="!$q.screen.gt.sm" position="bottom-right" :offset="[18, 18]">
      <q-btn fab color="primary" icon="add" aria-label="Lernort anlegen" data-test="add-spot" @click="createSpot" />
    </q-page-sticky>
  </q-page>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useQuasar } from 'quasar'
import { useSpotsStore } from '@/stores/spots.js'
import SpotCard from '@/components/SpotCard.vue'
import LevelCircle from '@/components/LevelCircle.vue'
import SpotFormDialog from '@/components/SpotFormDialog.vue'
import { CATEGORIES } from '@/utils/categories.js'
import { formatDb } from '@/utils/format.js'
import { vibrate } from '@/services/feedback.js'

const SORTS = [
  { value: 'quiet', label: 'Ruhigste zuerst' },
  { value: 'recent', label: 'Zuletzt gemessen' },
  { value: 'name', label: 'Name A–Z' },
  { value: 'created', label: 'Neueste zuerst' }
]

const $q = useQuasar()
const store = useSpotsStore()

const search = ref('')
const sort = ref(localStorage.getItem('qs-sort') || 'quiet')
const category = ref(null)
const onlyFavorites = ref(false)

const rankOf = (id) => {
  const i = store.ranking.indexOf(id)
  return i >= 0 ? i + 1 : null
}

const best = computed(() => store.ranking.length ? store.byId(store.ranking[0]) : null)

watch(sort, v => localStorage.setItem('qs-sort', v))

const visible = computed(() => {
  const q = (search.value || '').toLowerCase().trim()
  const list = store.spots.filter(s =>
    (!q || s.name.toLowerCase().includes(q) || s.note?.toLowerCase().includes(q)) &&
    (!category.value || s.category === category.value) &&
    (!onlyFavorites.value || s.favorite))

  const st = store.stats
  const cmp = {
    quiet: (a, b) => (st[a.id].avgDb ?? 999) - (st[b.id].avgDb ?? 999),
    recent: (a, b) => (st[b.id].lastAt || '').localeCompare(st[a.id].lastAt || ''),
    name: (a, b) => a.name.localeCompare(b.name, 'de'),
    created: (a, b) => b.createdAt.localeCompare(a.createdAt)
  }[sort.value]
  return list.sort(cmp)
})

function resetFilter () {
  search.value = ''
  category.value = null
  onlyFavorites.value = false
}

function createSpot () {
  $q.dialog({ component: SpotFormDialog }).onOk(async (data) => {
    const spot = await store.addSpot(data)
    vibrate('saved')
    $q.notify({ message: `„${spot.name}“ angelegt`, icon: 'check_circle', color: 'primary' })
  })
}
</script>

<style lang="scss" scoped>
.best-card {
  background: linear-gradient(135deg, var(--qs-sage-soft), var(--qs-surface) 70%);
}

.filter-bar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 158px;
  gap: 12px;

  // Handy: Chips in einer wischbaren Zeile ohne sichtbaren Scrollbalken
  &__chips {
    grid-column: 1 / -1;
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    margin: 0 -16px;
    padding: 0 16px;
    &::-webkit-scrollbar { display: none; }
    > * { flex: none; }
  }

  @media (min-width: 600px) {
    &__chips { flex-wrap: wrap; overflow: visible; margin: 0; padding: 0; }
  }

  @media (min-width: 600px) {
    grid-template-columns: minmax(0, 1fr) 230px;
    &__chips { grid-column: 1 / -1; }
  }

  @media (min-width: 1440px) {
    grid-template-columns: 300px 230px minmax(0, 1fr);
    align-items: center;
    &__chips { grid-column: auto; justify-content: flex-end; }
  }
}

.empty { min-height: 50vh; justify-content: center; }
</style>
