/**
 * After the Vite build, copy the world files the static site fetches at runtime.
 * The result is dist/: HTML, JS, the plain path, content, and the gallery paintings.
 */
import { cpSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { copyCivic } from './civic.mjs'
import { copyReference } from './lib/reference.mjs'
import { sealGlass } from '../scripts/solstice/glass.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
if (!existsSync(join(dist, 'index.html'))) {
  console.error('dist/index.html is missing. Run the Vite build first.')
  process.exit(1)
}
cpSync(join(root, 'content'), join(dist, 'content'), { recursive: true })
copyReference(root, dist)
cpSync(join(root, 'packages', 'runtime', 'plain.html'), join(dist, 'plain.html'))
cpSync(join(root, 'packages', 'runtime', 'charter.html'), join(dist, 'charter.html'))
cpSync(join(root, 'packages', 'runtime', 'charter-v7.html'), join(dist, 'charter-v7.html'))
cpSync(join(root, 'packages', 'runtime', 'parking-lot.html'), join(dist, 'parking-lot.html'))
cpSync(join(root, 'packages', 'runtime', 'island.html'), join(dist, 'island.html'))
cpSync(join(root, 'packages', 'runtime', 'porch.html'), join(dist, 'porch.html'))
mkdirSync(join(dist, 'shared'), { recursive: true })
cpSync(join(root, 'packages', 'shared', 'plain-nav.mjs'), join(dist, 'shared', 'plain-nav.mjs'))
mkdirSync(join(dist, 'island'), { recursive: true })
cpSync(join(root, 'gatekeeper', 'island-map.mjs'), join(dist, 'island', 'island-map.mjs'))
cpSync(join(root, 'gatekeeper', 'clock.mjs'), join(dist, 'island', 'clock.mjs'))
copyCivic(root, dist)
const glass = sealGlass(dist)
if (!glass.pass) {
  const lines = [
    ...glass.hits.trackers.map((item) => `tracker: ${item}`),
    ...glass.hits.beacons.map((item) => `beacon: ${item}`),
    ...glass.hits.fetches.map((item) => `fetch: ${item}`),
    ...glass.hits.cookies.map((item) => `cookie: ${item}`),
  ]
  console.error(lines.join('\n') || 'Glass Pockets failed')
  process.exit(1)
}
console.log('dist ready: site, plain path, porch, civic pages, charter, island map, content, reference')
