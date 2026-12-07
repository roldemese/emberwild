import { createReadStream, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(fileURLToPath(new URL('.', import.meta.url)))
const port = Number(process.env.PORT || 4173)
const mimeTypes = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.png', 'image/png'],
  ['.svg', 'image/svg+xml; charset=utf-8'],
])

function requestPath(request) {
  const rawPath = (request.url || '/').split(/[?#]/, 1)[0]
  let decoded
  try {
    decoded = decodeURIComponent(rawPath)
  } catch {
    return null
  }
  const relativePath = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '')
  const absolutePath = resolve(root, relativePath)
  if (absolutePath !== root && !absolutePath.startsWith(`${root}${sep}`)) return null
  return absolutePath
}

const server = createServer((request, response) => {
  const path = requestPath(request)
  if (!path) {
    response.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' })
    response.end('Bad request')
    return
  }

  let filePath = path
  try {
    if (statSync(filePath).isDirectory()) filePath = resolve(filePath, 'index.html')
    if (!statSync(filePath).isFile()) throw new Error('Not a file')
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    response.end('Not found')
    return
  }

  response.writeHead(200, {
    'Cache-Control': filePath.includes(`${sep}node_modules${sep}`)
      ? 'public, max-age=86400, immutable'
      : 'no-cache',
    'Content-Type': mimeTypes.get(extname(filePath)) || 'application/octet-stream',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
  })
  createReadStream(filePath).pipe(response)
})

server.listen(port, '127.0.0.1', () => {
  const address = server.address()
  const activePort = typeof address === 'object' && address ? address.port : port
  console.log(`Emberwild Harbor is ready at http://127.0.0.1:${activePort}`)
})
