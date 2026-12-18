// Startet den REST-Server mit einer leeren Test-Datenbank
import { rmSync, existsSync } from 'node:fs'

const dir = process.env.DATA_DIR || 'tests/.data'
rmSync(dir, { recursive: true, force: true })

if (!existsSync('dist/pwa/index.html')) {
  console.error('dist/pwa fehlt – bitte zuerst "npm run build" ausführen.')
  process.exit(1)
}

await import('../server/index.js')
