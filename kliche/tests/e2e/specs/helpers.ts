import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { expect, type BrowserContext, type Page } from '@playwright/test'

const MAIL_DIR = path.resolve(import.meta.dirname, '../../../var/mail')

/** Attend l'email écrit par le worker pour ce destinataire et cette catégorie. */
export async function waitForEmail(to: string, category: string, after = 0): Promise<{ subject: string; text: string }> {
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    const files = (await readdir(MAIL_DIR).catch(() => [])).filter((file) => file.endsWith('.json')).sort().reverse()
    for (const file of files) {
      const content = JSON.parse(await readFile(path.join(MAIL_DIR, file), 'utf8'))
      const timestamp = Date.parse(file.slice(0, 24).replace(/^(\d{4}-\d{2}-\d{2}T\d{2})-(\d{2})-(\d{2})-(\d{3})Z/, '$1:$2:$3.$4Z'))
      if (content.to === to && content.category === category && timestamp >= after) return content
    }
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  throw new Error(`Aucun email « ${category} » reçu pour ${to}`)
}

export function linkFrom(email: { text: string }): string {
  const match = /(https?:\/\/\S+#token=[A-Za-z0-9_-]+)/.exec(email.text)
  if (!match) throw new Error('Lien introuvable dans l’email')
  return match[1]!
}

export function uniqueEmail(prefix: string) {
  return `${prefix}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}@exemple.test`
}

export async function register(page: Page, input: { email: string; password: string; professionalName: string }) {
  await page.goto('/inscription')
  await page.getByLabel('Prénom').fill('Awa')
  await page.getByLabel(/^Nom\s*\*?$/).fill('Koné')
  await page.getByLabel('Nom professionnel').fill(input.professionalName)
  await page.getByLabel('Adresse email').fill(input.email)
  await page.getByLabel('Téléphone').fill('+225 07 00 00 00 00')
  await page.getByLabel('Pays').selectOption('CI')
  await page.getByLabel('Ville').fill('Abidjan')
  await page.getByLabel(/^Mot de passe\s*\*?$/).fill(input.password)
  await page.getByLabel('Confirmation du mot de passe').fill(input.password)
  await page.getByLabel(/conditions d’utilisation/).check()
  await page.getByLabel(/politique de confidentialité/).check()
  await page.getByRole('button', { name: 'Créer mon compte' }).click()
  await expect(page).toHaveURL(/\/bienvenue$/)
}

/**
 * Marque l'animation d'ouverture comme déjà vue dans ce contexte, pour que
 * les tests de parcours n'attendent pas ses 4,7 s (elle a son propre test).
 */
export async function skipSplash(context: BrowserContext) {
  await context.addInitScript(() => sessionStorage.setItem('kliche-ouverture', '1'))
}
