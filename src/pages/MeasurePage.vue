<template>
  <q-page class="qs-container measure-page" :class="{ 'measure-page--wide': wide }">
    <!-- Linke Seite / oben: Pegelanzeige -->
    <section class="measure-page__meter column items-center justify-center">
      <level-circle
        :db="displayDb"
        :size="circleSize"
        :progress="circleProgress"
        :live="live"
        :value-scale="0.28"
        data-test="meter"
      />

      <div class="text-center q-mt-md" aria-live="polite">
        <div class="text-h6" data-test="level-label">{{ statusTitle }}</div>
        <div class="text-body2 text-muted" :class="{ 'qs-number': isLong && monitor.running }" data-test="status-text">{{ statusText }}</div>
      </div>

      <!-- Verlauf als weiche Punkte (Kurz: pro Sekunde, Dauer: pro Minute) -->
      <div v-if="profile.length" class="profile q-mt-md" :class="{ 'profile--small': profile.length > 30 }" aria-hidden="true" data-test="profile">
        <span
          v-for="(v, i) in profile"
          :key="i"
          class="profile__dot"
          :style="{ background: levelColor(dbToLevel(v)), transform: `scale(${0.4 + Math.min(1, Math.max(0, (v - 20) / 70)) * 0.6})` }"
        />
      </div>
    </section>

    <!-- Rechte Seite / unten: Steuerung & Ergebnis -->
    <section class="measure-page__panel">
      <q-card flat class="qs-card q-pa-md q-pa-sm-lg">
        <!-- Kurz- oder Dauermessung -->
        <q-btn-toggle
          v-model="mode"
          spread no-caps unelevated
          class="mode-toggle q-mb-lg"
          toggle-color="primary"
          :disable="busy || Boolean(monitor.summary)"
          :options="[
            { value: 'short', label: 'Kurzmessung', icon: 'timer', attrs: { 'data-test': 'mode-short' } },
            { value: 'long', label: 'Dauermessung', icon: 'all_inclusive', attrs: { 'data-test': 'mode-long' } }
          ]"
        />

        <div class="qs-overline q-mb-sm">Lernort</div>
        <div class="row items-start no-wrap q-gutter-x-sm">
          <q-select
            v-model="spotId"
            class="col"
            outlined
            emit-value map-options
            :options="spotOptions"
            :disable="busy || Boolean(monitor.summary)"
            label="Wo bist du gerade?"
            data-test="spot-select"
          >
            <template #option="{ itemProps, opt }">
              <q-item v-bind="itemProps">
                <q-item-section avatar><q-icon :name="opt.icon" /></q-item-section>
                <q-item-section>{{ opt.label }}</q-item-section>
              </q-item>
            </template>
            <template #no-option>
              <q-item><q-item-section class="text-muted">Noch keine Lernorte</q-item-section></q-item>
            </template>
          </q-select>
          <q-btn
            outline color="primary" icon="add" class="new-spot-btn"
            :disable="busy || Boolean(monitor.summary)"
            aria-label="Neuen Lernort anlegen"
            data-test="measure-new-spot"
            @click="newSpot"
          >
            <q-tooltip>Neuen Lernort anlegen</q-tooltip>
          </q-btn>
        </div>

        <!-- Standort-Status -->
        <div v-if="settings.autoLocation && (phase !== 'idle' || monitor.running)" class="row items-center text-caption text-muted q-mt-sm no-wrap">
          <q-spinner v-if="geo.loading.value" size="14px" class="q-mr-xs" />
          <q-icon v-else :name="locationOk ? 'place' : 'location_off'" size="16px" class="q-mr-xs" />
          <span class="ellipsis">
            {{ geo.loading.value ? 'Standort wird ermittelt …'
              : locationOk ? 'Standort erfasst'
                : (geo.error.value || 'Kein Standort') }}
          </span>
        </div>

        <!-- ======================= Kurzmessung ======================= -->
        <template v-if="!isLong">
          <div v-if="phase !== 'done'" class="q-mt-lg">
            <q-btn
              v-if="phase === 'idle'"
              unelevated no-caps size="lg" color="primary" icon="graphic_eq"
              class="full-width measure-btn"
              :label="`Messen (${settings.durationSec} s)`"
              :disable="!spotId"
              data-test="start-measure"
              @click="start"
            />
            <q-btn
              v-else
              outline no-caps size="lg" color="primary" icon="stop"
              class="full-width measure-btn"
              label="Abbrechen"
              @click="cancel"
            />
            <p class="text-caption text-muted q-mt-md q-mb-none">
              <q-icon name="lock" size="14px" /> Es wird nur der Lärmpegel ausgewertet – keine Tonaufnahme.
            </p>
            <p v-if="meter.error.value" class="text-negative text-body2 q-mt-sm q-mb-none" role="alert">{{ meter.error.value }}</p>
          </div>

          <!-- Ergebnis -->
          <div v-else class="q-mt-lg" data-test="result">
            <div class="result-grid">
              <div>
                <div class="qs-overline">Durchschnitt</div>
                <div class="qs-number result-value" data-test="result-avg">{{ formatDb(result.avgDb) }}<small> dB</small></div>
              </div>
              <div>
                <div class="qs-overline">Spitze</div>
                <div class="qs-number result-value">{{ formatDb(result.peakDb) }}<small> dB</small></div>
              </div>
              <div>
                <div class="qs-overline">Ruhe-Stufe</div>
                <div class="row items-center no-wrap q-mt-xs">
                  <span class="qs-dot q-mr-sm" :style="{ background: levelColor(resultLevel), width: '14px', height: '14px' }" />
                  <span class="text-subtitle1 text-weight-medium">{{ resultLevel }}/5</span>
                </div>
              </div>
            </div>

            <div class="qs-overline q-mt-lg q-mb-xs">Wie gut kannst du hier lernen?</div>
            <q-rating v-model="rating" size="32px" color="accent" icon="star_border" icon-selected="star" :max="5" data-test="rating" />

            <q-input v-model="note" class="q-mt-md" outlined autogrow label="Notiz (optional)" maxlength="1000" data-test="measure-note">
              <template #append>
                <dictate-button @text="t => note = note ? `${note} ${t}` : t" />
              </template>
            </q-input>

            <div class="row q-col-gutter-sm q-mt-md">
              <div class="col-6">
                <q-btn outline no-caps color="primary" class="full-width" icon="refresh" label="Verwerfen" @click="reset" />
              </div>
              <div class="col-6">
                <q-btn unelevated no-caps color="primary" class="full-width" icon="check" label="Speichern" :loading="saving" data-test="save-measure" @click="save" />
              </div>
            </div>
          </div>
        </template>

        <!-- ======================= Dauermessung ======================= -->
        <template v-else>
          <!-- läuft -->
          <div v-if="monitor.running || monitor.stopping" class="q-mt-lg" data-test="long-running">
            <div class="result-grid">
              <div>
                <div class="qs-overline">Dauer</div>
                <div class="qs-number result-value result-value--sm" data-test="long-elapsed">{{ formatClock(monitor.elapsedSec) }}</div>
              </div>
              <div>
                <div class="qs-overline">Ø bisher</div>
                <div class="qs-number result-value result-value--sm">{{ formatDb(monitor.avgDb) }}<small> dB</small></div>
              </div>
              <div>
                <div class="qs-overline">Spitze</div>
                <div class="qs-number result-value result-value--sm">{{ formatDb(monitor.peakDb) }}<small> dB</small></div>
              </div>
            </div>

            <div class="long-info q-mt-md">
              <div class="row items-center no-wrap">
                <q-icon name="save" size="18px" color="primary" class="q-mr-sm" />
                <span data-test="long-blocks">
                  {{ monitor.blocksSaved }} {{ monitor.blocksSaved === 1 ? 'Eintrag' : 'Einträge' }} gespeichert
                </span>
              </div>
              <div class="row items-center no-wrap q-mt-xs text-muted">
                <q-icon name="schedule" size="18px" class="q-mr-sm" />
                <span>Nächster Eintrag um {{ formatTime(new Date(monitor.nextSaveAt).toISOString()) }}</span>
              </div>
              <div class="row items-center no-wrap q-mt-xs text-muted">
                <q-icon name="timer_off" size="18px" class="q-mr-sm" />
                <span>{{ monitor.autoStopMin ? `Endet automatisch nach ${limitLabel}` : 'Läuft, bis du sie beendest' }}</span>
              </div>
            </div>

            <q-btn
              unelevated no-caps size="lg" color="primary" icon="stop"
              class="full-width measure-btn q-mt-lg"
              label="Beenden & speichern"
              :loading="monitor.stopping"
              data-test="stop-long"
              @click="monitor.stop()"
            />
            <p class="text-caption text-muted q-mt-md q-mb-none">
              <q-icon name="info" size="14px" /> Du kannst die App weiter benutzen – die Messung läuft nebenbei.
              Lass QuietSpot dabei geöffnet.
            </p>
          </div>

          <!-- fertig -->
          <div v-else-if="monitor.summary" class="q-mt-lg" data-test="long-summary">
            <div class="result-grid">
              <div>
                <div class="qs-overline">Durchschnitt</div>
                <div class="qs-number result-value" data-test="long-avg">{{ formatDb(monitor.summary.avgDb) }}<small> dB</small></div>
              </div>
              <div>
                <div class="qs-overline">Spitze</div>
                <div class="qs-number result-value">{{ formatDb(monitor.summary.peakDb) }}<small> dB</small></div>
              </div>
              <div>
                <div class="qs-overline">Dauer</div>
                <div class="qs-number result-value result-value--sm q-mt-sm">{{ formatDuration(monitor.summary.durationSec) }}</div>
              </div>
            </div>

            <template v-if="monitor.summary.blocks">
              <div class="long-info q-mt-md">
                <q-icon name="check_circle" color="primary" size="18px" class="q-mr-xs" />
                {{ monitor.summary.blocks }} {{ monitor.summary.blocks === 1 ? 'Eintrag' : 'Einträge' }} gespeichert
                ({{ formatTime(new Date(monitor.summary.startedAt).toISOString()) }}–{{ formatTime(new Date(monitor.summary.endedAt).toISOString()) }} Uhr,
                aufgeteilt in {{ blockMinutes() }}-Minuten-Abschnitte für die Tageszeit-Statistik).
              </div>

              <div class="qs-overline q-mt-lg q-mb-xs">Wie gut konntest du hier lernen?</div>
              <q-rating v-model="rating" size="32px" color="accent" icon="star_border" icon-selected="star" :max="5" data-test="long-rating" />

              <q-input v-model="note" class="q-mt-md" outlined autogrow label="Notiz (optional)" maxlength="1000" data-test="long-note">
                <template #append>
                  <dictate-button @text="t => note = note ? `${note} ${t}` : t" />
                </template>
              </q-input>

              <div class="row q-col-gutter-sm q-mt-md">
                <div class="col-6">
                  <q-btn outline no-caps color="negative" class="full-width" icon="delete_outline" label="Verwerfen" data-test="discard-long" @click="discardLong" />
                </div>
                <div class="col-6">
                  <q-btn unelevated no-caps color="primary" class="full-width" icon="check" label="Fertig" :loading="saving" data-test="finish-long" @click="finishLong" />
                </div>
              </div>
            </template>

            <template v-else>
              <p class="text-body2 q-mt-md">
                Die Messung war zu kurz – es wurde nichts gespeichert. Ein Eintrag braucht mindestens 1 Minute.
              </p>
              <q-btn unelevated no-caps color="primary" class="full-width" label="OK" @click="monitor.summary = null" />
            </template>
          </div>

          <!-- bereit -->
          <div v-else class="q-mt-lg">
            <div class="qs-overline q-mb-sm">Automatisch beenden nach</div>
            <div class="row q-gutter-xs">
              <q-chip
                v-for="opt in AUTO_STOP_OPTIONS"
                :key="opt.value"
                clickable
                :outline="monitor.autoStopMin !== opt.value"
                :class="{ 'qs-chip-off': monitor.autoStopMin !== opt.value }"
                :color="monitor.autoStopMin === opt.value ? 'primary' : undefined"
                :text-color="monitor.autoStopMin === opt.value ? 'white' : undefined"
                :data-test="`limit-${opt.value}`"
                @click="monitor.setLimit(opt.value)"
              >
                {{ opt.label }}
              </q-chip>
            </div>

            <q-btn
              unelevated no-caps size="lg" color="primary" icon="all_inclusive"
              class="full-width measure-btn q-mt-lg"
              label="Dauermessung starten"
              :disable="!spotId"
              :loading="monitor.starting"
              data-test="start-long"
              @click="startLong"
            />
            <p class="text-caption text-muted q-mt-md q-mb-none">
              <q-icon name="lock" size="14px" /> Misst nebenbei, solange du lernst. Alle {{ blockMinutes() }} Minuten wird
              automatisch ein Eintrag mit Uhrzeit gespeichert. Es wird nur der Pegel ausgewertet – keine Tonaufnahme.
            </p>
            <p v-if="monitor.error" class="text-negative text-body2 q-mt-sm q-mb-none" role="alert">{{ monitor.error }}</p>
          </div>
        </template>
      </q-card>
    </section>
  </q-page>
</template>

<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import { useQuasar } from 'quasar'
import { useRoute, useRouter } from 'vue-router'
import LevelCircle from '@/components/LevelCircle.vue'
import DictateButton from '@/components/DictateButton.vue'
import SpotFormDialog from '@/components/SpotFormDialog.vue'
import { useSpotsStore } from '@/stores/spots.js'
import { useSettingsStore } from '@/stores/settings.js'
import { useMonitorStore, AUTO_STOP_OPTIONS, blockMinutes } from '@/stores/monitor.js'
import { useSoundMeter } from '@/composables/useSoundMeter.js'
import { useGeolocation } from '@/composables/useGeolocation.js'
import { dbToLevel, levelColor, LEVELS } from '@/utils/levels.js'
import { categoryOf } from '@/utils/categories.js'
import { formatDb, formatTime, formatClock, formatDuration } from '@/utils/format.js'
import { vibrate, vibrateForLevel, speak } from '@/services/feedback.js'
import { showLocalNotification } from '@/services/notifications.js'

const $q = useQuasar()
const route = useRoute()
const router = useRouter()
const store = useSpotsStore()
const settings = useSettingsStore()
const monitor = useMonitorStore()
const meter = useSoundMeter()
const geo = useGeolocation()

const phase = ref('idle') // Kurzmessung: idle | measuring | done
const result = ref(null)
const rating = ref(0)
const note = ref('')
const saving = ref(false)
const spotId = ref(monitor.running ? monitor.spotId : (route.query.spot || localStorage.getItem('qs-last-spot') || null))

// Modus merken; läuft eine Dauermessung, wird sie immer angezeigt
const mode = ref(monitor.running || monitor.summary ? 'long' : (localStorage.getItem('qs-measure-mode') || 'short'))
watch(mode, m => localStorage.setItem('qs-measure-mode', m))
const isLong = computed(() => mode.value === 'long')
const busy = computed(() => phase.value === 'measuring' || monitor.running || monitor.starting || monitor.stopping)

// Ungültige (z. B. gelöschte) Auswahl zurücksetzen, sobald Daten geladen sind
watch(() => store.spots.length, () => {
  if (spotId.value && !store.byId(spotId.value)) spotId.value = store.spots[0]?.id || null
  if (!spotId.value && store.spots.length) spotId.value = store.spots[0].id
}, { immediate: true })
watch(spotId, id => id && localStorage.setItem('qs-last-spot', id))

const spotOptions = computed(() => store.spots.map(s => ({ value: s.id, label: s.name, icon: categoryOf(s.category).icon })))

const wide = computed(() => $q.screen.width > $q.screen.height && $q.screen.width >= 600)
const circleSize = computed(() => {
  const w = $q.screen.width
  const h = $q.screen.height
  if (wide.value) return Math.round(Math.min(h * 0.55, w * 0.3, 320))
  return Math.round(Math.min(w * 0.62, h * 0.34, 300))
})

const limitLabel = computed(() => AUTO_STOP_OPTIONS.find(o => o.value === monitor.autoStopMin)?.label || '')
const locationOk = computed(() => Boolean(isLong.value ? monitor.position : geo.position.value))

/* ---- Anzeige (beide Modi) ---- */
const displayDb = computed(() => {
  if (isLong.value) return monitor.running ? monitor.current : monitor.summary?.avgDb ?? null
  return phase.value === 'done' ? result.value.avgDb : meter.current.value
})
const circleProgress = computed(() => {
  if (isLong.value) return monitor.running ? monitor.limitProgress : monitor.summary ? 1 : null
  return phase.value === 'idle' ? null : phase.value === 'done' ? 1 : meter.elapsed.value / settings.durationSec
})
const live = computed(() => (isLong.value ? monitor.running : phase.value === 'measuring'))
const liveLevel = computed(() => dbToLevel(displayDb.value))
const resultLevel = computed(() => result.value ? dbToLevel(result.value.avgDb) : null)
const profile = computed(() => {
  if (isLong.value) return monitor.running || monitor.summary ? monitor.timeline : []
  return result.value?.profile || []
})

const statusTitle = computed(() => {
  if (isLong.value) {
    if (monitor.running) return liveLevel.value ? LEVELS[liveLevel.value].label : 'Hört zu …'
    if (monitor.summary?.level) return LEVELS[monitor.summary.level].label
    return 'Dauermessung'
  }
  if (phase.value === 'idle') return 'Bereit zum Messen'
  if (phase.value === 'measuring') return liveLevel.value ? LEVELS[liveLevel.value].label : 'Hört zu …'
  return LEVELS[resultLevel.value].label
})

const statusText = computed(() => {
  if (isLong.value) {
    if (monitor.running) return `Läuft seit ${formatClock(monitor.elapsedSec)}`
    if (monitor.summary) return `${formatDuration(monitor.summary.durationSec)} gemessen`
    return 'Handy hinlegen, lernen – QuietSpot misst nebenbei.'
  }
  if (phase.value === 'idle') return 'Leg das Handy ruhig hin und tippe auf „Messen“.'
  if (phase.value === 'measuring') return `Noch ${Math.max(0, Math.ceil(settings.durationSec - meter.elapsed.value))} s …`
  return LEVELS[resultLevel.value].hint
})

/* ---- Bildschirm während der Kurzmessung wach halten ---- */
let wakeLock = null
async function keepAwake (on) {
  try {
    if (on && 'wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen')
    else { await wakeLock?.release(); wakeLock = null }
  } catch { /* nicht unterstützt */ }
}
onBeforeUnmount(() => keepAwake(false))

/* ---- Kurzmessung ---- */
async function start () {
  result.value = null
  rating.value = 0
  note.value = ''
  phase.value = 'measuring'
  vibrate('start')
  keepAwake(true)

  if (settings.autoLocation) geo.locate()

  const res = await meter.measure({ durationSec: settings.durationSec, calibration: settings.calibration })
  keepAwake(false)

  if (!res) {
    phase.value = 'idle'
    return
  }

  result.value = res
  phase.value = 'done'
  const level = dbToLevel(res.avgDb)

  // Outputs: Vibration je nach Ergebnis + Sprachausgabe
  vibrateForLevel(level)
  speak(`${Math.round(res.avgDb)} Dezibel. ${LEVELS[level].label}.`)

  // App im Hintergrund? -> lokale Benachrichtigung
  if (document.hidden && settings.backgroundNotify) {
    const spot = store.byId(spotId.value)
    showLocalNotification('Messung fertig', {
      body: `${spot?.name || 'Lernort'}: ${Math.round(res.avgDb)} dB – ${LEVELS[level].label}. Tippe zum Speichern.`,
      tag: 'measurement-done',
      url: '/#/messen',
      vibrate: level >= 4 ? [80, 60, 80] : [300, 100, 300]
    })
  }
}

function cancel () {
  meter.cancel()
  keepAwake(false)
  phase.value = 'idle'
}

function reset () {
  result.value = null
  phase.value = 'idle'
}

function newSpot () {
  $q.dialog({ component: SpotFormDialog }).onOk(async (data) => {
    const spot = await store.addSpot(data)
    spotId.value = spot.id
  })
}

async function save () {
  if (!result.value || !spotId.value) return
  saving.value = true
  try {
    const pos = geo.position.value
    await store.addMeasurement({
      spotId: spotId.value,
      avgDb: result.value.avgDb,
      peakDb: result.value.peakDb,
      level: resultLevel.value,
      profile: result.value.profile,
      durationSec: result.value.durationSec,
      rating: rating.value,
      note: note.value.trim(),
      lat: pos?.lat ?? null,
      lng: pos?.lng ?? null
    })
    vibrate('saved')
    $q.notify({ message: 'Messung gespeichert', icon: 'check_circle', color: 'primary' })
    router.push({ name: 'spot', params: { id: spotId.value } })
  } finally {
    saving.value = false
  }
}

/* ---- Dauermessung (läuft im Store weiter, auch wenn man die Seite wechselt) ---- */
async function startLong () {
  rating.value = 0
  note.value = ''
  const ok = await monitor.start({ spotId: spotId.value })
  if (ok && settings.autoLocation) {
    geo.locate().then(pos => { if (pos && monitor.running) monitor.setPosition(pos) })
  }
}

async function finishLong () {
  const id = monitor.summary.spotId
  saving.value = true
  try {
    await monitor.finish({ rating: rating.value, note: note.value.trim() })
    vibrate('saved')
    $q.notify({ message: 'Dauermessung gespeichert', icon: 'check_circle', color: 'primary' })
    router.push({ name: 'spot', params: { id } })
  } finally {
    saving.value = false
  }
}

function discardLong () {
  $q.dialog({
    title: 'Dauermessung verwerfen?',
    message: `Alle ${monitor.summary.blocks} gespeicherten Einträge dieser Messung werden gelöscht.`,
    cancel: { flat: true, noCaps: true, label: 'Abbrechen', color: 'primary' },
    ok: { unelevated: true, noCaps: true, label: 'Löschen', color: 'negative' }
  }).onOk(async () => {
    await monitor.discard()
    vibrate('deleted')
  })
}
</script>

<style lang="scss" scoped>
.measure-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 640px;

  &__meter { padding: 8px 0; }

  &--wide {
    flex-direction: row;
    align-items: center;
    max-width: 1100px;
    gap: 32px;

    .measure-page__meter { flex: 1 1 45%; }
    .measure-page__panel { flex: 1 1 55%; max-width: 520px; }
  }
}

.mode-toggle {
  border: 1px solid var(--qs-border);
  border-radius: 14px;
  overflow: hidden;

  :deep(.q-btn) { min-height: 44px; }
}

.new-spot-btn { height: 56px; width: 56px; }
.measure-btn { min-height: 56px; border-radius: 16px; }

.profile {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
  justify-content: center;
  max-width: 320px;

  &__dot {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    opacity: .8;
  }

  &--small {
    gap: 3px;
    .profile__dot { width: 9px; height: 9px; }
  }
}

.result-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.result-value {
  font-size: 2.2rem;
  margin-top: 4px;

  &--sm { font-size: 1.5rem; }

  small { font-size: .9rem; color: var(--qs-text-muted); font-weight: 600; }
}

.long-info {
  background: var(--qs-surface-2);
  border-radius: 12px;
  padding: 10px 12px;
  font-size: .9rem;
}
</style>
