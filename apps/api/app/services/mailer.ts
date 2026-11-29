import mail from '@adonisjs/mail/services/main'
import env from '#start/env'

/*
| Every secret this file mails is also returned to the caller when no mail was
| sent, so a deployment without SMTP keeps working exactly as before. Nothing
| here throws: failing to send an invitation must not fail the invitation.
|
| When a message does go out, the secret is NOT returned to the caller — it has
| a delivery path, and echoing it back only widens where it can be read from.
*/

export function isMailConfigured(): boolean {
  return Boolean(env.get('SMTP_HOST'))
}

function webUrl(path = ''): string {
  const base = (env.get('WEB_PUBLIC_URL') ?? 'http://localhost:3000').replace(/\/+$/, '')
  return `${base}${path}`
}

async function send(to: string, subject: string, body: string): Promise<boolean> {
  if (!isMailConfigured()) return false
  try {
    await mail.send((message) => {
      message.to(to).subject(subject).text(body)
    })
    return true
  } catch (err) {
    // A bounced invitation is not a reason to fail the request that created it.
    // The caller falls back to handing the secret over itself.
    console.error(`Sending "${subject}" to ${to} failed:`, err)
    return false
  }
}

export function sendOrgInvitation(
  to: string,
  orgName: string,
  inviterName: string,
  token: string
): Promise<boolean> {
  return send(
    to,
    `${inviterName} t'invite à rejoindre ${orgName} sur UMBRA`,
    [
      `${inviterName} t'invite à rejoindre l'organisation « ${orgName} » sur UMBRA.`,
      '',
      "Crée un compte ou connecte-toi, puis colle ce code dans Paramètres → Équipe :",
      '',
      `    ${token}`,
      '',
      `UMBRA : ${webUrl()}`,
      '',
      "Cette invitation expire dans 7 jours. Si tu ne l'attendais pas, ignore ce message.",
    ].join('\n')
  )
}

export function sendProvisionedAccount(to: string, tempPassword: string): Promise<boolean> {
  return send(
    to,
    'Ton compte UMBRA a été créé',
    [
      'Un compte UMBRA a été créé pour toi.',
      '',
      `    Adresse    : ${to}`,
      `    Mot de passe temporaire : ${tempPassword}`,
      '',
      `Connecte-toi sur ${webUrl('/login')}.`,
      'Tu devras choisir un nouveau mot de passe avant de continuer.',
    ].join('\n')
  )
}

export function sendPasswordReset(to: string, tempPassword: string): Promise<boolean> {
  return send(
    to,
    'Ton mot de passe UMBRA a été réinitialisé',
    [
      "Le mot de passe de ton compte UMBRA a été réinitialisé par l'opérateur de l'instance.",
      'Tes sessions en cours ont été fermées.',
      '',
      `    Mot de passe temporaire : ${tempPassword}`,
      '',
      `Connecte-toi sur ${webUrl('/login')} et choisis un nouveau mot de passe.`,
      "Si tu n'es pas à l'origine de cette demande, contacte ton opérateur.",
    ].join('\n')
  )
}

export function sendAlert(
  to: string,
  alert: { nodeName: string; nodeId: string; title: string; detail: string; resolved: boolean }
): Promise<boolean> {
  const subject = alert.resolved
    ? `Résolu — ${alert.title} sur ${alert.nodeName}`
    : `${alert.title} sur ${alert.nodeName}`
  return send(
    to,
    subject,
    [
      alert.resolved
        ? `L'alerte « ${alert.title} » sur ${alert.nodeName} est résolue.`
        : `Alerte « ${alert.title} » sur ${alert.nodeName}.`,
      '',
      `    ${alert.detail}`,
      '',
      `Voir le nœud : ${webUrl(`/nodes/${alert.nodeId}`)}`,
      '',
      'Tu reçois ce message parce que les notifications sont activées dans Paramètres → Notifications.',
    ].join('\n')
  )
}
