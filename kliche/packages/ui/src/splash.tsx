'use client'

import { useEffect, useRef, useState } from 'react'
import { BRAND_COLORS, ICON_BACKGROUND, ICON_MARK, WORD_GLYPHS, WORD_K } from './brand-paths'

/**
 * Animation d'ouverture Kliché (reconstitution vectorielle de l'animation de
 * la marque, 4,7 s) :
 *   0,1 s  le carré graphite apparaît avec un léger rebond
 *   0,4 s  le monogramme se trace : fût, arc, puis jambe rouge
 *   1,3 s  onde rouge et lumière ; le carré se dissout, le k devient graphite
 *   2,0 s  le k glisse à sa place, « liche » s'écrit lettre par lettre
 *   3,0 s  accent rouge, 3,3 s badge PRO, 3,5 s signature Danael Solutions
 *
 * Affichée à chaque ouverture de l'application (une fois par onglet : un
 * script en tête de page la masque lors des rechargements suivants). Un clic,
 * une touche ou « réduire les animations » la passe immédiatement. Purement
 * CSS : elle démarre avant le chargement du JavaScript et ne retarde pas la
 * page, qui se charge dessous.
 */

// Repère : viewBox 400 × 220, centre (200, 110). Échelle du logotype 0,109 ; icône 125,2 unités.
const WORD_SCALE = 0.109
const WORD_TX = 200 - 1451 * WORD_SCALE
const WORD_TY = 110 + 394 * WORD_SCALE
const ICON_SIZE = 125.2
const ICON_SCALE = ICON_SIZE / 512

export function SplashScreen() {
  const [visible, setVisible] = useState(true)
  const [leaving, setLeaving] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = root.current
    if (!element || getComputedStyle(element).display === 'none') {
      setVisible(false)
      return
    }
    const skip = () => setLeaving(true)
    const onEnd = (event: AnimationEvent) => {
      if (event.target === element) setVisible(false)
    }
    window.addEventListener('keydown', skip, { once: true })
    element.addEventListener('pointerdown', skip, { once: true })
    element.addEventListener('animationend', onEnd)
    return () => {
      window.removeEventListener('keydown', skip)
      element.removeEventListener('pointerdown', skip)
      element.removeEventListener('animationend', onEnd)
    }
  }, [])

  if (!visible) return null

  return (
    <div ref={root} className={`kliche-splash${leaving ? ' is-leaving' : ''}`} aria-hidden="true">
      <svg className="ks-art" viewBox="0 0 400 220">
        <defs>
          <linearGradient id="ks-bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#383c37" />
            <stop offset=".55" stopColor="#1d1f1d" />
            <stop offset="1" stopColor="#111211" />
          </linearGradient>
          <linearGradient id="ks-stem" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".86" />
            <stop offset="1" stopColor="#fff" />
          </linearGradient>
          <linearGradient id="ks-leg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={BRAND_COLORS.redLight} />
            <stop offset="1" stopColor={BRAND_COLORS.redDeep} />
          </linearGradient>
          <radialGradient id="ks-glow">
            <stop offset="0" stopColor="#fff" stopOpacity=".95" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
        </defs>

        <g transform={`translate(${200 - ICON_SIZE / 2} ${110 - ICON_SIZE / 2}) scale(${ICON_SCALE})`}>
          <g className="ks-square">
            <path d={ICON_BACKGROUND} fill="url(#ks-bg)" />
          </g>
          <g className="ks-mark" transform="translate(160.24 91) scale(3.3)">
            <path className="ks-stem" d={ICON_MARK.stem} fill="url(#ks-stem)" />
            <path className="ks-arc" d={ICON_MARK.arc} fill="#fff" />
            <path className="ks-leg" d={ICON_MARK.leg} fill="url(#ks-leg)" />
          </g>
        </g>

        <circle className="ks-glow" cx="213" cy="126" r="46" fill="url(#ks-glow)" />
        <circle className="ks-ripple" cx="213" cy="126" r="40" fill="none" stroke={BRAND_COLORS.red} strokeWidth="1" />

        <g transform={`translate(${WORD_TX} ${WORD_TY}) scale(${WORD_SCALE})`}>
          <g className="ks-word-k">
            <g transform="translate(75 0) scale(7.4) translate(0 -100)">
              <path d={WORD_K.stem} className="ks-ink" />
              <path d={WORD_K.arc} className="ks-ink" />
              <path d={WORD_K.leg} fill={BRAND_COLORS.red} />
            </g>
          </g>
          {WORD_GLYPHS.map((glyph, index) => (
            <g key={glyph.key} transform={`translate(${glyph.dx} 0)`}>
              <path
                d={glyph.d}
                className={glyph.key === 'accent' ? 'ks-accent' : 'ks-glyph ks-ink'}
                style={glyph.key === 'accent' ? undefined : { animationDelay: `${2.3 + index * 0.1}s` }}
                fill={glyph.key === 'accent' ? BRAND_COLORS.red : undefined}
              />
            </g>
          ))}
        </g>
      </svg>
      <span className="ks-pro">PRO</span>
      <p className="ks-signature">
        une solution <strong>DANAEL SOLUTIONS</strong>
      </p>
    </div>
  )
}
