import type { MetadataRoute } from 'next'

/** Application web installable (écran d'accueil du téléphone ou de l'ordinateur). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Kliché Studio',
    short_name: 'Kliché',
    description: 'L’espace de travail des photographes : prestations, galeries, sélections et livraisons.',
    start_url: '/',
    display: 'standalone',
    background_color: '#e3efde',
    theme_color: '#e3efde',
    lang: 'fr',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
