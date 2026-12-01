import { expect, test } from '@playwright/test'
import { linkFrom, register, skipSplash, uniqueEmail, waitForEmail } from './helpers'

test.beforeEach(async ({ context }) => skipSplash(context))

test('parcours complet : inscription, onboarding, vérification, connexion, mot de passe oublié', async ({ page, browser }) => {
  const email = uniqueEmail('parcours')
  const password = 'lumiere-douce-2026'
  const start = Date.now()

  // Validation côté client puis serveur.
  await page.goto('/inscription')
  await page.getByRole('button', { name: 'Créer mon compte' }).click()
  await expect(page.getByText('Vérifiez les champs signalés.')).toBeVisible()
  await expect(page.getByText('Vous devez accepter les conditions d’utilisation')).toBeVisible()

  await register(page, { email, password, professionalName: 'Studio Parcours' })

  // Onboarding.
  await expect(page.getByRole('heading', { name: 'Bienvenue, Awa' })).toBeVisible()
  await page.getByRole('button', { name: 'Commencer' }).click()

  await expect(page.getByRole('heading', { name: 'Votre profil professionnel' })).toBeVisible()
  await page.getByLabel('Présentation').fill('Photographe de mariage et de portrait à Abidjan.')
  await page.getByLabel('Instagram').fill('@studio.parcours')
  await page.getByRole('button', { name: 'Enregistrer et continuer' }).click()

  await expect(page.getByRole('heading', { name: 'Que photographiez-vous ?' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continuer' })).toBeDisabled()
  await page.getByRole('button', { name: 'Mariage' }).click()
  await page.getByRole('button', { name: 'Portrait' }).click()
  await expect(page.getByRole('button', { name: 'Mariage' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Continuer' }).click()

  await expect(page.getByRole('heading', { name: 'Votre studio' })).toBeVisible()
  await page.getByLabel('Description').fill('Studio spécialisé dans les mariages.')
  await page.getByRole('button', { name: 'Enregistrer et continuer' }).click()

  // Les étapes dépendant d'un module non livré sont signalées et sautées.
  await expect(page.getByRole('heading', { name: 'Vos préférences', level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: /Votre logo.*Phase 2/ })).toBeDisabled()
  await page.getByRole('button', { name: 'Enregistrer et continuer' }).click()

  await expect(page.getByRole('heading', { name: 'Votre tableau de bord' })).toBeVisible()
  await page.getByRole('button', { name: 'J’ai compris' }).click()

  await expect(page.getByRole('heading', { name: 'Votre première prestation' })).toBeVisible()
  await page.getByLabel('Nom de la prestation').fill('Portrait de famille Kouamé')
  await page.getByLabel(/^Date\s*\*?$/).fill('2027-01-16')
  await page.getByRole('button', { name: 'Créer ma première prestation' }).click()

  await expect(page.getByRole('heading', { name: 'Votre espace est configuré' })).toBeVisible()
  await page.getByRole('link', { name: 'Accéder au tableau de bord' }).click()

  // Tableau de bord : données réelles.
  await expect(page.getByRole('heading', { name: 'Bonjour Awa' })).toBeVisible()
  await expect(page.getByText('À confirmer', { exact: true })).toBeVisible()
  await expect(page.getByText('Configuration initiale terminée')).toBeVisible()
  await expect(page.getByText('Configuration terminée')).toBeVisible()

  // Vérification de l'email via le lien réellement envoyé par le worker.
  const verification = await waitForEmail(email, 'verify_email', start)
  expect(verification.subject).toContain('Confirmez')
  await page.goto(linkFrom(verification))
  await expect(page.getByRole('heading', { name: 'Adresse confirmée' })).toBeVisible()
  await expect(page).toHaveURL(/\/verifier-email$/) // le jeton a été retiré de l'URL
  await page.getByRole('link', { name: 'Accéder à mon espace' }).click()
  await expect(page.getByText('Adresse email confirmée')).toBeVisible()
  await expect(page.getByText('Confirmée', { exact: true })).toBeVisible()
  await expect(page.getByText('À confirmer', { exact: true })).toHaveCount(0)

  // Navigation : modules à venir non cliquables.
  const nav = page.getByRole('navigation', { name: 'Navigation principale' })
  await expect(nav.getByRole('link')).toHaveCount(4)
  await expect(nav.locator('[aria-disabled="true"]', { hasText: 'Galeries' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Portrait de famille Kouamé/ })).toBeVisible()
  await expect(page.getByText('Prestation créée : Portrait de famille Kouamé')).toBeVisible()

  // Paramètres → sécurité : un appareil.
  await page.getByRole('link', { name: 'Paramètres' }).click()
  await page.getByRole('link', { name: 'Sécurité' }).click()
  await expect(page.getByText('Cet appareil')).toBeVisible()

  // Déconnexion puis accès protégé.
  await page.getByRole('button', { name: 'Se déconnecter', exact: true }).click()
  await expect(page).toHaveURL(/\/connexion$/)
  await page.goto('/')
  await expect(page).toHaveURL(/\/connexion$/)

  // Mauvais mot de passe puis bon.
  await page.getByLabel('Adresse email').fill(email)
  await page.getByLabel('Mot de passe').fill('pas-le-bon-mot-de-passe')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page.getByText('Email ou mot de passe incorrect.')).toBeVisible()
  await page.getByLabel('Mot de passe').fill(password)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page.getByRole('heading', { name: 'Bonjour Awa' })).toBeVisible()

  // Mot de passe oublié depuis un autre navigateur.
  const other = await browser.newContext()
  await skipSplash(other)
  const otherPage = await other.newPage()
  await otherPage.goto('/mot-de-passe-oublie')
  const requestedAt = Date.now()
  await otherPage.getByLabel('Adresse email').fill(email)
  await otherPage.getByRole('button', { name: 'Envoyer le lien' }).click()
  await expect(otherPage.getByText('Vérifiez votre boîte de réception')).toBeVisible()
  const reset = await waitForEmail(email, 'password_reset', requestedAt)
  await otherPage.goto(linkFrom(reset))
  const newPassword = 'nouvelle-lumiere-2027'
  await otherPage.getByLabel('Nouveau mot de passe').fill(newPassword)
  await otherPage.getByLabel('Confirmation').fill(newPassword)
  await otherPage.getByRole('button', { name: 'Enregistrer le nouveau mot de passe' }).click()
  await expect(otherPage).toHaveURL(/\/connexion\?reinitialise=1$/)
  await expect(otherPage.getByText('Mot de passe modifié')).toBeVisible()

  // La session du premier navigateur a été révoquée.
  await page.reload()
  await expect(page).toHaveURL(/\/connexion$/)

  await otherPage.getByLabel('Adresse email').fill(email)
  await otherPage.getByLabel('Mot de passe').fill(newPassword)
  await otherPage.getByRole('button', { name: 'Se connecter' }).click()
  await expect(otherPage.getByRole('heading', { name: 'Bonjour Awa' })).toBeVisible()
  await other.close()
})

test('onboarding interrompu puis repris', async ({ page }) => {
  await register(page, { email: uniqueEmail('reprise'), password: 'lumiere-douce-2026', professionalName: 'Studio Reprise' })
  await page.getByRole('button', { name: 'Commencer' }).click()
  await expect(page.getByRole('heading', { name: 'Votre profil professionnel' })).toBeVisible()
  await page.getByRole('button', { name: 'Terminer plus tard' }).last().click()
  await expect(page.getByRole('heading', { name: 'Bonjour Awa' })).toBeVisible()
  await expect(page.getByText('Prochaine étape')).toBeVisible()
  await page.getByRole('link', { name: /Reprendre/ }).click()
  await expect(page.getByRole('heading', { name: 'Votre profil professionnel' })).toBeVisible()
})
