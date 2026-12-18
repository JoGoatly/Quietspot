<!--
  Responsive Layout
  ─────────────────
  • Desktop / Tablet quer (≥ 1024 px):  Menü dauerhaft links als Seitenleiste, kein Burger
  • Handy quer (niedrige Höhe):          schmale Icon-Leiste links (Mini-Drawer), kein Footer
  • Handy / Tablet hoch:                 Burger-Menü + Tab-Leiste unten (Daumen-Reichweite)
-->
<template>
  <q-layout view="lHh LpR lFf">
    <q-header class="qs-header" :class="{ 'qs-header--compact': phoneLandscape }">
      <q-toolbar class="qs-toolbar">
        <q-btn
          v-if="route.meta.back"
          flat round icon="arrow_back" aria-label="Zurück"
          @click="goBack"
        />
        <q-btn
          v-else-if="mobileNav"
          flat round icon="menu" aria-label="Menü öffnen"
          data-test="burger"
          @click="drawer = !drawer"
        />

        <router-link v-if="!desktopNav || route.meta.back" to="/" class="qs-brand row items-center no-wrap" aria-label="QuietSpot Startseite">
          <img v-if="!route.meta.back" src="/logo.svg" alt="" width="30" height="30" class="q-mr-sm">
          <span class="qs-brand__title">{{ route.meta.back ? route.meta.title : 'QuietSpot' }}</span>
        </router-link>
        <div v-else class="qs-toolbar__title">{{ route.meta.title }}</div>

        <q-space />

        <!-- Laufende Dauermessung: von jeder Seite aus sichtbar -->
        <transition name="fade">
          <q-chip
            v-if="monitor.running"
            dense square clickable
            class="qs-status-chip qs-live-chip"
            data-test="long-chip"
            @click="router.push('/messen')"
          >
            <span class="qs-live-dot q-mr-sm" :style="{ background: levelColor(dbToLevel(monitor.current)) }" />
            <span class="qs-number">{{ formatClock(monitor.elapsedSec) }}</span>
            <q-tooltip>Dauermessung läuft – {{ monitor.blocksSaved }} Einträge gespeichert</q-tooltip>
          </q-chip>
        </transition>

        <transition name="fade">
          <q-chip
            v-if="!app.online"
            dense square
            class="qs-status-chip"
            icon="cloud_off"
            data-test="offline-chip"
          >
            Offline
            <q-badge v-if="spots.pending" rounded color="accent" class="q-ml-xs" :label="spots.pending" />
            <q-tooltip>{{ app.offlineReason }}. Änderungen werden lokal gespeichert und später synchronisiert.</q-tooltip>
          </q-chip>
          <q-chip v-else-if="spots.syncing || spots.pending" dense square class="qs-status-chip" icon="sync">
            {{ spots.pending ? `${spots.pending} offen` : 'Sync …' }}
          </q-chip>
        </transition>

        <q-btn
          flat round
          :icon="$q.dark.isActive ? 'light_mode' : 'dark_mode'"
          :aria-label="$q.dark.isActive ? 'Helles Design' : 'Dunkles Design'"
          @click="settings.set('darkMode', $q.dark.isActive ? 'light' : 'dark')"
        />
      </q-toolbar>
    </q-header>

    <q-drawer
      v-model="drawer"
      :behavior="desktopNav || phoneLandscape ? 'desktop' : 'mobile'"
      :mini="phoneLandscape"
      :width="264"
      :mini-width="72"
      :breakpoint="0"
      :overlay="false"
      bordered
      class="qs-drawer"
    >
      <div class="column full-height no-wrap">
        <div v-if="!phoneLandscape" class="qs-drawer__brand row items-center no-wrap">
          <img src="/logo.svg" alt="" width="40" height="40">
          <div class="q-ml-md">
            <div class="text-subtitle1 text-weight-bold">QuietSpot</div>
            <div class="text-caption text-muted">Finde deinen ruhigen Ort</div>
          </div>
        </div>

        <q-list class="q-px-sm" :class="{ 'q-pt-sm': phoneLandscape }">
          <q-item
            v-for="item in NAV"
            :key="item.to"
            :to="item.to"
            :exact="item.to === '/'"
            clickable
            class="qs-nav-item"
            active-class="qs-nav-item--active"
            :data-test="`nav-${item.name}`"
            @click="!desktopNav && !phoneLandscape && (drawer = false)"
          >
            <q-item-section avatar>
              <q-icon :name="item.icon" />
            </q-item-section>
            <q-item-section>{{ item.label }}</q-item-section>
            <q-tooltip v-if="phoneLandscape" anchor="center right" self="center left">{{ item.label }}</q-tooltip>
          </q-item>
        </q-list>

        <q-space />

        <div v-if="!phoneLandscape" class="q-pa-md">
          <q-btn
            v-if="app.installPrompt && !app.installed"
            unelevated no-caps class="full-width q-mb-sm" color="primary" icon="install_mobile"
            label="App installieren"
            @click="app.install()"
          />
          <div class="qs-sync-box text-caption">
            <div class="row items-center no-wrap">
              <span class="qs-dot q-mr-sm" :style="{ background: app.online ? 'var(--qs-level-5)' : 'var(--qs-level-2)' }" />
              <span>{{ app.online ? 'Online' : 'Offline' }}</span>
              <q-space />
              <span class="text-muted">v{{ app.version }}</span>
            </div>
            <div class="text-muted q-mt-xs">
              <template v-if="spots.pending">{{ spots.pending }} Änderung(en) warten auf Sync</template>
              <template v-else>Zuletzt synchronisiert {{ formatRelative(spots.lastSync) }}</template>
            </div>
          </div>
        </div>
      </div>
    </q-drawer>

    <q-footer v-if="showTabs" bordered class="qs-footer">
      <q-tabs
        class="qs-tabs"
        active-color="primary"
        indicator-color="transparent"
        align="justify"
        :breakpoint="0"
        no-caps
      >
        <q-route-tab
          v-for="item in NAV"
          :key="item.to"
          :to="item.to"
          :exact="item.to === '/'"
          :icon="item.icon"
          :label="item.label"
        />
      </q-tabs>
    </q-footer>

    <q-page-container>
      <router-view v-slot="{ Component }">
        <transition name="fade" mode="out-in">
          <component :is="Component" />
        </transition>
      </router-view>
    </q-page-container>

    <!-- Update der App (neuer Service Worker wartet) -->
    <transition name="fade">
      <div v-if="app.updateAvailable" class="qs-update-banner" :class="{ 'qs-update-banner--tabs': showTabs }" role="status">
        <q-icon name="system_update" size="22px" class="q-mr-sm" />
        <div class="col">Eine neue Version von QuietSpot ist verfügbar.</div>
        <q-btn unelevated no-caps color="primary" label="Aktualisieren" data-test="update-btn" @click="app.applyUpdate()" />
      </div>
    </transition>
  </q-layout>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useQuasar } from 'quasar'
import { useRoute, useRouter } from 'vue-router'
import { useAppStore } from '@/stores/app.js'
import { useSpotsStore } from '@/stores/spots.js'
import { useSettingsStore } from '@/stores/settings.js'
import { useMonitorStore } from '@/stores/monitor.js'
import { formatRelative, formatClock } from '@/utils/format.js'
import { dbToLevel, levelColor } from '@/utils/levels.js'

const NAV = [
  { name: 'spots', to: '/', icon: 'format_list_bulleted', label: 'Lernorte' },
  { name: 'measure', to: '/messen', icon: 'graphic_eq', label: 'Messen' },
  { name: 'map', to: '/karte', icon: 'map', label: 'Karte' },
  { name: 'settings', to: '/einstellungen', icon: 'tune', label: 'Einstellungen' }
]

const $q = useQuasar()
const route = useRoute()
const router = useRouter()
const app = useAppStore()
const spots = useSpotsStore()
const settings = useSettingsStore()
const monitor = useMonitorStore()

// Layout-Modi
const desktopNav = computed(() => $q.screen.width >= 1024)
const phoneLandscape = computed(() => !desktopNav.value && $q.screen.width > $q.screen.height && $q.screen.height < 560)
const mobileNav = computed(() => !desktopNav.value && !phoneLandscape.value)
const showTabs = computed(() => mobileNav.value)

const drawer = ref(desktopNav.value || phoneLandscape.value)
watch([desktopNav, phoneLandscape], ([desk, land]) => {
  drawer.value = desk || land
})

function goBack () {
  if (window.history.state?.back) router.back()
  else router.push('/')
}
</script>

<style lang="scss" scoped>
.qs-header {
  background: var(--qs-page);
  color: var(--qs-text);
  border-bottom: 1px solid var(--qs-border);
}

.qs-toolbar {
  min-height: 60px;
  padding: 0 8px 0 12px;
  gap: 4px;
}

.qs-header--compact .qs-toolbar { min-height: 48px; }

.qs-brand {
  color: inherit;
  text-decoration: none;
  min-width: 0;
  margin-left: 4px;

  &__title {
    font-size: 1.15rem;
    font-weight: 700;
    letter-spacing: -0.01em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

.qs-toolbar__title {
  font-size: 1.15rem;
  font-weight: 600;
  padding-left: 16px;
}

.qs-status-chip {
  background: var(--qs-surface-2);
  color: var(--qs-text);
  font-weight: 600;
}

.qs-live-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  animation: qs-pulse 1.6s ease-in-out infinite;
}

@keyframes qs-pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: .45; transform: scale(.75); }
}

@media (prefers-reduced-motion: reduce) {
  .qs-live-dot { animation: none; }
}

.qs-drawer__brand {
  padding: 22px 20px 18px;
}

.qs-nav-item {
  border-radius: 12px;
  margin: 2px 0;
  min-height: 48px;
  color: var(--qs-text);
  font-weight: 500;

  &--active {
    background: var(--qs-sage-soft);
    color: var(--qs-sage);
    font-weight: 700;
  }
}

.qs-sync-box {
  background: var(--qs-surface-2);
  border-radius: 12px;
  padding: 10px 12px;
}

.qs-footer {
  background: var(--qs-surface);
  color: var(--qs-text-muted);
  padding-bottom: env(safe-area-inset-bottom);
}

.qs-update-banner {
  position: fixed;
  z-index: 3000;
  left: 50%;
  bottom: 16px;
  transform: translateX(-50%);
  width: calc(100% - 32px);
  max-width: 520px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 10px 10px 16px;
  border-radius: 16px;
  background: var(--qs-surface);
  border: 1px solid var(--qs-border);
  box-shadow: 0 8px 30px rgba(0, 0, 0, .18);

  &--tabs { bottom: 76px; }
}
</style>
