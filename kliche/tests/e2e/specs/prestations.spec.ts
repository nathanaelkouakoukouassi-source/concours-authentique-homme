import { expect, test } from '@playwright/test'
import { register, skipSplash, uniqueEmail } from './helpers'

test.beforeEach(async ({ context }) => skipSplash(context))

test('clients et prestations : doublons, création, clients multiples, finances, statut', async ({ page }) => {
  await register(page, { email: uniqueEmail('prestations'), password: 'lumiere-douce-2026', professionalName: 'Studio Prestations' })
  await page.getByRole('button', { name: 'Terminer plus tard' }).last().click()
  await expect(page.getByRole('heading', { name: 'Bonjour Awa' })).toBeVisible()

  // 1. Un client.
  await page.getByRole('link', { name: 'Ajouter un client' }).click()
  await page.getByLabel('Prénom').fill('Mariam')
  await page.getByLabel('Nom', { exact: true }).fill('Touré')
  await page.getByLabel('Email').fill('mariam.toure@exemple.test')
  await page.getByLabel('Téléphone').fill('+225 07 12 34 56 78')
  await page.getByRole('button', { name: 'Créer le client' }).click()
  await expect(page.getByRole('heading', { name: 'Mariam Touré' })).toBeVisible()
  const firstClientUrl = page.url()

  // 2. Doublon signalé, jamais fusionné : on choisit la fiche existante.
  await page.goto('/clients/nouveau')
  await page.getByLabel('Prénom').fill('M.')
  await page.getByLabel('Téléphone').fill('0712345678')
  await page.getByRole('button', { name: 'Créer le client' }).click()
  await expect(page.getByText('Ce client existe peut-être déjà')).toBeVisible()
  await expect(page.getByText('même téléphone')).toBeVisible()
  await page.getByRole('button', { name: 'Utiliser ce client' }).click()
  await expect(page).toHaveURL(firstClientUrl)

  // 3. Prestation depuis la fiche client, avec un second client créé à la volée.
  await page.getByRole('link', { name: 'Nouvelle prestation' }).click()
  await expect(page.getByText('Mariam Touré')).toBeVisible()
  await page.getByLabel('Rôle de Mariam Touré').fill('Mariée')
  await page.getByLabel('Nom de la prestation').fill('Mariage Mariam & Yao')
  await page.getByLabel(/^Type\s*\*?$/).selectOption('wedding')
  await page.getByLabel(/^Date\s*\*?$/).fill('2027-02-13')
  await page.getByLabel('Heure').fill('15:00')
  await page.getByLabel('Lieu').fill('Hôtel Ivoire')
  await page.getByRole('button', { name: 'Nouveau client' }).click()
  const inline = page.locator('div').filter({ hasText: /^Nouveau clientFermer/ }).first()
  await expect(inline).toBeVisible()
  await page.getByLabel('Prénom').fill('Yao')
  await page.getByLabel('Nom', { exact: true }).fill('Kouassi')
  await page.getByRole('button', { name: 'Créer et ajouter' }).click()
  await page.getByLabel('Rôle de Yao Kouassi').fill('Marié')
  await page.getByLabel('Montant facturé').fill('450 000')
  await page.getByLabel('Acompte reçu').fill('150000')
  await page.getByRole('button', { name: 'Créer la prestation' }).click()

  // 4. Fiche prestation.
  await expect(page.getByRole('heading', { name: 'Mariage Mariam & Yao' })).toBeVisible()
  await expect(page.getByText('Mariée')).toBeVisible()
  await expect(page.getByText('Marié', { exact: true })).toBeVisible()
  await expect(page.getByText('Reste à payer')).toBeVisible()
  await expect(page.getByText(/300\s000\sF\sCFA/)).toBeVisible()

  // 5. Changement de statut, tracé dans l'historique.
  await page.getByLabel('Changer le statut').selectOption('done')
  await expect(page.getByText('Statut : Planifiée → Réalisée')).toBeVisible()

  // 6. Listes et tableau de bord.
  await page.goto('/prestations?periode=in_progress')
  await expect(page.getByRole('link', { name: /Mariage Mariam & Yao/ })).toBeVisible()
  await page.getByRole('button', { name: /^À venir/ }).click()
  await expect(page.getByText('Aucune prestation dans cette catégorie.')).toBeVisible()
  await page.goto('/clients')
  await page.getByRole('searchbox', { name: 'Rechercher un client' }).fill('kouassi')
  await expect(page.getByRole('link', { name: /Yao Kouassi/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Mariam Touré/ })).toHaveCount(0)
  await page.goto('/')
  await expect(page.getByRole('link', { name: /En cours\s*1/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Clients\s*2/ })).toBeVisible()
})
