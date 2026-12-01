import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { createTransport } from 'nodemailer'
import type { RenderedEmail } from './templates'

export interface OutgoingEmail extends RenderedEmail {
  to: string
  /** Catégorie fonctionnelle, utile pour les journaux (jamais le contenu). */
  category: string
}

export interface EmailTransport {
  readonly kind: 'smtp' | 'file' | 'memory'
  send(email: OutgoingEmail): Promise<{ messageId: string }>
}

/** Envoi réel via SMTP (tout fournisseur transactionnel : Brevo, Postmark, SES, Mailgun…). */
export function smtpTransport(options: { url: string; from: string }): EmailTransport {
  const transporter = createTransport(options.url)
  return {
    kind: 'smtp',
    async send(email) {
      const info = await transporter.sendMail({
        from: options.from,
        to: email.to,
        subject: email.subject,
        text: email.text,
        html: email.html,
        headers: { 'X-Kliche-Category': email.category },
      })
      return { messageId: String(info.messageId) }
    },
  }
}

/**
 * Développement local : chaque email est écrit sur disque (.html + .json) au
 * lieu d'être envoyé. Interdit en production par la configuration.
 */
export function fileTransport(options: { dir: string; from: string; log?: (message: string) => void }): EmailTransport {
  return {
    kind: 'file',
    async send(email) {
      await mkdir(options.dir, { recursive: true })
      const id = `${new Date().toISOString().replace(/[:.]/g, '-')}-${email.category}`
      const base = path.join(options.dir, id)
      await writeFile(`${base}.html`, email.html, 'utf8')
      await writeFile(
        `${base}.json`,
        JSON.stringify({ from: options.from, to: email.to, subject: email.subject, category: email.category, text: email.text }, null, 2),
        'utf8',
      )
      options.log?.(`Email « ${email.subject} » pour ${email.to} écrit dans ${base}.html`)
      return { messageId: id }
    },
  }
}

/** Tests : les emails sont conservés en mémoire pour être inspectés. */
export function memoryTransport(): EmailTransport & { outbox: OutgoingEmail[]; clear(): void } {
  const outbox: OutgoingEmail[] = []
  return {
    kind: 'memory',
    outbox,
    clear: () => {
      outbox.length = 0
    },
    async send(email) {
      outbox.push(email)
      return { messageId: `memory-${outbox.length}` }
    },
  }
}
