import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import { cookies } from 'next/headers'
import type { ReactNode } from 'react'
import { SPLASH_HEAD_SCRIPT, SplashScreen } from '@kliche/ui'
import { THEME_COOKIE, parseTheme } from '@/lib/theme'
import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' })

export const metadata: Metadata = {
  title: { default: 'Kliché Studio', template: '%s — Kliché Studio' },
  description: 'Gérez vos prestations, vos galeries et la relation avec vos clients.',
  applicationName: 'Kliché',
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: 'Kliché', statusBarStyle: 'default' },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#e3efde' },
    { media: '(prefers-color-scheme: dark)', color: '#0e120f' },
  ],
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Thème choisi sur cet appareil (cookie) : appliqué dès le rendu serveur, sans flash.
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value)
  return (
    <html lang="fr" data-theme={theme} className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SPLASH_HEAD_SCRIPT }} />
      </head>
      <body>
        <SplashScreen />
        {children}
      </body>
    </html>
  )
}
