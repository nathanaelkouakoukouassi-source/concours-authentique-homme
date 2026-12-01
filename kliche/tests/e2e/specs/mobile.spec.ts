import { expect, test } from '@playwright/test'
import { register, skipSplash, uniqueEmail } from './helpers'

test.beforeEach(async ({ context }) => skipSplash(context))

test('navigation mobile', async ({ page }) => {
  await register(page, { email: uniqueEmail('mobile'), password: 'lumiere-douce-2026', professionalName: 'Studio Mobile' })
  await page.getByRole('button', { name: 'Terminer plus tard' }).first().click()
  await expect(page.getByRole('heading', { name: 'Bonjour Awa' })).toBeVisible()
  await page.getByRole('button', { name: 'Ouvrir le menu' }).click()
  const menu = page.getByRole('dialog', { name: 'Menu' })
  await expect(menu).toBeVisible()
  await menu.getByRole('link', { name: 'Paramètres' }).click()
  await expect(page.getByRole('heading', { name: 'Paramètres' })).toBeVisible()
  await expect(menu).toHaveCount(0)
  // Pas de défilement horizontal.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
})
