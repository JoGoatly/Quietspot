<!-- Notiz per Spracherkennung diktieren (nur online) -->
<template>
  <online-only :unsupported="!speech.supported" unsupported-text="Spracheingabe wird von diesem Browser nicht unterstützt">
    <template #default="{ disabled }">
      <q-btn
        round flat dense
        :icon="speech.listening.value ? 'graphic_eq' : 'mic'"
        :color="speech.listening.value ? 'negative' : 'primary'"
        :disable="disabled"
        :aria-label="speech.listening.value ? 'Diktat beenden' : 'Notiz diktieren'"
        @click="toggle"
      >
        <q-tooltip v-if="!disabled">{{ speech.listening.value ? 'Zuhören …' : 'Notiz diktieren' }}</q-tooltip>
      </q-btn>
    </template>
  </online-only>
</template>

<script setup>
import { watch } from 'vue'
import { useQuasar } from 'quasar'
import OnlineOnly from './OnlineOnly.vue'
import { useSpeechRecognition } from '@/composables/useSpeechRecognition.js'

const emit = defineEmits(['text'])
const $q = useQuasar()
const speech = useSpeechRecognition()

function toggle () {
  if (speech.listening.value) speech.stop()
  else speech.start(text => emit('text', text))
}

watch(speech.error, (msg) => {
  if (msg) $q.notify({ message: msg, icon: 'mic_off', color: 'negative' })
})
</script>
