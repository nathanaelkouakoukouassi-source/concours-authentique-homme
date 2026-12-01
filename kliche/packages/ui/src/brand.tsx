import { useId } from 'react'
import { BRAND_COLORS, ICON_BACKGROUND, ICON_MARK, WORDMARK_VIEWBOX, WORD_GLYPHS, WORD_K } from './brand-paths'
import { cn } from './cn'

/** Identifiant utilisable dans url(#…) (useId peut produire des caractères spéciaux). */
function useSvgId(prefix: string) {
  return `${prefix}${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
}

interface BrandProps {
  className?: string
  /** Texte alternatif ; omis = décoratif (aria-hidden). */
  title?: string
}

function a11y(title?: string) {
  return title ? { role: 'img' as const, 'aria-label': title } : { 'aria-hidden': true as const }
}

/** Icône d'application Kliché : carré graphite arrondi, monogramme blanc et rouge. */
export function KlicheIcon({ className, title }: BrandProps) {
  const id = useSvgId('kli')
  return (
    <svg viewBox="0 0 512 512" className={className} {...a11y(title)}>
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#383c37" />
          <stop offset=".55" stopColor="#1d1f1d" />
          <stop offset="1" stopColor="#111211" />
        </linearGradient>
        <linearGradient id={`${id}-hl`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".2" />
          <stop offset=".14" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}-stem`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.86" />
          <stop offset="1" stopColor="#ffffff" />
        </linearGradient>
        <linearGradient id={`${id}-leg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={BRAND_COLORS.redLight} />
          <stop offset="1" stopColor={BRAND_COLORS.redDeep} />
        </linearGradient>
      </defs>
      <path d={ICON_BACKGROUND} fill={`url(#${id}-bg)`} />
      <path d={ICON_BACKGROUND} fill={`url(#${id}-hl)`} />
      <g transform="translate(160.24 91) scale(3.3)">
        <path d={ICON_MARK.stem} fill={`url(#${id}-stem)`} />
        <path d={ICON_MARK.arc} fill="#ffffff" />
        <path d={ICON_MARK.leg} fill={`url(#${id}-leg)`} />
      </g>
    </svg>
  )
}

/** Monogramme « k » seul. La couleur principale suit `currentColor` (thème clair / sombre). */
export function KlicheMonogram({ className, title }: BrandProps) {
  return (
    <svg viewBox="0 0 60 100" className={className} {...a11y(title)}>
      <path d={WORD_K.stem} fill="currentColor" />
      <path d={WORD_K.arc} fill="currentColor" />
      <path d={WORD_K.leg} fill={BRAND_COLORS.red} />
    </svg>
  )
}

/** Logotype « kliché ». Lettres en `currentColor`, jambe du k et accent en rouge Kliché. */
export function KlicheWordmark({ className, title = 'Kliché' }: BrandProps) {
  const box = WORDMARK_VIEWBOX
  return (
    <svg viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`} className={className} {...a11y(title)}>
      <g transform="translate(75 0) scale(7.4) translate(0 -100)">
        <path d={WORD_K.stem} fill="currentColor" />
        <path d={WORD_K.arc} fill="currentColor" />
        <path d={WORD_K.leg} fill={BRAND_COLORS.red} />
      </g>
      {WORD_GLYPHS.map((glyph) => (
        <path
          key={glyph.key}
          d={glyph.d}
          transform={`translate(${glyph.dx} 0)`}
          fill={glyph.key === 'accent' ? BRAND_COLORS.red : 'currentColor'}
        />
      ))}
    </svg>
  )
}

/**
 * Logo complet (icône + logotype), proportions de la charte. La hauteur se
 * règle avec une classe de hauteur (ex. `h-8`).
 */
export function Logo({ className, withIcon = true, title = 'Kliché' }: BrandProps & { withIcon?: boolean }) {
  return (
    <span role="img" aria-label={title} className={cn('inline-flex h-8 items-center gap-2 text-ink', className)}>
      {withIcon ? <KlicheIcon className="h-full w-auto shrink-0" /> : null}
      <KlicheWordmark className="h-[78%] w-auto shrink-0" title="" />
    </span>
  )
}
