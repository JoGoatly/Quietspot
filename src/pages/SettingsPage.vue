<template>
  <q-page class="qs-container settings">
    <h1 class="qs-page-title q-mb-lg">Einstellungen</h1>

    <div class="settings__grid">
      <!-- Messung -->
      <q-card flat class="qs-card">
        <q-card-section>
          <div class="qs-overline q-mb-md">Messung</div>

          <div class="text-body2 text-weight-medium q-mb-sm">Messdauer</div>
          <q-btn-toggle
            :model-value="settings.durationSec"
            spread no-caps unelevated rounded
            toggle-color="primary"
            class="toggle"
            :options="[5, 10, 15, 30].map(v => ({ label: `${v} s`, value: v }))"
            data-test="duration"
            @update:model-value="v => settings.set('durationSec', v)"
          />

          <div class="row items-center q-mt-lg">
            <div class="text-body2 text-weight-medium">Kalibrierung</div>
            <q-space />
            <div class="text-body2 text-muted">{{ settings.calibration > 0 ? '+' : '' }}{{ settings.calibration }} dB</div>
          </div>
          <q-slider
            :model-value="settings.calibration"
            :min="-20" :max="20" :step="1"
            markers snap color="primary"
            aria-label="Kalibrierung in dB"
            @update:model-value="v => settings.set('calibration', v)"
          />
          <div class="text-caption text-muted">
            Handy-Mikrofone sind unterschiedlich empfindlich. Zeigt QuietSpot in einem sehr stillen Raum mehr als ca. 30 dB an, verringere den Wert.
          </div>
        </q-card-section>
        <q-separator inset />
        <q-item tag="label" class="q-py-md">
          <q-item-section avatar><q-icon name="place" color="primary" /></q-item-section>
          <q-item-section>
            <q-item-label>Standort mitspeichern</q-item-label>
            <q-item-label caption>GPS-Position bei jeder Messung erfassen</q-item-label>
          </q-item-section>
          <q-item-section side>
            <q-toggle :model-value="settings.autoLocation" color="primary" @update:model-value="v => settings.set('autoLocation', v)" />
          </q-item-section>
        </q-item>
      </q-card>

      <!-- Darstellung & Feedback -->
      <q-card flat class="qs-card">
        <q-card-section>
          <div class="qs-overline q-mb-md">Darstellung</div>
          <q-btn-toggle
            :model-value="settings.darkMode"
            spread no-caps unelevated rounded
            toggle-color="primary"
            class="toggle"
            :options="[
              { label: 'Automatisch', value: 'auto', icon: 'brightness_auto' },
              { label: 'Hell', value: 'light', icon: 'light_mode' },
              { label: 'Dunkel', value: 'dark', icon: 'dark_mode' }
            ]"
            @update:model-value="v => settings.set('darkMode', v)"
          />
        </q-card-section>
        <q-separator inset />
        <q-item tag="label" class="q-py-md" :disable="!vibrationSupported">
          <q-item-section avatar><q-icon name="vibration" color="primary" /></q-item-section>
          <q-item-section>
            <q-item-label>Vibration</q-item-label>
            <q-item-label caption>{{ vibrationSupported ? 'Unterschiedliche Muster für ruhig, mäßig und laut' : 'Auf diesem Gerät nicht verfügbar' }}</q-item-label>
          </q-item-section>
          <q-item-section side>
            <q-toggle :model-value="settings.vibration" :disable="!vibrationSupported" color="primary" @update:model-value="v => settings.set('vibration', v)" />
          </q-item-section>
        </q-item>
        <q-item tag="label" class="q-py-md" :disable="!speechSupported">
          <q-item-section avatar><q-icon name="record_voice_over" color="primary" /></q-item-section>
          <q-item-section>
            <q-item-label>Ergebnis vorlesen</q-item-label>
            <q-item-label caption>Sprachausgabe nach jeder Messung</q-item-label>
          </q-item-section>
          <q-item-section side>
            <div class="row no-wrap items-center">
              <q-btn flat round dense icon="play_arrow" color="primary" :disable="!speechSupported" aria-label="Sprachausgabe testen" @click.prevent="speak('38 Dezibel. Sehr ruhig.', { force: true })" />
              <q-toggle :model-value="settings.speech" :disable="!speechSupported" color="primary" @update:model-value="v => settings.set('speech', v)" />
            </div>
          </q-item-section>
        </q-item>
      </q-card>

      <!-- Benachrichtigungen -->
      <q-card flat class="qs-card">
        <q-card-section class="q-pb-none">
          <div class="qs-overline">Benachrichtigungen</div>
          <div class="text-caption text-muted q-mt-xs">Berechtigung: {{ permissionLabel }}</div>
        </q-card-section>
        <q-item class="q-py-md">
          <q-item-section avatar><q-icon name="notifications_active" color="primary" /></q-item-section>
          <q-item-section>
            <q-item-label>Push-Nachrichten</q-item-label>
            <q-item-label caption>Neue Messungen von deinen anderen Geräten</q-item-label>
          </q-item-section>
          <q-item-section side>
            <online-only :unsupported="!pushOk" unsupported-text="Push wird von diesem Browser nicht unterstützt">
              <template #default="{ disabled }">
                <q-toggle :model-value="pushOn" :disable="disabled || pushBusy" color="primary" data-test="push-toggle" @update:model-value="togglePush" />
              </template>
            </online-only>
          </q-item-section>
        </q-item>
        <q-item tag="label" class="q-py-md">
          <q-item-section avatar><q-icon name="notifications_paused" color="primary" /></q-item-section>
          <q-item-section>
            <q-item-label>Hinweise im Hintergrund</q-item-label>
            <q-item-label caption>Wenn eine Messung oder ein Sync fertig ist, während die App im Hintergrund läuft</q-item-label>
          </q-item-section>
          <q-item-section side>
            <q-toggle :model-value="settings.backgroundNotify" color="primary" @update:model-value="toggleBackground" />
          </q-item-section>
        </q-item>
        <q-card-actions class="q-px-md q-pb-md qs-stack">
          <online-only>
            <template #default="{ disabled }">
              <q-btn outline no-caps color="primary" icon="send" label="Test-Push" :disable="disabled || !pushOn" @click="testPush" />
            </template>
          </online-only>
          <q-btn outline no-caps color="primary" icon="notifications" label="Lokale Benachrichtigung" :disable="!notifOk" @click="testLocal" />
        </q-card-actions>
      </q-card>

      <!-- Daten & App -->
      <q-card flat class="qs-card">
        <q-card-section>
          <div class="qs-overline q-mb-md">Daten & Synchronisation</div>
          <div class="info-row"><span class="text-muted">Status</span>
            <span class="row items-center no-wrap">
              <span class="qs-dot q-mr-sm" :style="{ background: app.online ? 'var(--qs-level-5)' : 'var(--qs-level-2)' }" />
              {{ app.online ? 'Online' : `Offline (${app.offlineReason})` }}
            </span>
          </div>
          <div class="info-row"><span class="text-muted">Offene Änderungen</span><span data-test="pending-count">{{ store.pending }}</span></div>
          <div class="info-row"><span class="text-muted">Letzter Sync</span><span>{{ formatRelative(store.lastSync) }}</span></div>
          <div class="info-row"><span class="text-muted">Lokaler Speicher</span><span>{{ storageText }}</span></div>
        </q-card-section>
        <q-card-actions class="q-px-md q-pb-md">
          <online-only>
            <template #default="{ disabled }">
              <q-btn unelevated no-caps color="primary" icon="sync" label="Jetzt synchronisieren" :loading="store.syncing" :disable="disabled" @click="syncNow" />
            </template>
          </online-only>
        </q-card-actions>
        <q-separator inset />
        <q-card-section>
          <div class="qs-overline q-mb-md">App</div>
          <div class="info-row"><span class="text-muted">Version</span><span>{{ app.version }}</span></div>
          <div class="info-row"><span class="text-muted">Build</span><span>{{ formatDateTime(app.buildTime) }}</span></div>
          <div class="info-row"><span class="text-muted">Service Worker</span><span>{{ swStatus }}</span></div>
          <div class="info-row"><span class="text-muted">Installiert</span><span>{{ app.installed ? 'Ja' : 'Nein' }}</span></div>
        </q-card-section>
        <q-card-actions class="q-px-md q-pb-md qs-stack">
          <q-btn v-if="app.updateAvailable" unelevated no-caps color="primary" icon="system_update" label="Update installieren" @click="app.applyUpdate()" />
          <online-only v-else>
            <template #default="{ disabled }">
              <q-btn outline no-caps color="primary" icon="update" label="Nach Updates suchen" :loading="checking" :disable="disabled" @click="checkUpdate" />
            </template>
          </online-only>
          <q-btn v-if="app.installPrompt && !app.installed" outline no-caps color="primary" icon="install_mobile" label="App installieren" @click="app.install()" />
        </q-card-actions>
      </q-card>
    </div>
  </q-page>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useQuasar } from 'quasar'
import OnlineOnly from '@/components/OnlineOnly.vue'
import { useSettingsStore } from '@/stores/settings.js'
import { useAppStore } from '@/stores/app.js'
import { useSpotsStore } from '@/stores/spots.js'
import { canVibrate, canSpeak, speak, vibrate } from '@/services/feedback.js'
import {
  notificationsSupported, pushSupported, permission, requestPermission,
  currentSubscription, subscribePush, unsubscribePush, sendTestPush, showLocalNotification
} from '@/services/notifications.js'
import { formatRelative, formatDateTime } from '@/utils/format.js'

const $q = useQuasar()
const settings = useSettingsStore()
const app = useAppStore()
const store = useSpotsStore()

const vibrationSupported = canVibrate()
const speechSupported = canSpeak()
const notifOk = notificationsSupported()
const pushOk = pushSupported()

const perm = ref(permission())
const pushOn = ref(false)
const pushBusy = ref(false)
const checking = ref(false)
const storageText = ref('–')

const permissionLabel = computed(() => ({
  granted: 'erlaubt', denied: 'blockiert (in den Browser-Einstellungen ändern)', default: 'noch nicht gefragt', unsupported: 'nicht unterstützt'
}[perm.value]))

const swStatus = computed(() => app.updateAvailable ? 'Update wartet' : app.swRegistration?.active ? 'aktiv' : 'nicht aktiv')

onMounted(async () => {
  pushOn.value = Boolean(await currentSubscription())
  if (navigator.storage?.estimate) {
    const { usage = 0, quota = 0 } = await navigator.storage.estimate()
    storageText.value = `${(usage / 1024 / 1024).toFixed(1)} MB von ${(quota / 1024 / 1024 / 1024).toFixed(1)} GB`
  }
})

async function togglePush (on) {
  pushBusy.value = true
  try {
    if (on) {
      await subscribePush()
      $q.notify({ message: 'Push-Nachrichten aktiviert', icon: 'notifications_active', color: 'primary' })
    } else {
      await unsubscribePush()
    }
    pushOn.value = on
  } catch (err) {
    $q.notify({ message: err.message, icon: 'error', color: 'negative' })
  } finally {
    pushBusy.value = false
    perm.value = permission()
  }
}

async function toggleBackground (on) {
  if (on) perm.value = await requestPermission()
  settings.set('backgroundNotify', on)
}

async function testPush () {
  try {
    await sendTestPush()
    $q.notify({ message: 'Test-Push wurde gesendet', icon: 'send', color: 'primary' })
  } catch (err) {
    $q.notify({ message: err.message, icon: 'error', color: 'negative' })
  }
}

async function testLocal () {
  perm.value = await requestPermission()
  if (perm.value !== 'granted') {
    $q.notify({ message: 'Benachrichtigungen sind nicht erlaubt', color: 'negative' })
    return
  }
  $q.notify({ message: 'Benachrichtigung kommt in 5 Sekunden – wechsle ruhig in eine andere App.', icon: 'schedule', color: 'primary' })
  setTimeout(() => {
    showLocalNotification('QuietSpot', { body: 'Zeit für eine Lernpause? Miss doch gleich, wie ruhig es gerade ist.', tag: 'test-local', url: '/#/messen' })
  }, 5000)
}

async function syncNow () {
  const ok = await store.sync()
  vibrate(ok ? 'synced' : 'error')
  $q.notify(ok
    ? { message: 'Daten sind aktuell', icon: 'cloud_done', color: 'primary' }
    : { message: 'Synchronisation fehlgeschlagen', icon: 'cloud_off', color: 'negative' })
}

async function checkUpdate () {
  checking.value = true
  try {
    const found = await app.checkForUpdate()
    if (!found) $q.notify({ message: 'QuietSpot ist auf dem neuesten Stand', icon: 'check_circle', color: 'primary' })
  } finally {
    checking.value = false
  }
}
</script>

<style lang="scss" scoped>
.settings__grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 20px;

  @media (min-width: 900px) {
    grid-template-columns: 1fr 1fr;
    align-items: start;
  }
}

.toggle {
  border: 1px solid var(--qs-border);
  border-radius: 28px;
}

.info-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 6px 0;
  font-size: .9rem;

  > :last-child { text-align: right; }
}
</style>
