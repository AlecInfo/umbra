import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { sendMail } from '../utils/mail'
import { waitlistConfirmationHtml, waitlistSubject } from '../utils/waitlist-email'

// The list used to live in /tmp, which the host empties on reboot: every signup since
// the last restart was lost. It now lives in the home directory of the user running the
// server, outside sites/umbravpn.io/ (which each deploy rsyncs with --delete).
// NUXT_WAITLIST_DIR overrides it.
const LEGACY_FILE = '/tmp/umbra-waitlist/waitlist.json'

function dataFile() {
  const dir = useRuntimeConfig().waitlistDir || join(homedir(), 'umbra-waitlist')
  return { dir, file: join(dir, 'waitlist.json') }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// No IP address: a privacy product has no reason to keep one next to an email.
interface WaitlistEntry {
  email: string
  date: string
  lang?: string
}

function parse(path: string): WaitlistEntry[] {
  const raw = JSON.parse(readFileSync(path, 'utf-8')) as (WaitlistEntry & { ip?: string })[]
  return raw.map(({ email, date, lang }) => ({ email, date, lang }))
}

function readEntries(): WaitlistEntry[] {
  const { dir, file } = dataFile()
  if (existsSync(file)) return parse(file)
  mkdirSync(dir, { recursive: true })
  // Carry over whatever is still in the old /tmp file on first run.
  const entries = existsSync(LEGACY_FILE) ? parse(LEGACY_FILE) : []
  writeEntries(entries)
  return entries
}

// Write to a temp file then rename, so a crash mid-write never truncates the list.
function writeEntries(entries: WaitlistEntry[]) {
  const { dir, file } = dataFile()
  mkdirSync(dir, { recursive: true })
  writeFileSync(`${file}.tmp`, JSON.stringify(entries, null, 2), 'utf-8')
  renameSync(`${file}.tmp`, file)
}

export default defineEventHandler(async (event) => {
  const body = await readBody<{ email?: string, lang?: string }>(event)

  if (!body || !body.email || typeof body.email !== 'string') {
    setResponseStatus(event, 400)
    return { ok: false, error: 'Email is required.' }
  }

  const email = body.email.trim().toLowerCase()

  if (!EMAIL_RE.test(email)) {
    setResponseStatus(event, 400)
    return { ok: false, error: 'Invalid email format.' }
  }

  const lang = body.lang === 'en' ? 'en' : 'fr'

  let entries: WaitlistEntry[]
  try {
    entries = readEntries()
  } catch (err) {
    console.error('[WAITLIST] cannot read the list', err)
    setResponseStatus(event, 500)
    return { ok: false, error: 'Could not save your email. Try again later.' }
  }

  if (entries.some(e => e.email === email)) {
    setResponseStatus(event, 409)
    return { ok: false, error: 'Email already registered.' }
  }

  entries.push({ email, date: new Date().toISOString(), lang })
  try {
    writeEntries(entries)
  } catch (err) {
    console.error('[WAITLIST] cannot write the list', err)
    setResponseStatus(event, 500)
    return { ok: false, error: 'Could not save your email. Try again later.' }
  }

  // Send confirmation email (non-blocking — don't fail the request if mail fails)
  sendMail({
    to: email,
    subject: waitlistSubject(lang),
    html: waitlistConfirmationHtml(email, lang)
  }).catch((err) => {
    console.error('[MAIL ERROR]', err)
  })

  return { ok: true }
})
