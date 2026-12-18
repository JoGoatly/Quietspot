// Erzeugt alle App-Icons aus der Logo-Arbeitsdatei branding/logo.svg
//   npm run icons
//
// Ausgabe in public/:
//   icons/icon-{128,192,256,384,512}x….png          (manifest.json, "any")
//   icons/icon-maskable-{192,512}x….png             (manifest.json, "maskable" – mit Sicherheitszone)
//   icons/icon-monochrome-512x512.png               (manifest.json, "monochrome")
//   icons/badge-96x96.png                           (Notification-Badge, einfarbig/transparent)
//   icons/favicon-{16,32,96,128}x….png, favicon.ico
//   icons/apple-icon-{120,152,167,180}x….png        (iOS Homescreen, ohne Transparenz)
//   icons/safari-pinned-tab.svg, logo.svg
import sharp from 'sharp'
import pngToIco from 'png-to-ico'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = readFileSync(path.join(root, 'branding', 'logo.svg'), 'utf8')
const out = path.join(root, 'public', 'icons')
mkdirSync(out, { recursive: true })

// Varianten aus der Arbeitsdatei ableiten
const variants = {
  // Standard: abgerundetes Quadrat
  rounded: src,
  // Vollfläche (für maskable + Apple): Hintergrund ohne Rundung, Motiv auf 76 % verkleinert (Safe Zone 80 %)
  fullBleed: src
    .replace(/<rect id="background"([^>]*?)rx="\d+"/, '<rect id="background"$1rx="0"')
    .replace(/(<path id="wave"[\s\S]*<circle id="spot"[^>]*\/>)/, '<g transform="translate(256 256) scale(0.76) translate(-256 -256)">$1</g>'),
  // Einfarbig weiß auf transparent (Badge / monochrome)
  mono: src
    .replace(/<rect id="background"[^>]*\/>/, '')
    .replace(/#8DAA91/g, '#FFFFFF')
    .replace(/#F6F4EE/g, '#FFFFFF'),
  // Für Safari Pinned Tab: schwarz auf transparent
  pinned: src
    .replace(/<rect id="background"[^>]*\/>/, '')
    .replace(/#8DAA91|#F6F4EE/g, '#000000')
}

const render = (svg, size) => sharp(Buffer.from(svg), { density: 384 }).resize(size, size).png({ compressionLevel: 9 })

async function main () {
  const jobs = []
  for (const size of [128, 192, 256, 384, 512]) {
    jobs.push(render(variants.rounded, size).toFile(path.join(out, `icon-${size}x${size}.png`)))
  }
  for (const size of [192, 512]) {
    jobs.push(render(variants.fullBleed, size).toFile(path.join(out, `icon-maskable-${size}x${size}.png`)))
  }
  jobs.push(render(variants.mono, 512).toFile(path.join(out, 'icon-monochrome-512x512.png')))
  jobs.push(render(variants.mono, 96).toFile(path.join(out, 'badge-96x96.png')))

  for (const size of [16, 32, 96, 128]) {
    jobs.push(render(variants.rounded, size).toFile(path.join(out, `favicon-${size}x${size}.png`)))
  }
  for (const size of [120, 152, 167, 180]) {
    jobs.push(render(variants.fullBleed, size).flatten({ background: '#4F7A58' }).toFile(path.join(out, `apple-icon-${size}x${size}.png`)))
  }
  await Promise.all(jobs)

  const ico = await pngToIco([
    await render(variants.rounded, 16).toBuffer(),
    await render(variants.rounded, 32).toBuffer(),
    await render(variants.rounded, 48).toBuffer()
  ])
  writeFileSync(path.join(root, 'public', 'favicon.ico'), ico)

  writeFileSync(path.join(out, 'safari-pinned-tab.svg'), variants.pinned)
  writeFileSync(path.join(root, 'public', 'logo.svg'), src)

  console.log('Icons erzeugt in', out)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
