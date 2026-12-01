'use client'

import { useEffect, useState } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'
import { SegmentedControl } from '@kliche/ui'
import type { Theme } from '@/lib/theme'
import { THEME_EVENT, applyTheme, readTheme } from '@/lib/theme-client'

/** Thème clair / sombre / automatique, mémorisé sur cet appareil. */
export function ThemeSwitcher({ initial, className }: { initial: Theme; className?: string }) {
  const [theme, setTheme] = useState<Theme>(initial)
  useEffect(() => {
    setTheme(readTheme())
    const onChange = (event: Event) => setTheme((event as CustomEvent<Theme>).detail)
    window.addEventListener(THEME_EVENT, onChange)
    return () => window.removeEventListener(THEME_EVENT, onChange)
  }, [])
  return (
    <SegmentedControl
      label="Thème de l’interface"
      value={theme}
      onChange={applyTheme}
      className={className}
      options={[
        { value: 'light', label: <span className="inline-flex items-center gap-1"><Sun className="size-3.5" aria-hidden="true" />Clair</span> },
        { value: 'dark', label: <span className="inline-flex items-center gap-1"><Moon className="size-3.5" aria-hidden="true" />Sombre</span> },
        { value: 'system', label: <span className="inline-flex items-center gap-1"><Monitor className="size-3.5" aria-hidden="true" />Auto</span> },
      ]}
    />
  )
}
