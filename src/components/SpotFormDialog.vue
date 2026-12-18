<!-- Lernort anlegen / bearbeiten -->
<template>
  <q-dialog ref="dialogRef" :maximized="$q.screen.xs" @hide="onDialogHide">
    <q-card class="spot-form qs-card column no-wrap" :class="{ 'spot-form--full': $q.screen.xs }">
      <q-card-section class="row items-center no-wrap q-pb-sm">
        <div class="text-h6">{{ spot ? 'Lernort bearbeiten' : 'Neuer Lernort' }}</div>
        <q-space />
        <q-btn flat round dense icon="close" aria-label="Schließen" @click="onDialogCancel" />
      </q-card-section>

      <q-form class="col column no-wrap" @submit="submit">
        <q-card-section class="col scroll q-pt-sm">
          <q-input
            v-model="form.name"
            label="Name *"
            placeholder="z. B. Stadtbibliothek, 2. Stock"
            outlined
            autofocus
            maxlength="120"
            :rules="[v => !!v?.trim() || 'Bitte einen Namen eingeben']"
            data-test="spot-name"
          />

          <div class="qs-overline q-mt-sm q-mb-sm">Kategorie</div>
          <div class="qs-stack" role="radiogroup" aria-label="Kategorie">
            <q-chip
              v-for="c in CATEGORIES"
              :key="c.value"
              clickable
              :icon="c.icon"
              :class="{ 'qs-chip-off': form.category !== c.value }"
              :color="form.category === c.value ? 'primary' : undefined"
              :text-color="form.category === c.value ? 'white' : undefined"
              role="radio"
              :aria-checked="form.category === c.value"
              :data-test="`category-${c.value}`"
              @click="form.category = c.value"
            >
              {{ c.label }}
            </q-chip>
          </div>

          <q-input
            v-model="form.note"
            class="q-mt-lg"
            label="Notiz"
            placeholder="WLAN, Steckdosen, Öffnungszeiten …"
            outlined
            autogrow
            maxlength="1000"
            data-test="spot-note"
          >
            <template #append>
              <dictate-button @text="t => form.note = form.note ? `${form.note} ${t}` : t" />
            </template>
          </q-input>

          <div class="qs-overline q-mt-lg q-mb-sm">Standort</div>
          <div class="location-box bg-surface-2 row items-center no-wrap q-pa-sm q-pl-md">
            <q-icon name="place" size="22px" :color="hasLocation ? 'primary' : 'grey-6'" />
            <div class="col q-px-sm ellipsis">
              <div v-if="hasLocation" class="text-body2">{{ formatCoords(form.lat, form.lng) }}</div>
              <div v-else class="text-body2 text-muted">Kein Standort gespeichert</div>
              <div v-if="geo.error.value" class="text-caption text-negative">{{ geo.error.value }}</div>
              <div v-else-if="accuracy" class="text-caption text-muted">Genauigkeit ± {{ accuracy }} m</div>
            </div>
            <q-btn
              v-if="hasLocation"
              flat round dense icon="close" aria-label="Standort entfernen"
              @click="form.lat = null; form.lng = null; accuracy = null"
            />
            <q-btn
              flat no-caps
              color="primary"
              icon="my_location"
              :label="$q.screen.gt.xs ? 'Aktueller Standort' : undefined"
              :loading="geo.loading.value"
              :disable="!geo.supported"
              aria-label="Aktuellen Standort übernehmen"
              @click="useLocation"
            />
          </div>

          <q-toggle v-model="form.favorite" class="q-mt-md" color="accent" icon="star" label="Als Favorit markieren" />
        </q-card-section>

        <q-separator />
        <q-card-actions align="right" class="q-pa-md">
          <q-btn flat no-caps label="Abbrechen" color="primary" @click="onDialogCancel" />
          <q-btn unelevated no-caps type="submit" color="primary" icon="check" :label="spot ? 'Speichern' : 'Anlegen'" data-test="spot-save" />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { reactive, computed, ref } from 'vue'
import { useDialogPluginComponent, useQuasar } from 'quasar'
import { CATEGORIES } from '@/utils/categories.js'
import { formatCoords } from '@/utils/format.js'
import { useGeolocation } from '@/composables/useGeolocation.js'
import DictateButton from './DictateButton.vue'

const props = defineProps({
  spot: { type: Object, default: null },
  presetName: { type: String, default: '' }
})

defineEmits([...useDialogPluginComponent.emits])

const $q = useQuasar()
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent()
const geo = useGeolocation()
const accuracy = ref(null)

const form = reactive({
  name: props.spot?.name || props.presetName,
  category: props.spot?.category || 'bibliothek',
  note: props.spot?.note || '',
  favorite: props.spot?.favorite || false,
  lat: props.spot?.lat ?? null,
  lng: props.spot?.lng ?? null
})

const hasLocation = computed(() => form.lat != null && form.lng != null)

async function useLocation () {
  const pos = await geo.locate()
  if (pos) {
    form.lat = pos.lat
    form.lng = pos.lng
    accuracy.value = pos.accuracy
  }
}

function submit () {
  onDialogOK({ ...form, name: form.name.trim() })
}
</script>

<style lang="scss" scoped>
.spot-form {
  width: 100%;
  max-width: 560px;

  &--full {
    max-width: none;
    border-radius: 0 !important;
    border: 0;
  }
}

.location-box {
  border-radius: 12px;
  min-height: 56px;
}
</style>
