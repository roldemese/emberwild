import { defineConfig, type Plugin } from 'vite'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { copyReference } from '../../tools/lib/reference.mjs'

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const councilFlags = JSON.parse(fs.readFileSync(path.join(repo, 'council/flags.json'), 'utf8')) as { familiars?: boolean }

function serveFile(urlPath: string, filePath: string): Plugin {
  const mount = (middlewares: { use: (fn: (req: { url?: string }, res: { statusCode: number, setHeader: (k: string, v: string) => void, end: (b?: string | Buffer) => void }, next: () => void) => void) => void }) => {
    middlewares.use((req, res, next) => {
      const url = req.url || ''
      if (url.split('?')[0] !== urlPath) return next()
      fs.readFile(filePath, (err, data) => {
        if (err) {
          res.statusCode = 404
          res.end('not found')
          return
        }
        const types: Record<string, string> = {
          '.html': 'text/html; charset=utf-8',
          '.mjs': 'text/javascript; charset=utf-8',
        }
        res.setHeader('Content-Type', types[path.extname(filePath)] || 'application/octet-stream')
        res.end(data)
      })
    })
  }
  return {
    name: `serve-${urlPath}`,
    configureServer(server) { mount(server.middlewares) },
    configurePreviewServer(server) { mount(server.middlewares) },
  }
}

function serveDir(prefix: string, dir: string): Plugin {
  const mount = (middlewares: { use: (fn: (req: { url?: string }, res: { statusCode: number, setHeader: (k: string, v: string) => void, end: (b?: string | Buffer) => void }, next: () => void) => void) => void }) => {
    middlewares.use((req, res, next) => {
      const url = req.url || ''
      if (!url.startsWith(prefix)) return next()
      let rel = decodeURIComponent(url.slice(prefix.length).split('?')[0]).replace(/^\/+/, '')
      if (rel === '' || rel.endsWith('/')) rel += 'index.html'
      if (rel.includes('..')) return next()
      const file = path.normalize(path.join(dir, rel))
      if (!file.startsWith(dir + path.sep)) return next()
      fs.readFile(file, (err, data) => {
        if (err) {
          res.statusCode = 404
          res.end('not found')
          return
        }
        const types: Record<string, string> = {
          '.html': 'text/html; charset=utf-8',
          '.mjs': 'text/javascript; charset=utf-8',
          '.js': 'text/javascript; charset=utf-8',
          '.css': 'text/css; charset=utf-8',
          '.md': 'text/plain; charset=utf-8',
          '.json': 'application/json',
          '.gltf': 'model/gltf+json',
          '.jpg': 'image/jpeg',
          '.jpeg': 'image/jpeg',
          '.png': 'image/png',
          '.svg': 'image/svg+xml',
        }
        res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream')
        res.end(data)
      })
    })
  }
  return {
    name: `serve-${prefix}`,
    configureServer(server) { mount(server.middlewares) },
    configurePreviewServer(server) { mount(server.middlewares) },
  }
}

export default defineConfig({
  define: {
    __EMBERWILD_FAMILIARS__: JSON.stringify(councilFlags.familiars === true),
  },
  server: { port: 4317, host: '0.0.0.0', strictPort: true },
  preview: { port: 4317, host: '0.0.0.0', strictPort: true },
  build: {
    outDir: path.join(repo, 'dist'),
    emptyOutDir: true,
  },
  plugins: [
    serveDir('/content', path.join(repo, 'content')),
    serveDir('/reference', path.join(repo, 'assets/reference')),
    serveFile('/island.html', path.join(repo, 'packages/runtime/island.html')),
    serveFile('/porch.html', path.join(repo, 'packages/runtime/porch.html')),
    serveFile('/island/island-map.mjs', path.join(repo, 'gatekeeper/island-map.mjs')),
    serveFile('/island/clock.mjs', path.join(repo, 'gatekeeper/clock.mjs')),
    serveFile('/gatekeeper/clock.mjs', path.join(repo, 'gatekeeper/clock.mjs')),
    serveFile('/shared/plain-nav.mjs', path.join(repo, 'packages/shared/plain-nav.mjs')),
    serveFile('/rules/rules.mjs', path.join(repo, 'rules/rules.mjs')),
    serveDir('/welcome-book/', path.join(repo, 'welcome-book')),
    serveDir('/verifier/', path.join(repo, 'verifier')),
    serveDir('/atlas/', path.join(repo, 'atlas')),
    serveDir('/workbench/', path.join(repo, 'workbench')),
    serveDir('/village-corners/', path.join(repo, 'village-corners')),
    serveDir('/chronicle-atlas/', path.join(repo, 'chronicle-atlas')),
    serveDir('/white-house/', path.join(repo, 'white-house')),
    serveDir('/courtroom/', path.join(repo, 'courtroom')),
    serveDir('/blueprints/', path.join(repo, 'blueprints')),
    serveDir('/ember-studio/', path.join(repo, 'ember-studio')),
    serveDir('/watchtower/', path.join(repo, 'watchtower')),
    serveDir('/census-sim/', path.join(repo, 'census-sim')),
    serveDir('/harbor-showcase/', path.join(repo, 'harbor-showcase')),
    serveDir('/gatekeeper/', path.join(repo, 'gatekeeper')),
    serveDir('/hearing/', path.join(repo, 'hearing')),
    {
      name: 'copy-reference',
      closeBundle() {
        copyReference(repo, path.join(repo, 'dist'))
      },
    },
  ],
})
