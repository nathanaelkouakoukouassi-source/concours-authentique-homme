import type { Metadata } from 'next'
import { LegalPage } from '@/components/legal-page'

export const metadata: Metadata = { title: 'Politique de confidentialité' }

export default function PrivacyPage() {
  return (
    <LegalPage title="Politique de confidentialité" version="1er décembre 2026">
      <h2>Données collectées</h2>
      <ul>
        <li>Compte : nom, prénom, nom professionnel, email, téléphone, pays, ville.</li>
        <li>Sécurité : mot de passe sous forme d’empreinte Argon2id (jamais en clair), sessions de connexion (type de navigateur, dates).</li>
        <li>Les adresses IP ne sont pas conservées : seule une empreinte chiffrée est utilisée pour limiter les tentatives abusives.</li>
        <li>Journal de sécurité : actions sensibles (connexion, changement de mot de passe, modifications du compte), sans contenu des champs modifiés.</li>
      </ul>
      <h2>Finalités</h2>
      <ul>
        <li>Fournir le service et sécuriser votre compte.</li>
        <li>Vous envoyer les emails nécessaires (confirmation d’adresse, réinitialisation, alertes de sécurité).</li>
      </ul>
      <h2>Durées de conservation</h2>
      <ul>
        <li>Liens de confirmation et de réinitialisation : supprimés 7 jours après leur expiration.</li>
        <li>Sessions terminées : supprimées 30 jours après leur fin.</li>
        <li>Compteurs anti-abus : supprimés à la fin de leur fenêtre.</li>
      </ul>
      <h2>Vos droits</h2>
      <p>
        Vous pouvez consulter et corriger vos informations depuis les paramètres de votre compte. Les demandes d’export et de
        suppression du compte seront traitées depuis l’application dans une prochaine phase ; d’ici là, contactez le support Cliché.
      </p>
    </LegalPage>
  )
}
