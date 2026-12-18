<!--
  Offline-Status-Handling: Wrapper für Aktionen, die nur online funktionieren.
  Ist die App offline, wird der Inhalt deaktiviert und ein Tooltip erklärt warum.
  Verwendung:  <online-only v-slot="{ disabled }"> <q-btn :disable="disabled" … /> </online-only>
-->
<template>
  <span class="qs-tooltip-wrap" :class="{ 'full-width': block }">
    <slot :disabled="disabled" />
    <q-tooltip v-if="disabled" anchor="top middle" self="bottom middle" :offset="[0, 6]" class="text-body2">
      <q-icon name="cloud_off" size="16px" class="q-mr-xs" />
      {{ reason || `Nur online verfügbar – ${app.offlineReason}` }}
    </q-tooltip>
  </span>
</template>

<script setup>
import { computed } from 'vue'
import { useAppStore } from '@/stores/app.js'

const props = defineProps({
  // zusätzliche Bedingung, z. B. Funktion nicht unterstützt
  unsupported: { type: Boolean, default: false },
  unsupportedText: { type: String, default: 'Wird von diesem Browser nicht unterstützt' },
  block: { type: Boolean, default: false }
})

const app = useAppStore()
const disabled = computed(() => props.unsupported || !app.online)
const reason = computed(() => (props.unsupported ? props.unsupportedText : ''))
</script>
