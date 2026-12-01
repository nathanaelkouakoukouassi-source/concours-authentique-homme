import { expect, test } from '@playwright/test'
import { register, skipSplash, uniqueEmail } from './helpers'

test('animation d’ouverture : affichée à l’ouverture, passable, pas rejouée au rechargement', async ({ page }) => {
  await page.goto('/connexion')
  const splash = page.locator('.kliche-splash')
  await expect(splash).toBeVisible()
  await expect(splash.locator('svg')).toBeVisible()
  await expect(splash.getByText('DANAEL SOLUTIONS')).toBeAttached()
  // Un clic la passe immédiatement ; la page est déjà chargée dessous.
  await splash.click()
  await expect(splash).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Bon retour' })).toBeVisible()
  // Même onglet : pas de nouvelle animation.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Bon retour' })).toBeVisible()
  await expect(splash).toBeHidden()
})

test('animation d’ouverture : se retire seule après sa durée', async ({ page }) => {
  await page.goto('/connexion')
  await expect(page.locator('.kliche-splash')).toBeVisible()
  await expect(page.locator('.kliche-splash')).toHaveCount(0, { timeout: 8_000 })
})

test.describe('espace connecté', () => {
  test.beforeEach(async ({ context }) => skipSplash(context))

  test('thème sombre mémorisé sur l’appareil', async ({ page }) => {
    await register(page, { email: uniqueEmail('theme'), password: 'lumiere-douce-2026', professionalName: 'Studio Thème' })
    await page.getByRole('button', { name: 'Terminer plus tard' }).last().click()
    await expect(page.getByRole('heading', { name: 'Bonjour Awa' })).toBeVisible()
    await page.getByRole('radio', { name: 'Sombre' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(page.getByRole('radio', { name: 'Sombre' })).toHaveAttribute('aria-checked', 'true')
    await page.getByRole('radio', { name: 'Clair' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  })

  test('recherche Ctrl+K et déconnexion d’un appareil depuis le tableau de bord', async ({ page, browser }) => {
    const email = uniqueEmail('recherche')
    await register(page, { email, password: 'lumiere-douce-2026', professionalName: 'Studio Recherche' })
    await page.getByRole('button', { name: 'Terminer plus tard' }).last().click()
    await expect(page.getByRole('heading', { name: 'Bonjour Awa' })).toBeVisible()

    // Un deuxième appareil se connecte.
    const phone = await browser.newContext()
    await skipSplash(phone)
    const phonePage = await phone.newPage()
    await phonePage.goto('/connexion')
    await phonePage.getByLabel('Adresse email').fill(email)
    await phonePage.getByLabel('Mot de passe').fill('lumiere-douce-2026')
    await phonePage.getByRole('button', { name: 'Se connecter' }).click()
    await expect(phonePage.getByRole('heading', { name: 'Bonjour Awa' })).toBeVisible()

    await page.getByRole('button', { name: 'Actualiser' }).click()
    await expect(page.getByText('2 appareils actifs')).toBeVisible()
    await page.getByRole('button', { name: /^Déconnecter / }).click()
    await expect(page.getByText('1 appareil actif')).toBeVisible()
    await phonePage.reload()
    await expect(phonePage).toHaveURL(/\/connexion$/)
    await phone.close()

    // Recherche globale.
    await page.keyboard.press('Control+k')
    const search = page.getByRole('combobox', { name: /Rechercher/ })
    await expect(search).toBeFocused()
    await search.fill('secu')
    await expect(page.getByRole('option', { name: /Sécurité et appareils connectés/ })).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/parametres\?onglet=securite$/)
    await expect(page.getByText('Cet appareil')).toBeVisible()
  })
})
