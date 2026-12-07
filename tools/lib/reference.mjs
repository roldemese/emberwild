/**
 * Gallery paintings live in assets/reference.
 * The view asks for /reference/<file>, which is that folder.
 * The built copy keeps the tiled textures and a display-sized painting.
 * The large look sheets stay in the source tree. They are not requested.
 */
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'

export function paintingUrl(file) {
  const name = String(file || '').split('/').pop()
  if (!name || name.includes('..') || name.includes('\\')) throw new Error('bad painting file')
  return `/reference/${name}`
}

export function ffmpegAvailable() {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

/** Replace a JPEG with a display-sized copy when that copy is smaller. */
export function shrinkJpeg(file) {
  if (!ffmpegAvailable()) return false
  const tmp = `${file}.display.jpg`
  try {
    execFileSync('ffmpeg', [
      '-y',
      '-loglevel', 'error',
      '-i', file,
      '-vf', 'scale=512:512:force_original_aspect_ratio=decrease',
      '-q:v', '3',
      tmp,
    ], { stdio: 'pipe' })
    const before = statSync(file).size
    const after = statSync(tmp).size
    if (after > 0 && after < before) {
      rmSync(file)
      renameSync(tmp, file)
      return true
    }
  } catch {
    /* the original bytes stay */
  }
  rmSync(tmp, { force: true })
  return false
}

export function copyReference(repo, dest) {
  const from = join(repo, 'assets', 'reference')
  const to = join(dest, 'reference')
  rmSync(to, { recursive: true, force: true })
  mkdirSync(to, { recursive: true })
  for (const name of readdirSync(from)) {
    if (name === 'look') continue
    const src = join(from, name)
    const destFile = join(to, name)
    cpSync(src, destFile, { recursive: true })
    if (statSync(destFile).isFile() && /\.jpe?g$/i.test(name)) shrinkJpeg(destFile)
  }
  const textures = join(from, 'look', 'textures')
  if (existsSync(textures)) cpSync(textures, join(to, 'look', 'textures'), { recursive: true })
  return to
}

export function readPainting(repo, file) {
  const name = paintingUrl(file).slice('/reference/'.length)
  const path = join(repo, 'reference', name)
  if (!existsSync(path)) return null
  return readFileSync(path)
}
