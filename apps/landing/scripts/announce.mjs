#!/usr/bin/env node
/*
| Tells the people on the former waitlist that UMBRA is open.
|
| Run from a machine you trust, with the list copied from the landing's host
| (~/umbra-waitlist/waitlist.json there). It sends through the same Infomaniak
| SMTP account the landing used, one message at a time, in the language each
| person signed up in.
|
|   node apps/landing/scripts/announce.mjs waitlist.json                  # dry run: counts only
|   node apps/landing/scripts/announce.mjs waitlist.json --test me@x.com  # one copy to yourself
|   node apps/landing/scripts/announce.mjs waitlist.json --send           # everyone
|
| SMTP_PASS must be set (SMTP_USER defaults to contact@umbravpn.io).
|
| Every address it reaches is appended to <list>.sent, and skipped on the next
| run: a run cut short can be started again without mailing anyone twice.
| Once it is done, delete the list and the .sent file — the privacy page says
| the addresses were used once and then deleted.
*/
import { readFileSync, appendFileSync, existsSync } from 'node:fs'
import nodemailer from 'nodemailer'

const args = process.argv.slice(2)
const listPath = args.find(a => !a.startsWith('--'))
const testTo = args.includes('--test') ? args[args.indexOf('--test') + 1] : null
const sendAll = args.includes('--send')

if (!listPath) {
  console.error('Usage: announce.mjs <waitlist.json> [--test you@example.com | --send]')
  process.exit(1)
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const entries = JSON.parse(readFileSync(listPath, 'utf-8'))
  .map(e => ({ email: String(e.email || '').trim().toLowerCase(), lang: e.lang === 'fr' ? 'fr' : 'en' }))
  .filter(e => EMAIL_RE.test(e.email))
// One message per address, whatever the list holds.
const unique = [...new Map(entries.map(e => [e.email, e])).values()]

const sentPath = `${listPath}.sent`
const alreadySent = new Set(existsSync(sentPath) ? readFileSync(sentPath, 'utf-8').split('\n').filter(Boolean) : [])
const todo = unique.filter(e => !alreadySent.has(e.email))

const byLang = l => todo.filter(e => e.lang === l).length
console.log(`${unique.length} addresses, ${alreadySent.size} already sent, ${todo.length} to send (fr: ${byLang('fr')}, en: ${byLang('en')}).`)

if (!testTo && !sendAll) {
  console.log('Dry run. Add --test you@example.com to receive one copy, or --send to mail everyone.')
  process.exit(0)
}

const pass = process.env.SMTP_PASS
if (!pass) {
  console.error('SMTP_PASS is not set.')
  process.exit(1)
}
const user = process.env.SMTP_USER || 'contact@umbravpn.io'
const transport = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'mail.infomaniak.com',
  port: Number(process.env.SMTP_PORT || 587),
  secure: false,
  auth: { user, pass }
})

const TEXT = {
  fr: {
    subject: 'UMBRA est disponible',
    title: 'UMBRA est disponible.',
    lines: [
      'Tu avais rejoint la liste d’attente d’UMBRA. Elle n’a plus lieu d’être : UMBRA est disponible en bêta publique, et tu peux l’installer dès aujourd’hui.',
      'Il te faut une machine Linux qui reste allumée (un Raspberry Pi suffit), un nom de domaine géré chez Cloudflare, et une vingtaine de minutes. La doc te guide pas à pas, du serveur jusqu’à ton premier appareil connecté.',
      'C’est une bêta : l’app desktop n’est pas encore signée, et il n’y a pas encore d’app mobile native. Si quelque chose coince, réponds simplement à cet email.'
    ],
    cta: 'Installer UMBRA',
    thanks: 'Merci d’avoir attendu.',
    footer: 'Tu reçois cet email parce que ton adresse figurait sur la liste d’attente d’UMBRA. C’est le seul : la liste est supprimée après cet envoi.'
  },
  en: {
    subject: 'UMBRA is open',
    title: 'UMBRA is open.',
    lines: [
      'You joined the UMBRA waitlist. There is no need for it anymore: UMBRA is available in public beta, and you can install it today.',
      'You need a Linux machine that stays on (a Raspberry Pi is enough), a domain name managed on Cloudflare, and about twenty minutes. The docs guide you step by step, from the server to your first connected device.',
      'It is a beta: the desktop app is not code-signed yet, and there is no native mobile app so far. If something gets in your way, just reply to this email.'
    ],
    cta: 'Install UMBRA',
    thanks: 'Thank you for waiting.',
    footer: 'You are receiving this email because your address was on the UMBRA waitlist. It is the only one: the list is deleted after this message.'
  }
}

const DOCS = 'https://umbravpn.io/docs/install'

function html(l) {
  const p = l.lines
    .map(line => `<p style="margin:0 0 16px;font-size:14px;line-height:1.75;color:rgba(232,232,240,0.72);">${line}</p>`)
    .join('')
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0a0a0b;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a0b;padding:48px 16px;"><tr><td align="center">
<table width="520" cellpadding="0" cellspacing="0" style="max-width:520px;width:100%;">
<tr><td style="padding-bottom:32px;"><img src="https://umbravpn.io/email-logo.png" alt="UMBRA" width="160" height="22" style="display:block;border:0;"></td></tr>
<tr><td style="padding-bottom:20px;"><h1 style="margin:0;font-size:22px;font-weight:700;color:#e8e8f0;line-height:1.3;">${l.title}</h1></td></tr>
<tr><td>${p}</td></tr>
<tr><td style="padding:8px 0 28px;"><a href="${DOCS}" style="display:inline-block;background:#4fffb0;color:#0a0a0b;font-size:13px;font-weight:700;padding:11px 22px;border-radius:2px;text-decoration:none;">${l.cta} →</a></td></tr>
<tr><td style="padding-bottom:28px;font-size:14px;line-height:1.75;color:rgba(232,232,240,0.72);">${l.thanks}<br>Alec</td></tr>
<tr><td style="padding-bottom:20px;"><div style="height:1px;background:rgba(255,255,255,0.07);"></div></td></tr>
<tr><td style="font-size:11px;color:rgba(232,232,240,0.35);line-height:1.7;">${l.footer}<br><a href="https://umbravpn.io" style="color:rgba(232,232,240,0.35);">umbravpn.io</a></td></tr>
</table></td></tr></table></body></html>`
}

function text(l) {
  return `${l.title}\n\n${l.lines.join('\n\n')}\n\n${l.cta}: ${DOCS}\n\n${l.thanks}\nAlec\n\n--\n${l.footer}\nhttps://umbravpn.io\n`
}

async function send(to, lang) {
  const l = TEXT[lang]
  await transport.sendMail({
    from: `"UMBRA" <${user}>`,
    replyTo: user,
    to,
    subject: l.subject,
    text: text(l),
    html: html(l)
  })
}

if (testTo) {
  // Both languages, so each can be read before anyone gets one.
  for (const lang of ['fr', 'en']) {
    await send(testTo, lang)
    console.log(`Test (${lang}) sent to ${testTo}.`)
  }
  process.exit(0)
}

let ok = 0
for (const e of todo) {
  try {
    await send(e.email, e.lang)
    appendFileSync(sentPath, `${e.email}\n`)
    ok++
    console.log(`[${ok}/${todo.length}] sent (${e.lang})`)
  } catch (err) {
    console.error(`failed for one address: ${err.message} — rerun to retry it`)
  }
  // Gentle on the SMTP server: a burst can get the account rate-limited.
  await new Promise(r => setTimeout(r, 1500))
}
console.log(`Done: ${ok} sent. Now delete ${listPath} and ${sentPath}.`)
