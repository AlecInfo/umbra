import type { HttpContext } from '@adonisjs/core/http'
import app from '@adonisjs/core/services/app'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

/*
| Updates for the desktop app, served by the instance the app is connected to.
|
| The app never asks GitHub: this image carries the last published release in
| resources/desktop/ — the latest.json the release workflow attached, and the
| signed files it lists — put there by the CI when the image is built, as the
| agent binaries are. An instance built before any release, or locally, has an
| empty directory and answers 204, which the updater reads as "up to date".
|
| Nothing here is trusted by the app beyond availability: every file is
| checked against the public key compiled into it, and the signature binds the
| version, so an instance can withhold an update but not substitute or roll
| one back.
*/

interface Platform {
  signature: string
  url: string
}

interface Manifest {
  version: string
  notes?: string
  pub_date?: string
  platforms: Record<string, Platform>
}

function releaseDir(): string {
  return process.env.DESKTOP_RELEASE_DIR || app.makePath('resources/desktop')
}

async function readManifest(): Promise<Manifest | null> {
  try {
    const manifest = JSON.parse(await readFile(join(releaseDir(), 'latest.json'), 'utf8'))
    return manifest?.version && manifest?.platforms ? manifest : null
  } catch {
    return null
  }
}

/** The file a manifest entry points at, as mirrored next to it. */
function fileName(url: string): string {
  const last = new URL(url, 'http://x/').pathname.split('/').pop() ?? ''
  return decodeURIComponent(last)
}

export default class DesktopController {
  /** The updater's manifest, its links rewritten to this instance. */
  async update({ response }: HttpContext) {
    const manifest = await readManifest()
    if (!manifest) return response.noContent()

    const base = (process.env.API_PUBLIC_URL ?? 'http://localhost:3333/api/v1').replace(/\/+$/, '')
    const platforms = Object.fromEntries(
      Object.entries(manifest.platforms).map(([target, p]) => [
        target,
        { signature: p.signature, url: `${base}/desktop/files/${encodeURIComponent(fileName(p.url))}` },
      ])
    )
    return { version: manifest.version, notes: manifest.notes, pub_date: manifest.pub_date, platforms }
  }

  /** Only what the manifest lists: the name never reaches the filesystem otherwise. */
  async file({ params, response }: HttpContext) {
    const manifest = await readManifest()
    const wanted = String(params.file)
    const listed = manifest !== null && Object.values(manifest.platforms).some((p) => fileName(p.url) === wanted)
    if (!listed) return response.notFound({ message: 'Unknown file' })

    response.header('Content-Type', 'application/octet-stream')
    return response.download(join(releaseDir(), wanted))
  }
}
