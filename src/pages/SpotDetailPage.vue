<template>
  <q-page class="qs-container">
    <div v-if="!spot && store.loaded" class="text-center q-py-xl">
      <q-icon name="wrong_location" size="48px" color="grey-6" />
      <div class="text-h6 q-mt-md">Lernort nicht gefunden</div>
      <q-btn flat no-caps color="primary" label="Zur Übersicht" to="/" class="q-mt-sm" />
    </div>

    <template v-else-if="spot">
      <!-- Kopfbereich mit Foto -->
      <q-card flat class="qs-card hero q-mb-lg">
        <div class="hero__media" :class="{ 'hero__media--empty': !spot.photo }">
          <img v-if="spot.photo" :src="spot.photo" :alt="`Foto von ${spot.name}`" class="hero__img" data-test="spot-photo">
          <q-icon v-else :name="category.icon" size="56px" class="hero__placeholder" />

          <div class="hero__photo-actions">
            <online-only>
              <template #default="{ disabled }">
                <q-btn
                  round unelevated color="white" text-color="dark" icon="photo_camera"
                  :loading="uploading" :disable="disabled"
                  aria-label="Foto aufnehmen"
                  data-test="photo-btn"
                  @click="fileInput.click()"
                >
                  <q-tooltip v-if="!disabled">Foto aufnehmen</q-tooltip>
                </q-btn>
              </template>
            </online-only>
            <online-only v-if="spot.photo">
              <template #default="{ disabled }">
                <q-btn
                  round unelevated color="white" text-color="dark" icon="hide_image" class="q-ml-sm"
                  :disable="disabled" aria-label="Foto entfernen" @click="removePhoto"
                >
                  <q-tooltip v-if="!disabled">Foto entfernen</q-tooltip>
                </q-btn>
              </template>
            </online-only>
          </div>
          <!-- Sensor 3: Kamera – capture="environment" öffnet am Handy direkt die Rückkamera -->
          <input ref="fileInput" type="file" accept="image/*" capture="environment" class="hidden" data-test="photo-input" @change="onPhoto">
        </div>

        <div class="row items-center no-wrap q-pa-md q-pa-sm-lg hero__body">
          <div class="col" style="min-width: 0">
            <div class="row items-center text-caption text-muted no-wrap">
              <q-icon :name="category.icon" size="16px" class="q-mr-xs" /> {{ category.label }}
            </div>
            <h1 class="qs-page-title ellipsis-2-lines q-mt-xs" data-test="detail-name">{{ spot.name }}</h1>
          </div>
          <q-btn
            flat round
            :icon="spot.favorite ? 'star' : 'star_border'"
            :color="spot.favorite ? 'accent' : 'grey-6'"
            :aria-label="spot.favorite ? 'Favorit entfernen' : 'Als Favorit markieren'"
            @click="store.toggleFavorite(spot.id)"
          />
          <q-btn flat round icon="edit" color="primary" aria-label="Lernort bearbeiten" data-test="edit-spot" @click="edit" />
          <q-btn flat round icon="delete_outline" color="negative" aria-label="Lernort löschen" data-test="delete-spot" @click="remove" />
        </div>
      </q-card>

      <div class="row q-col-gutter-lg">
        <!-- Linke Spalte: Überblick -->
        <div class="col-12 col-md-5">
          <q-card flat class="qs-card q-pa-md q-pa-sm-lg q-mb-lg">
            <div class="row items-center no-wrap">
              <level-circle :db="stats.avgDb" :size="104" />
              <div class="q-pl-lg">
                <div class="qs-overline">Ø Lautstärke</div>
                <div class="text-h6">{{ stats.level ? levelLabel(stats.level) : 'Noch nicht gemessen' }}</div>
                <div v-if="stats.count" class="text-body2 text-muted">
                  {{ stats.count }} {{ stats.count === 1 ? 'Messung' : 'Messungen' }}
                  <template v-if="stats.rating"> · {{ stats.rating.toFixed(1) }} ★</template>
                </div>
              </div>
            </div>

            <q-btn
              unelevated no-caps color="primary" icon="graphic_eq" label="Hier jetzt messen"
              class="full-width q-mt-lg" style="min-height: 48px"
              :to="{ name: 'measure', query: { spot: spot.id } }"
              data-test="measure-here"
            />
          </q-card>

          <!-- Tageszeiten als weiche Kreise -->
          <q-card v-if="stats.count" flat class="qs-card q-pa-md q-pa-sm-lg q-mb-lg">
            <div class="qs-overline q-mb-md">Lautstärke nach Tageszeit</div>
            <div class="slots">
              <div v-for="s in slots" :key="s.key" class="slots__item" :class="{ 'slots__item--best': stats.quietestSlot?.key === s.key }">
                <level-circle :db="s.avgDb" :size="52" :value-scale="0.34" :show-unit="false" />
                <div class="text-caption text-weight-medium q-mt-xs">{{ s.label }}</div>
                <div class="text-caption text-muted">{{ s.count ? `${s.count}×` : '–' }}</div>
              </div>
            </div>
            <div v-if="stats.quietestSlot" class="text-body2 q-mt-md">
              <q-icon name="schedule" color="primary" class="q-mr-xs" />
              Am ruhigsten: <strong>{{ stats.quietestSlot.label }}</strong> ({{ stats.quietestSlot.range }})
            </div>
          </q-card>

          <q-card flat class="qs-card q-pa-md q-pa-sm-lg q-mb-lg">
            <div class="qs-overline q-mb-sm">Notiz</div>
            <div class="text-body2" style="white-space: pre-line">{{ spot.note || 'Keine Notiz' }}</div>

            <div class="qs-overline q-mt-lg q-mb-sm">Standort</div>
            <template v-if="spot.lat != null">
              <div class="text-body2 q-mb-sm">{{ formatCoords(spot.lat, spot.lng) }}</div>
              <spot-map :points="[{ ...spot, avgDb: stats.avgDb }]" height="200px" :zoom="16" />
            </template>
            <div v-else class="text-body2 text-muted">
              Kein Standort gespeichert – wird bei der nächsten Messung automatisch übernommen.
            </div>
          </q-card>
        </div>

        <!-- Rechte Spalte: Messungen -->
        <div class="col-12 col-md-7">
          <div class="row items-center q-mb-sm">
            <div class="text-h6">Messungen</div>
            <q-space />
            <span class="text-caption text-muted">neueste zuerst</span>
          </div>

          <q-card v-if="measurements.length" flat class="qs-card">
            <q-list separator data-test="measurement-list">
              <template v-for="e in entries" :key="e.key">
              <!-- Dauermessung: Abschnitte einer Sitzung zusammengefasst -->
              <q-item v-if="e.type === 'session'" class="q-py-md" data-test="session-item">
                <q-item-section avatar>
                  <level-circle :db="e.avgDb" :size="52" :value-scale="0.34" :show-unit="false" />
                </q-item-section>
                <q-item-section>
                  <q-item-label class="text-weight-medium">
                    <q-icon name="all_inclusive" color="primary" size="18px" class="q-mr-xs" />
                    Dauermessung · {{ formatDate(e.start) }}, {{ formatTime(e.start) }}–{{ formatTime(e.end) }}
                  </q-item-label>
                  <q-item-label caption>
                    {{ formatDuration(e.durationSec) }} · Ø {{ formatDb(e.avgDb) }} dB · Spitze {{ formatDb(e.peakDb) }} dB · {{ levelLabel(e.level) }}
                  </q-item-label>
                  <q-item-label v-if="e.rating" caption>
                    <q-rating :model-value="e.rating" readonly size="14px" color="accent" icon="star_border" icon-selected="star" />
                  </q-item-label>
                  <q-item-label v-if="e.note" caption class="text-body2 q-mt-xs" style="color: var(--qs-text)">{{ e.note }}</q-item-label>
                  <div class="blocks q-mt-sm" data-test="session-blocks">
                    <span v-for="b in e.blocks" :key="b.id" class="blocks__pill">
                      <span class="qs-dot" :style="{ background: levelColor(b.level) }" />
                      {{ formatTime(b.createdAt) }} · {{ formatDb(b.avgDb) }} dB
                    </span>
                  </div>
                </q-item-section>
                <q-item-section side top>
                  <div class="row no-wrap">
                    <q-btn flat round dense icon="edit" color="primary" aria-label="Dauermessung bearbeiten" data-test="edit-session" @click="editSession(e)" />
                    <q-btn flat round dense icon="delete_outline" color="negative" aria-label="Dauermessung löschen" class="q-ml-xs" data-test="delete-session" @click="removeSession(e)" />
                  </div>
                </q-item-section>
              </q-item>

              <!-- Kurzmessung -->
              <q-item v-else class="q-py-md" data-test="measurement-item">
                <q-item-section avatar>
                  <level-circle :db="e.m.avgDb" :size="52" :value-scale="0.34" :show-unit="false" />
                </q-item-section>
                <q-item-section>
                  <q-item-label class="text-weight-medium">
                    {{ formatDate(e.m.createdAt) }}, {{ formatTime(e.m.createdAt) }}
                  </q-item-label>
                  <q-item-label caption>
                    Ø {{ formatDb(e.m.avgDb) }} dB · Spitze {{ formatDb(e.m.peakDb) }} dB · {{ levelLabel(e.m.level) }}
                  </q-item-label>
                  <q-item-label v-if="e.m.rating" caption>
                    <q-rating :model-value="e.m.rating" readonly size="14px" color="accent" icon="star_border" icon-selected="star" />
                  </q-item-label>
                  <q-item-label v-if="e.m.note" caption class="text-body2 q-mt-xs" style="color: var(--qs-text)">{{ e.m.note }}</q-item-label>
                </q-item-section>
                <q-item-section side>
                  <div class="row no-wrap">
                    <q-btn flat round dense icon="edit" color="primary" aria-label="Messung bearbeiten" data-test="edit-measurement" @click="editMeasurement(e.m)" />
                    <q-btn flat round dense icon="delete_outline" color="negative" aria-label="Messung löschen" class="q-ml-xs" data-test="delete-measurement" @click="removeMeasurement(e.m)" />
                  </div>
                </q-item-section>
              </q-item>
              </template>
            </q-list>
          </q-card>

          <q-card v-else flat class="qs-card q-pa-lg text-center">
            <q-icon name="graphic_eq" size="40px" color="primary" />
            <div class="text-body1 q-mt-sm">Noch keine Messungen</div>
            <div class="text-body2 text-muted">Miss den Lärmpegel, um diesen Ort zu bewerten.</div>
          </q-card>
        </div>
      </div>
    </template>
  </q-page>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useQuasar } from 'quasar'
import { useRoute, useRouter } from 'vue-router'
import LevelCircle from '@/components/LevelCircle.vue'
import OnlineOnly from '@/components/OnlineOnly.vue'
import SpotFormDialog from '@/components/SpotFormDialog.vue'
import MeasurementEditDialog from '@/components/MeasurementEditDialog.vue'
import SpotMap from '@/components/SpotMap.vue'
import { useSpotsStore } from '@/stores/spots.js'
import { categoryOf } from '@/utils/categories.js'
import { levelLabel, levelColor, dbToLevel } from '@/utils/levels.js'
import { slotStats } from '@/utils/stats.js'
import { formatDate, formatTime, formatDb, formatCoords, formatDuration } from '@/utils/format.js'
import { compressImage } from '@/utils/image.js'
import { vibrate } from '@/services/feedback.js'

const $q = useQuasar()
const route = useRoute()
const router = useRouter()
const store = useSpotsStore()

const fileInput = ref(null)
const uploading = ref(false)

const spot = computed(() => store.byId(route.params.id))
const category = computed(() => categoryOf(spot.value?.category))
const stats = computed(() => store.stats[route.params.id] || {})
const measurements = computed(() => store.measurementsOf(route.params.id))
const slots = computed(() => slotStats(measurements.value))

// Liste: Kurzmessungen einzeln, Abschnitte einer Dauermessung als ein Eintrag
const entries = computed(() => {
  const out = []
  const sessions = new Map()
  for (const m of measurements.value) {
    if (!m.sessionId) { out.push({ type: 'single', key: m.id, m }); continue }
    let s = sessions.get(m.sessionId)
    if (!s) {
      s = { type: 'session', key: m.sessionId, blocks: [] }
      sessions.set(m.sessionId, s)
      out.push(s)
    }
    s.blocks.push(m)
  }
  for (const s of sessions.values()) {
    s.blocks.sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))
    const last = s.blocks[s.blocks.length - 1]
    s.start = s.blocks[0].createdAt
    s.end = last.endedAt || last.createdAt
    s.durationSec = s.blocks.reduce((sum, b) => sum + (b.durationSec || 0), 0)
    // nach Dauer gewichteter energetischer Mittelwert
    const energy = s.blocks.reduce((sum, b) => sum + (b.durationSec || 1) * Math.pow(10, b.avgDb / 10), 0)
    s.avgDb = 10 * Math.log10(energy / s.blocks.reduce((sum, b) => sum + (b.durationSec || 1), 0))
    s.peakDb = Math.max(...s.blocks.map(b => b.peakDb || 0))
    s.level = dbToLevel(s.avgDb)
    s.rating = s.blocks.find(b => b.rating)?.rating || 0
    s.note = s.blocks.find(b => b.note)?.note || ''
  }
  return out
})

function edit () {
  $q.dialog({ component: SpotFormDialog, componentProps: { spot: { ...spot.value } } }).onOk(async (data) => {
    await store.updateSpot(spot.value.id, data)
    vibrate('saved')
    $q.notify({ message: 'Änderungen gespeichert', icon: 'check_circle', color: 'primary' })
  })
}

function remove () {
  const name = spot.value.name
  $q.dialog({
    title: 'Lernort löschen?',
    message: `„${name}“ und alle ${stats.value.count || 0} Messungen werden gelöscht.`,
    cancel: { flat: true, noCaps: true, label: 'Abbrechen', color: 'primary' },
    ok: { unelevated: true, noCaps: true, label: 'Löschen', color: 'negative', 'data-test': 'confirm-delete' },
    persistent: true
  }).onOk(async () => {
    await store.deleteSpot(spot.value.id)
    vibrate('deleted')
    $q.notify({ message: `„${name}“ gelöscht`, icon: 'delete', color: 'grey-8' })
    router.replace('/')
  })
}

function editMeasurement (m) {
  $q.dialog({ component: MeasurementEditDialog, componentProps: { measurement: { ...m } } }).onOk(async (data) => {
    await store.updateMeasurement(m.id, data)
    vibrate('saved')
  })
}

function removeMeasurement (m) {
  $q.dialog({
    title: 'Messung löschen?',
    message: `Messung vom ${formatDate(m.createdAt)}, ${formatTime(m.createdAt)} (${formatDb(m.avgDb)} dB) löschen?`,
    cancel: { flat: true, noCaps: true, label: 'Abbrechen', color: 'primary' },
    ok: { unelevated: true, noCaps: true, label: 'Löschen', color: 'negative', 'data-test': 'confirm-delete' }
  }).onOk(async () => {
    await store.deleteMeasurement(m.id)
    vibrate('deleted')
  })
}

function editSession (s) {
  $q.dialog({
    component: MeasurementEditDialog,
    componentProps: { measurement: { createdAt: s.start, avgDb: s.avgDb, rating: s.rating, note: s.note } }
  }).onOk(async (data) => {
    for (const b of s.blocks) await store.updateMeasurement(b.id, data)
    vibrate('saved')
  })
}

function removeSession (s) {
  $q.dialog({
    title: 'Dauermessung löschen?',
    message: `Dauermessung vom ${formatDate(s.start)}, ${formatTime(s.start)}–${formatTime(s.end)} mit ${s.blocks.length} Abschnitten löschen?`,
    cancel: { flat: true, noCaps: true, label: 'Abbrechen', color: 'primary' },
    ok: { unelevated: true, noCaps: true, label: 'Löschen', color: 'negative', 'data-test': 'confirm-delete' }
  }).onOk(async () => {
    for (const b of s.blocks) await store.deleteMeasurement(b.id)
    vibrate('deleted')
  })
}

async function onPhoto (event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  uploading.value = true
  try {
    const blob = await compressImage(file)
    await store.uploadPhoto(spot.value.id, blob)
    vibrate('saved')
    $q.notify({ message: 'Foto hochgeladen', icon: 'photo_camera', color: 'primary' })
  } catch (err) {
    vibrate('error')
    $q.notify({ message: `Upload fehlgeschlagen: ${err.message}`, icon: 'error', color: 'negative' })
  } finally {
    uploading.value = false
  }
}

async function removePhoto () {
  try {
    await store.removePhoto(spot.value.id)
  } catch (err) {
    $q.notify({ message: err.message, color: 'negative' })
  }
}
</script>

<style lang="scss" scoped>
.hero {
  overflow: hidden;

  &__media {
    position: relative;
    height: 220px;
    background: var(--qs-surface-2);
    display: flex;
    align-items: center;
    justify-content: center;

    @media (min-width: 1024px) { height: 280px; }
    @media (orientation: landscape) and (max-height: 560px) { height: 150px; }

    &--empty {
      height: 140px;
      background: linear-gradient(135deg, var(--qs-sage-soft), var(--qs-surface-2));
    }
  }

  &__img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  &__placeholder { color: var(--qs-sage); opacity: .7; }

  &__photo-actions {
    position: absolute;
    right: 12px;
    bottom: 12px;
    display: flex;
  }
}

.blocks {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;

  &__pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 2px 10px 2px 8px;
    border-radius: 999px;
    background: var(--qs-surface-2);
    font-size: .75rem;
    font-variant-numeric: tabular-nums;
    color: var(--qs-text);
  }
}

.slots {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 8px;

  @media (min-width: 600px) and (max-width: 1023px) { grid-template-columns: repeat(6, minmax(0, 1fr)); }

  &__item {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: 6px 0;
    border-radius: 12px;

    &--best { background: var(--qs-sage-soft); }
  }
}
</style>
