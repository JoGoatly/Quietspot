// QuietSpot – End-2-End-Tests
import { test, expect } from '@playwright/test'

// Kurze Messdauer für die Tests (statt 15 s)
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('qs-settings')) {
      localStorage.setItem('qs-settings', JSON.stringify({ durationSec: 5, speech: false, darkMode: 'light' }))
    }
  })
})

const field = (page, n) => page.locator(`input[data-test=${n}], textarea[data-test=${n}], [data-test=${n}] input, [data-test=${n}] textarea`).first()

const unique = (name) => `${name} ${Date.now().toString(36)}`

async function createSpot (page, name, note = '') {
  await page.locator('[data-test=add-spot]:visible, [data-test=add-first-spot]:visible').first().click()
  await field(page, 'spot-name').fill(name)
  if (note) await field(page, 'spot-note').fill(note)
  await page.locator('[data-test=category-cafe]').click()
  await page.locator('[data-test=spot-save]').click()
  await expect(page.locator('[data-test=spot-card-name]', { hasText: name })).toBeVisible()
}

async function apiSpots (request) {
  const res = await request.get('/api/spots')
  return res.json()
}

test('PWA: Manifest, Icons und Service Worker', async ({ page, request }) => {
  await page.goto('/')
  const href = await page.locator('link[rel=manifest]').getAttribute('href')
  const manifest = await (await request.get(href)).json()

  expect(manifest.short_name).toBe('QuietSpot')
  expect(manifest.theme_color).toBe('#4F7A58')
  expect(manifest.background_color).toBe('#F6F4EE')
  expect(manifest.display).toBe('standalone')
  const sizes = manifest.icons.map(i => i.sizes)
  expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']))
  expect(manifest.icons.some(i => i.purpose === 'maskable')).toBe(true)

  for (const icon of manifest.icons) {
    const res = await request.get(icon.src)
    expect(res.status(), icon.src).toBe(200)
  }

  // Service Worker aktiv und Seite kontrolliert
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true)

  // Workbox-Precache enthält die App
  const cached = await page.evaluate(async () => {
    const names = await caches.keys()
    const precache = names.find(n => n.includes('precache'))
    return precache ? (await (await caches.open(precache)).keys()).length : 0
  })
  expect(cached).toBeGreaterThan(5)
})

test('CRUD: Lernort anlegen, bearbeiten, löschen (persistent)', async ({ page, request }) => {
  const name = unique('Stadtbibliothek')
  await page.goto('/')
  await createSpot(page, name, 'WLAN gut')

  // Persistenz: nach Reload noch da (IndexedDB + Server)
  await page.reload()
  await expect(page.locator('[data-test=spot-card-name]', { hasText: name })).toBeVisible()
  await expect.poll(async () => (await apiSpots(request)).some(s => s.name === name)).toBe(true)

  // Update
  await page.locator('[data-test=spot-card]', { hasText: name }).click()
  await expect(page.locator('[data-test=detail-name]')).toHaveText(name)
  await page.locator('[data-test=edit-spot]').click()
  await field(page, 'spot-name').fill(`${name} (2. Stock)`)
  await page.locator('[data-test=spot-save]').click()
  await expect(page.locator('[data-test=detail-name]')).toHaveText(`${name} (2. Stock)`)
  await expect.poll(async () => (await apiSpots(request)).some(s => s.name === `${name} (2. Stock)`)).toBe(true)

  // Delete
  await page.locator('[data-test=delete-spot]').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Löschen' }).click()
  await expect(page).toHaveURL(/#\/$/)
  await expect(page.locator('[data-test=spot-card-name]', { hasText: name })).toHaveCount(0)
  await expect.poll(async () => (await apiSpots(request)).some(s => s.name.startsWith(name))).toBe(false)
})

test('Sensor: Messung mit Mikrofon + GPS wird gespeichert, bearbeitet und gelöscht', async ({ page, request }) => {
  const name = unique('Café Ruhe')
  await page.goto('/')
  await createSpot(page, name)
  await page.locator('[data-test=spot-card]', { hasText: name }).click()
  await page.locator('[data-test=measure-here]').click()

  await page.locator('[data-test=start-measure]').click()
  await expect(page.locator('[data-test=result]')).toBeVisible({ timeout: 15_000 })
  const avg = Number(await page.locator('[data-test=result-avg]').innerText().then(t => t.replace(/\D+/g, '')))
  expect(avg).toBeGreaterThan(0)

  await page.locator('[data-test=rating] .q-rating__icon-container').nth(3).click()
  await field(page, 'measure-note').fill('Fake-Mikrofon Testmessung')
  await page.locator('[data-test=save-measure]').click()

  // Detailseite zeigt die Messung
  await expect(page.locator('[data-test=measurement-item]')).toHaveCount(1)
  await expect(page.locator('[data-test=measurement-item]')).toContainText('Fake-Mikrofon Testmessung')

  // Server hat Messung + GPS-Position des Ortes
  await expect.poll(async () => {
    const spot = (await apiSpots(request)).find(s => s.name === name)
    if (!spot || spot.lat == null) return false
    const ms = await (await request.get(`/api/measurements?spotId=${spot.id}`)).json()
    return ms.length === 1 && ms[0].rating === 4 && ms[0].profile.length > 0
  }).toBe(true)

  // Messung bearbeiten (Update)
  await page.locator('[data-test=edit-measurement]').click()
  await field(page, 'edit-note').fill('Bearbeitete Notiz')
  await page.locator('[data-test=edit-save]').click()
  await expect(page.locator('[data-test=measurement-item]')).toContainText('Bearbeitete Notiz')

  // Messung löschen
  await page.locator('[data-test=delete-measurement]').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Löschen' }).click()
  await expect(page.locator('[data-test=measurement-item]')).toHaveCount(0)
})

test('Dauermessung: misst nebenbei und speichert Abschnitte mit Uhrzeit', async ({ page, request }) => {
  // Abschnitte von 3 s statt 15 min, damit der Test schnell ist
  await page.addInitScript(() => localStorage.setItem('qs-debug-block-sec', '3'))
  const name = unique('Bibliothek lang')
  await page.goto('/')
  await createSpot(page, name)
  await page.locator('[data-test=spot-card]', { hasText: name }).click()
  await page.locator('[data-test=measure-here]').click()

  await page.locator('[data-test=mode-long]').click()
  await page.locator('[data-test=start-long]').click()
  await expect(page.locator('[data-test=long-running]')).toBeVisible()

  // Messung läuft weiter, während man in der App woanders hin navigiert
  await page.locator('[data-test=nav-spots]').click()
  await expect(page.locator('[data-test=long-chip]')).toBeVisible()
  await page.waitForTimeout(7000)
  await page.locator('[data-test=long-chip]').click()
  await expect(page.locator('[data-test=long-blocks]')).toContainText(/[2-9] Einträge/, { timeout: 5000 })

  await page.locator('[data-test=stop-long]').click()
  await expect(page.locator('[data-test=long-summary]')).toBeVisible()
  await page.locator('[data-test=long-rating] .q-rating__icon-container').nth(4).click()
  await field(page, 'long-note').fill('Zwei Stunden gelernt')
  await page.locator('[data-test=finish-long]').click()

  // Detailseite fasst die Abschnitte zu einer Dauermessung zusammen
  await expect(page.locator('[data-test=session-item]')).toHaveCount(1)
  await expect(page.locator('[data-test=session-item]')).toContainText('Zwei Stunden gelernt')
  await expect(page.locator('[data-test=measurement-item]')).toHaveCount(0)

  // Server: mehrere Abschnitte mit gemeinsamer sessionId, eigener Uhrzeit und Bewertung
  await expect.poll(async () => {
    const spot = (await apiSpots(request)).find(s => s.name === name)
    if (!spot) return false
    const ms = await (await request.get(`/api/measurements?spotId=${spot.id}`)).json()
    const sessions = new Set(ms.map(m => m.sessionId))
    const starts = new Set(ms.map(m => m.createdAt))
    return ms.length >= 2 && sessions.size === 1 && !sessions.has(null) &&
      starts.size === ms.length && ms.every(m => m.rating === 5 && m.endedAt && m.note === 'Zwei Stunden gelernt')
  }, { timeout: 15_000 }).toBe(true)
})

test('Offline: Anlegen und Löschen werden lokal gespeichert und später synchronisiert', async ({ page, context, request }) => {
  const keep = unique('Online-Ort')
  const offlineName = unique('Offline-Ort')
  await page.goto('/')
  await createSpot(page, keep)
  await expect.poll(async () => (await apiSpots(request)).some(s => s.name === keep)).toBe(true)
  await page.evaluate(() => navigator.serviceWorker.ready)

  await context.setOffline(true)
  await expect(page.locator('[data-test=offline-chip]')).toBeVisible()

  // Offline anlegen
  await createSpot(page, offlineName)
  // Offline löschen
  await page.locator('[data-test=spot-card]', { hasText: keep }).click()
  await page.locator('[data-test=delete-spot]').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Löschen' }).click()
  await expect(page.locator('[data-test=offline-chip]')).toContainText('2')

  // Server kennt die Änderungen noch nicht
  let spots = await apiSpots(request)
  expect(spots.some(s => s.name === offlineName)).toBe(false)
  expect(spots.some(s => s.name === keep)).toBe(true)

  // Reload im Offline-Modus: App kommt aus dem Service-Worker-Cache, Daten aus IndexedDB
  await page.reload()
  await expect(page.locator('[data-test=spot-card-name]', { hasText: offlineName })).toBeVisible()
  await expect(page.locator('[data-test=spot-card-name]', { hasText: keep })).toHaveCount(0)

  // Wieder online -> Outbox wird synchronisiert
  await context.setOffline(false)
  await expect.poll(async () => {
    spots = await apiSpots(request)
    return spots.some(s => s.name === offlineName) && !spots.some(s => s.name === keep)
  }, { timeout: 20_000 }).toBe(true)
  await expect(page.locator('[data-test=offline-chip]')).toHaveCount(0)
})

test('Responsive: Layout wechselt zwischen Handy, Handy quer und Desktop', async ({ page }) => {
  // Handy hochkant: Burger + Tab-Leiste
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.locator('[data-test=burger]')).toBeVisible()
  await expect(page.locator('.q-footer .q-tabs')).toBeVisible()
  await page.locator('[data-test=burger]').click()
  await expect(page.locator('[data-test=nav-settings]')).toBeVisible()
  await page.locator('[data-test=nav-settings]').click()
  await expect(page).toHaveURL(/einstellungen/)

  // kein horizontaler Scrollbalken
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)

  // Handy quer: Mini-Seitenleiste, keine Tabs, kein Burger
  await page.setViewportSize({ width: 844, height: 390 })
  await expect(page.locator('.q-footer')).toHaveCount(0)
  await expect(page.locator('[data-test=burger]')).toHaveCount(0)
  await expect(page.locator('.q-drawer--mini')).toBeVisible()

  // Desktop: volle Seitenleiste
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(page.locator('.q-drawer--mini')).toHaveCount(0)
  await expect(page.locator('[data-test=nav-measure]')).toBeVisible()
  await expect(page.locator('[data-test=burger]')).toHaveCount(0)
})
