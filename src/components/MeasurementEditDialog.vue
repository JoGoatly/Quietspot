<!-- Messung bearbeiten: eigene Bewertung und Notiz -->
<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <q-card class="qs-card" style="width: 100%; max-width: 440px">
      <q-card-section class="row items-center no-wrap">
        <div>
          <div class="text-h6">Messung bearbeiten</div>
          <div class="text-caption text-muted">{{ formatDateTime(measurement.createdAt) }} · {{ formatDb(measurement.avgDb) }} dB</div>
        </div>
        <q-space />
        <q-btn flat round dense icon="close" aria-label="Schließen" @click="onDialogCancel" />
      </q-card-section>

      <q-card-section class="q-pt-none">
        <div class="qs-overline q-mb-xs">Deine Bewertung</div>
        <q-rating v-model="rating" size="32px" color="accent" icon="star_border" icon-selected="star" :max="5" data-test="edit-rating" />

        <q-input v-model="note" class="q-mt-lg" outlined autogrow label="Notiz" maxlength="1000" data-test="edit-note">
          <template #append>
            <dictate-button @text="t => note = note ? `${note} ${t}` : t" />
          </template>
        </q-input>
      </q-card-section>

      <q-card-actions align="right" class="q-pa-md">
        <q-btn flat no-caps color="primary" label="Abbrechen" @click="onDialogCancel" />
        <q-btn unelevated no-caps color="primary" icon="check" label="Speichern" data-test="edit-save" @click="onDialogOK({ rating, note })" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup>
import { ref } from 'vue'
import { useDialogPluginComponent } from 'quasar'
import { formatDateTime, formatDb } from '@/utils/format.js'
import DictateButton from './DictateButton.vue'

const props = defineProps({ measurement: { type: Object, required: true } })
defineEmits([...useDialogPluginComponent.emits])

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent()
const rating = ref(props.measurement.rating || 0)
const note = ref(props.measurement.note || '')
</script>
