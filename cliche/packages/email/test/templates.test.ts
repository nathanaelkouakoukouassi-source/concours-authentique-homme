import { mkdtemp, readdir, readFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { fileTransport, memoryTransport, passwordResetTemplate, verifyEmailTemplate } from '../src/index'

describe('gabarits', () => {
  it('le lien figure dans les versions texte et HTML', () => {
    const email = verifyEmailTemplate({ firstName: 'Awa', url: 'https://studio.cliche.test/verifier-email?token=abc', expiresInHours: 48 })
    expect(email.text).toContain('https://studio.cliche.test/verifier-email?token=abc')
    expect(email.html).toContain('https://studio.cliche.test/verifier-email?token=abc')
    expect(email.subject).toContain('Confirmez')
  })

  it('échappe le HTML des données utilisateur', () => {
    const email = passwordResetTemplate({ firstName: '<script>alert(1)</script>', url: 'https://x.test/?a=1&b=2', expiresInMinutes: 60 })
    expect(email.html).not.toContain('<script>')
    expect(email.html).toContain('&lt;script&gt;')
    expect(email.html).toContain('a=1&amp;b=2')
  })
})

describe('transports', () => {
  it('memoryTransport conserve les emails', async () => {
    const transport = memoryTransport()
    await transport.send({ to: 'a@b.test', category: 'test', subject: 's', text: 't', html: '<p>h</p>' })
    expect(transport.outbox).toHaveLength(1)
  })

  it('fileTransport écrit le HTML et les métadonnées', async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'cliche-mail-'))
    const transport = fileTransport({ dir, from: 'Cliché <no-reply@test>' })
    await transport.send({ to: 'a@b.test', category: 'verify_email', subject: 'Sujet', text: 'Texte', html: '<p>HTML</p>' })
    const files = await readdir(dir)
    expect(files.some((file) => file.endsWith('.html'))).toBe(true)
    const json = JSON.parse(await readFile(path.join(dir, files.find((file) => file.endsWith('.json'))!), 'utf8'))
    expect(json).toMatchObject({ to: 'a@b.test', subject: 'Sujet' })
  })
})
