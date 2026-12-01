import type { Metadata } from 'next'
import { LegalPage } from '@/components/legal-page'

export const metadata: Metadata = { title: 'Conditions d’utilisation' }

export default function TermsPage() {
  return (
    <LegalPage title="Conditions d’utilisation" version="1er décembre 2026">
      <h2>1. Objet</h2>
      <p>
        Cliché est une plateforme qui permet aux photographes d’organiser leur activité, de partager des galeries avec leurs clients,
        de recueillir leurs sélections et de livrer leurs photographies.
      </p>
      <h2>2. Compte</h2>
      <ul>
        <li>Le compte est personnel. Vous êtes responsable de la confidentialité de votre mot de passe.</li>
        <li>Les informations fournies à l’inscription doivent être exactes.</li>
        <li>Vous pouvez à tout moment consulter les appareils connectés à votre compte et les déconnecter.</li>
      </ul>
      <h2>3. Contenus</h2>
      <p>
        Vous restez propriétaire des photographies que vous importez. Vous garantissez disposer des droits nécessaires sur ces
        contenus et du consentement des personnes photographiées lorsque la loi l’exige. Cliché n’utilise vos contenus que pour
        fournir le service.
      </p>
      <h2>4. Disponibilité</h2>
      <p>
        Cliché est développé par phases. Les fonctionnalités non encore livrées sont signalées comme telles dans l’application et
        ne font l’objet d’aucun engagement tant qu’elles ne sont pas disponibles.
      </p>
      <h2>5. Suspension</h2>
      <p>Un compte peut être suspendu en cas d’usage frauduleux, d’atteinte à la sécurité de la plateforme ou de contenu illicite.</p>
    </LegalPage>
  )
}
