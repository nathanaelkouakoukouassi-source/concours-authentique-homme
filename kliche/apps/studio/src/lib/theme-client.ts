'use client'

import { THEME_COOKIE, parseTheme, type Theme } from './theme'

export const THEME_EVENT = 'kliche-theme-change'

/** Applique le thème immédiatement et le mémorise sur cet appareil. */
export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; SameSite=Lax`
  window.dispatchEvent(new CustomEvent<Theme>(THEME_EVENT, { detail: theme }))
}

export function readTheme(): Theme {
  return parseTheme(document.documentElement.dataset.theme)
}
