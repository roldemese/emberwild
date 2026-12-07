/**
 * Serve this folder on this machine, so the atlas can be read in a browser.
 *
 *   node chronicle-atlas/serve.mjs          the atlas at port 4319 on the loopback address
 *   CHRONICLE_PORT=4400 node chronicle-atlas/serve.mjs
 *
 * Nothing is deployed. It listens on the loopback address only, answers GET and
 * HEAD, and serves the files of this folder and nothing above it.
 */
import { createServer } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, extname, join, normalize, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const HOST = '127.0.0.1'

const TYPES = Object.freeze({
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
})

/** Each page carries its own content policy, so it holds on any static host. */
function answer(res, status, type, body, head) {
  res.writeHead(status, {
    'Content-Type': type,
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  })
  res.end(head ? undefined : body)
}

export function handle(req, res) {
  const head = req.method === 'HEAD'
  if (req.method !== 'GET' && !head) return answer(res, 405, 'text/plain; charset=utf-8', 'This server only reads.', head)
  let rel
  try {
    rel = decodeURIComponent(String(req.url || '/').split('?')[0].split('#')[0]).replace(/^\/+/, '')
  } catch {
    return answer(res, 400, 'text/plain; charset=utf-8', 'That path cannot be read.', head)
  }
  if (rel.includes('\0') || rel.split('/').includes('..')) {
    return answer(res, 404, 'text/plain; charset=utf-8', 'Not on this shelf.', head)
  }
  if (rel === '' || rel.endsWith('/')) rel += 'index.html'
  const file = normalize(join(HERE, rel))
  const type = TYPES[extname(file)]
  const hidden = rel.split('/').some((part) => part.startsWith('.'))
  if (!type || hidden || !file.startsWith(HERE + sep) || !existsSync(file) || !statSync(file).isFile()) {
    return answer(res, 404, 'text/plain; charset=utf-8', 'Not on this shelf.', head)
  }
  return answer(res, 200, type, readFileSync(file), head)
}

/** Start the server. Port 0 asks the system for any free port. */
export function startServer({ port = 4319 } = {}) {
  return new Promise((resolve, reject) => {
    const server = createServer(handle)
    server.once('error', reject)
    server.listen(port, HOST, () => {
      const address = server.address()
      resolve({ server, port: address.port, origin: `http://127.0.0.1:${address.port}` })
    })
  })
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const wanted = Number(process.env.CHRONICLE_PORT || 4319)
  startServer({ port: Number.isInteger(wanted) && wanted >= 0 ? wanted : 4319 })
    .then(({ origin }) => {
      console.log(`chronicle atlas  ${origin}/`)
      console.log(`founding folio   ${origin}/folio/founding-folio.html`)
    })
    .catch((error) => {
      console.error(error.message)
      process.exit(1)
    })
}
