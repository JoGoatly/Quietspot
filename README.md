<div align="center">

<img src="branding/logo.svg" alt="QuietSpot Logo" width="112">

# QuietSpot

**Finde den ruhigsten Ort zum Lernen.**

Eine Progressive Web App, die mit dem Handy-Mikrofon den Lärmpegel misst und daraus
eine persönliche Rangliste deiner Lernorte macht – auch offline.

![Quasar](https://img.shields.io/badge/Quasar-2-1976D2?logo=quasar&logoColor=white)
![Vue](https://img.shields.io/badge/Vue-3-4FC08D?logo=vuedotjs&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-installierbar-4F7A58)
![Workbox](https://img.shields.io/badge/Workbox-7-FF6F00)
![Playwright](https://img.shields.io/badge/E2E-Playwright-2EAD33?logo=playwright&logoColor=white)

</div>

<p align="center">
  <img src="docs/screenshots/lernorte-desktop.png" alt="Liste der Lernorte am Desktop" width="100%">
</p>

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/detail-handy.png" alt="Detailseite eines Lernorts"></td>
    <td width="33%"><img src="docs/screenshots/messen-handy-dunkel.png" alt="Ergebnis einer Kurzmessung im Dark Mode"></td>
    <td width="33%"><img src="docs/screenshots/dauermessung-handy-dunkel.png" alt="Laufende Dauermessung im Dark Mode"></td>
  </tr>
  <tr>
    <td align="center"><sub>Lernort mit Tageszeit-Statistik</sub></td>
    <td align="center"><sub>Ergebnis einer Kurzmessung</sub></td>
    <td align="center"><sub>Dauermessung läuft nebenbei</sub></td>
  </tr>
</table>

<sub>Screenshots mit Testdaten; die Bilder der Lernorte sind gezeichnete Platzhalter.</sub>

---

## Inhalt

- [Die Idee](#die-idee)
- [Funktionen](#funktionen)
- [Schnellstart](#schnellstart)
- [Am Handy testen](#am-handy-testen)
- [Tests](#tests)
- [Technik](#technik)
- [Offline-Konzept](#offline-konzept)
- [REST-API](#rest-api)
- [Projektstruktur](#projektstruktur)
- [Design](#design)
- [Anforderungen im Überblick](#anforderungen-im-überblick)
- [Datenschutz](#datenschutz)

## Die Idee

Man setzt sich zum Lernen in die Bibliothek oder ein Café – und merkt erst nach ein paar
Minuten, dass es dort viel zu laut ist. Ob ein Ort ruhig ist, hängt außerdem stark von der
Uhrzeit ab.

QuietSpot misst den Umgebungslärm mit dem Mikrofon, rechnet ihn in einen ungefähren
dB-Wert um und ordnet ihn einer **Ruhe-Stufe** von *sehr ruhig* bis *laut* zu. Jede Messung
wird mit Ort, Uhrzeit, Bewertung und Notiz gespeichert. So entsteht mit der Zeit eine
Rangliste der Lernorte – und man sieht, zu welcher Tageszeit ein Ort am ruhigsten ist.

## Funktionen

**Messen**
- **Kurzmessung** (5–30 s, Standard 15 s) mit Live-Anzeige als weicher Kreis
- **Dauermessung** für lange Lernsessions: misst nebenbei und speichert automatisch alle
  15 Minuten einen Eintrag mit echter Uhrzeit – auch wenn man in der App weiternavigiert
- Durchschnitt (energetischer Mittelwert, Leq), Spitzenpegel, Verlauf und Ruhe-Stufe 1–5
- Kalibrierung für unterschiedlich empfindliche Handy-Mikrofone

**Lernorte**
- Anlegen, bearbeiten, löschen, als Favorit markieren
- Kategorien (Bibliothek, Café, Schule, Zuhause, Sonstiges), Suche, Filter und Sortierung
- Foto aufnehmen (Kamera) und auf den Server hochladen
- Notizen per Spracheingabe diktieren
- Statistik pro Ort: Ø-Lautstärke, ruhigste Tageszeit, Bewertung, Rangliste
- Karte aller Orte mit farbigen Punkten nach Lautstärke

**App**
- Installierbar, funktioniert offline, synchronisiert Änderungen automatisch
- Responsives Layout: Tab-Leiste und Burger-Menü am Handy, Icon-Leiste im Querformat,
  feste Seitenleiste am Desktop
- Hell- und Dunkelmodus (automatisch oder manuell)
- Vibration mit unterschiedlichen Mustern und Sprachausgabe des Ergebnisses
- Lokale Benachrichtigungen im Hintergrund und Push-Nachrichten zwischen Geräten
- Update-Hinweis, wenn eine neue Version bereitsteht

## Schnellstart

Voraussetzung: [Node.js](https://nodejs.org) 22.12 oder neuer.

```bash
npm install
npm install --prefix src-pwa   # Workbox für den Service Worker
npm run build                  # baut die PWA nach dist/pwa
npm run server                 # REST-Server + PWA auf http://localhost:3000
```

Für die Entwicklung mit Hot Reload in zwei Terminals:

```bash
npm run server   # REST-API auf Port 3000
npm run dev      # Quasar-Dev-Server auf http://localhost:9000 (leitet /api weiter)
```

| Skript | Zweck |
|---|---|
| `npm run dev` | Dev-Server mit Hot Reload (PWA-Modus) |
| `npm run build` | Produktions-Build nach `dist/pwa` |
| `npm run server` | REST-Server, liefert auch die gebaute PWA aus |
| `npm start` | Build und Server in einem Schritt |
| `npm run icons` | alle App-Icons aus `branding/logo.svg` erzeugen |
| `npm run test:e2e` | End-to-End-Tests mit Playwright |

Umgebungsvariablen des Servers: `PORT` (Standard `3000`) und `DATA_DIR` (Standard `server/data`).

> **Hinweis für Windows:** `src-pwa/package.json` ersetzt Rollup per `overrides` durch
> `@rollup/wasm-node`. Das ist nötig, wenn Windows-Sicherheitsrichtlinien native
> `.node`-Dateien blockieren.

## Am Handy testen

Mikrofon, Service Worker und Installation brauchen **HTTPS** (Ausnahme: `localhost`).
Am schnellsten geht es mit einem Tunnel, zum Beispiel
[Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/do-more-with-tunnels/trycloudflare/):

```bash
npm run server
cloudflared tunnel --url http://localhost:3000
```

Die angezeigte `https://…trycloudflare.com`-Adresse am Handy öffnen und installieren:

- **Android (Chrome):** Menü ⋮ → *App installieren*
- **iPhone (Safari):** Teilen → *Zum Home-Bildschirm*

Die Adresse ändert sich bei jedem Neustart des Tunnels. Für einen dauerhaften Betrieb eignet
sich jeder Node-Host mit beschreibbarem Speicher für `DATA_DIR`.

## Tests

Die End-to-End-Tests starten einen eigenen Server mit leerer Datenbank (Port 3123) und
nutzen ein simuliertes Mikrofon – es wird also echt gemessen, ohne Hardware.

```bash
npm run build
npm run test:e2e
```

Standardmäßig wird der installierte **Microsoft Edge** verwendet. Mit einem anderen Browser:
`npx playwright install chromium` und dann `PW_CHANNEL=chromium npm run test:e2e`.

| Test | prüft |
|---|---|
| PWA | Manifest, alle Icons, aktiver Service Worker, Workbox-Precache |
| CRUD | Lernort anlegen, bearbeiten, löschen – nach Reload und am Server |
| Sensor | Messung mit Mikrofon und GPS speichern, bearbeiten, löschen |
| Dauermessung | läuft beim Navigieren weiter, speichert mehrere Abschnitte mit Uhrzeit |
| Offline | Anlegen und Löschen ohne Netz, Reload aus dem Cache, Sync danach |
| Responsive | Layoutwechsel zwischen Handy hoch, Handy quer und Desktop |

## Technik

| Bereich | Umsetzung |
|---|---|
| Frontend | [Quasar 2](https://quasar.dev) mit Vue 3, Vue Router, Pinia |
| Service Worker | eigener Worker mit Workbox (`InjectManifest`) |
| Lokale Daten | IndexedDB (über `idb`) und Local Storage |
| Server | Node.js mit Express 5 |
| Datenbank | NeDB (`@seald-io/nedb`) – NoSQL, MongoDB-ähnliche API, speichert in Dateien |
| Datei-Upload | multer (JPG, PNG, WebP bis 6 MB) |
| Push | Web Push mit VAPID (`web-push`) |
| Karte | Leaflet mit OpenStreetMap |
| Tests | Playwright |

### Eingesetzte Sensoren und Geräte-Funktionen

| Sensor / API | Verwendung | gespeichert |
|---|---|---|
| Mikrofon (Web Audio API, AudioWorklet) | Lärmpegel in dB, Verlauf | ja, als Zahlenwerte |
| GPS (Geolocation) | Standort der Messung und des Lernorts | ja |
| Kamera | Foto des Lernorts | ja, am Server |
| Spracherkennung | Notizen diktieren | ja, als Text |
| Vibration | Muster je nach Ergebnis | – |
| Sprachausgabe | Ergebnis vorlesen | – |
| Wake Lock | Bildschirm bleibt während der Messung an | – |

Der Pegel wird in einem **AudioWorklet** berechnet: Es wertet jedes Audio-Sample aus und
läuft in einem eigenen Thread. Dadurch bleibt die Dauermessung auch dann genau, wenn der
Browser Timer im Hintergrund drosselt.

## Offline-Konzept

Jede Änderung wird zuerst lokal gespeichert und erst danach an den Server geschickt
(*offline-first*).

```mermaid
flowchart LR
  A[Änderung in der App] --> B[(IndexedDB)]
  A --> C{Outbox}
  C -->|Anlegen / Ändern| D[(IndexedDB-Outbox)]
  C -->|Löschen| E[(Local Storage)]
  D --> F[Sync bei Verbindung]
  E --> F
  F --> G[REST-Server + NeDB]
```

- **Lesen offline:** Der Service Worker liefert die App aus dem Precache. API-Antworten
  werden mit *NetworkFirst* zwischengespeichert, Fotos mit *CacheFirst*,
  Kartenkacheln mit *StaleWhileRevalidate*.
- **Schreiben offline:** Anlegen, Ändern und Löschen funktionieren ohne Netz. Offene
  Änderungen zeigt ein Hinweis in der Kopfzeile; sobald der Server wieder erreichbar ist,
  wird synchronisiert – bei App im Hintergrund mit lokaler Benachrichtigung.
- **Nur online:** Funktionen, die den Server brauchen (Foto-Upload, Push), sind offline
  deaktiviert und erklären per Tooltip, warum.
- **Dauermessung:** Der laufende Abschnitt wird regelmäßig gesichert. Wird die App
  unerwartet beendet, wird er beim nächsten Start nachgetragen.

## REST-API

| Methode | Pfad | Beschreibung |
|---|---|---|
| `GET` | `/api/health` | Server erreichbar? |
| `GET` | `/api/spots` | alle Lernorte |
| `GET` | `/api/spots/:id` | ein Lernort |
| `POST` | `/api/spots` | anlegen (idempotent über die ID vom Client) |
| `PUT` | `/api/spots/:id` | ändern |
| `DELETE` | `/api/spots/:id` | löschen, inklusive Messungen und Foto |
| `POST` | `/api/spots/:id/photo` | Foto hochladen (`multipart/form-data`, Feld `photo`) |
| `DELETE` | `/api/spots/:id/photo` | Foto entfernen |
| `GET` | `/api/measurements?spotId=` | Messungen, optional für einen Ort |
| `POST` | `/api/measurements` | Messung anlegen, Push an andere Geräte |
| `PUT` | `/api/measurements/:id` | Messung ändern |
| `DELETE` | `/api/measurements/:id` | Messung löschen |
| `GET` | `/api/push/public-key` | VAPID-Schlüssel für Push |
| `POST` | `/api/push/subscribe` | Gerät für Push anmelden |
| `POST` | `/api/push/unsubscribe` | Gerät abmelden |
| `POST` | `/api/push/test` | Test-Nachricht senden |

<details>
<summary><b>Datenmodell</b></summary>

**Lernort**

```json
{
  "id": "testort-bibliothek",
  "name": "Stadtbibliothek, 2. Stock",
  "category": "bibliothek",
  "note": "WLAN gut, Steckdosen am Fenster",
  "favorite": true,
  "lat": 48.20849,
  "lng": 16.37208,
  "photo": "/uploads/testort-bibliothek-1796295934193.jpg",
  "createdAt": "2026-12-01T08:30:00.000Z",
  "updatedAt": "2026-12-02T14:21:00.000Z"
}
```

**Messung**

```json
{
  "id": "testort-bibliothek-messung-1",
  "spotId": "testort-bibliothek",
  "createdAt": "2026-12-02T08:40:00.000Z",
  "durationSec": 15,
  "avgDb": 37.9,
  "peakDb": 46.2,
  "level": 4,
  "rating": 5,
  "note": "Vormittags fast leer",
  "lat": 48.20849,
  "lng": 16.37208,
  "profile": [37, 36, 38, 37, 39, 41, 38, 37, 36, 37, 40, 38, 37, 36, 37],
  "sessionId": null,
  "endedAt": null
}
```

`profile` ist der Pegelverlauf (ein Wert pro Sekunde, bei der Dauermessung pro 30 s).
Abschnitte einer Dauermessung teilen sich eine `sessionId`.

| Ruhe-Stufe | Bezeichnung | Pegel |
|---|---|---|
| 5 | sehr ruhig | unter 35 dB |
| 4 | ruhig | 35 bis unter 45 dB |
| 3 | mäßig | 45 bis unter 55 dB |
| 2 | unruhig | 55 bis unter 65 dB |
| 1 | laut | ab 65 dB |

</details>

## Projektstruktur

```text
├── branding/logo.svg       Logo (editierbare Arbeitsdatei)
├── public/icons/           App-Icons in allen Größen (aus dem Logo erzeugt)
├── scripts/                Icon-Generator
├── server/                 REST-Server (Express + NeDB)
├── src/
│   ├── boot/               App-Start: Online-Status, Service-Worker-Events
│   ├── components/         Pegelkreis, Karte, Dialoge …
│   ├── composables/        Mikrofon, GPS, Spracherkennung
│   ├── layouts/            responsives Hauptlayout
│   ├── pages/              Lernorte, Messen, Detail, Karte, Einstellungen
│   ├── services/           API, IndexedDB, Outbox, Benachrichtigungen
│   ├── stores/             Pinia: Lernorte, Dauermessung, Einstellungen, App
│   └── utils/              Ruhe-Stufen, Statistik, Formatierung
├── src-pwa/
│   ├── manifest.json       Web-App-Manifest
│   ├── register-sw.js      Registrierung und Update-Erkennung
│   └── sw/custom-sw.js     Service Worker (Workbox)
└── tests/                  Playwright-Tests
```

## Design

Die Stimmung der App: **fokussiert** und **entspannt** – viel Weißraum, runde Formen,
weiche Kreise statt harter Balken und große, ruhige Zahlen.

| | Farbe | Hex |
|---|---|---|
| <img src="docs/colors/4F7A58.svg" width="20" height="20" alt=""> | Salbeigrün | `#4F7A58` |
| <img src="docs/colors/8DAA91.svg" width="20" height="20" alt=""> | Salbeigrün hell | `#8DAA91` |
| <img src="docs/colors/F6F4EE.svg" width="20" height="20" alt=""> | Gebrochenes Weiß | `#F6F4EE` |
| <img src="docs/colors/2F3A44.svg" width="20" height="20" alt=""> | Schiefergrau | `#2F3A44` |
| <img src="docs/colors/9A6332.svg" width="20" height="20" alt=""> | Holzbraun (Akzent) | `#9A6332` |
| <img src="docs/colors/0E1830.svg" width="20" height="20" alt=""> | Nachtblau (Dark Mode) | `#0E1830` |

- **Schrift:** [Inter](https://fonts.google.com/specimen/Inter) – SIL Open Font License 1.1
- **Icons:** [Material Icons](https://github.com/google/material-design-icons) – Apache License 2.0
- **Logo:** ein weiches „Q“ mit Punkt in der Mitte (der Ort) und einer abklingenden
  Schallwelle. Die Arbeitsdatei liegt unter [`branding/logo.svg`](branding/logo.svg);
  `npm run icons` erzeugt daraus alle Icons für Manifest, Favicon und Apple-Geräte.

Beide Schriften werden mit der App ausgeliefert und funktionieren daher auch offline.

## Anforderungen im Überblick

<details>
<summary>Umsetzung der Kriterien aus der Aufgabenstellung</summary>

| Kriterium | Umsetzung |
|---|---|
| CRUD-Liste | Lernorte und Messungen anlegen, lesen, ändern, löschen |
| Persistente Daten | IndexedDB im Browser und NeDB am Server |
| Sensordaten gespeichert | Mikrofon-Pegel, GPS, Foto, diktierte Notiz |
| Responsive mit Layoutwechsel | Burger-Menü und Tabs ↔ Mini-Leiste ↔ Seitenleiste |
| Installierbar | Manifest mit Icons von 128 bis 512 px, maskable und monochrom |
| Service Worker | eigener Worker mit Update-Ablauf |
| Workbox | Precache für statische Dateien, Laufzeit-Caching für API, Fotos und Karte |
| Eigenes Logo und Farbschema | `branding/logo.svg`, Farben oben |
| Quasar | Quasar 2 im PWA-Modus |
| Datei-Upload | Foto des Lernorts |
| E2E-Tests | 6 Playwright-Tests |
| Eigener REST-Server mit DB | Express + NeDB |
| Workbox für REST-GET | NetworkFirst-Cache für `/api` |
| Update-Funktion | Hinweis-Banner und „Nach Updates suchen“ |
| Offline-Status | deaktivierte Buttons mit Tooltip, Hinweis in der Kopfzeile |
| IndexedDB, Offline-CUD | Outbox in IndexedDB, Sync beim Online-Gehen |
| Local Storage als Puffer | ausstehende Löschungen |
| Vibration und TTS | Muster je Ruhe-Stufe, Ergebnis vorlesen |
| Karte mit GPS-Punkten | Leaflet-Karte aller Lernorte |
| Hintergrund-Benachrichtigung | Messung bzw. Sync fertig, während die App im Hintergrund ist |
| Push-Nachrichten | neue Messungen von anderen Geräten |

</details>

## Datenschutz

- **Es wird kein Ton aufgenommen.** Aus dem Mikrofon wird nur der Pegel berechnet und als Zahl
  gespeichert.
- Der Standort wird nur gespeichert, wenn die Option in den Einstellungen aktiv ist.
- Alle Daten liegen lokal im Browser und auf dem eigenen Server. Externe Dienste werden nur
  für die Kartenkacheln (OpenStreetMap) und – falls aktiviert – für Push-Nachrichten
  (Push-Dienst des Browsers) genutzt.

## Hinweis

Die dB-Werte sind Näherungen: Handy-Mikrofone sind nicht kalibriert und filtern teils selbst.
Für den Vergleich von Orten untereinander reicht das gut; mit der Kalibrierung in den
Einstellungen lässt sich die Anzeige an das eigene Gerät anpassen.

---

<div align="center">
<sub>Schulprojekt von Johannes Grieshofer · Progressive Web Apps</sub>
</div>
