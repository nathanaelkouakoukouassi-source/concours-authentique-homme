import { currencyDecimals } from '@kliche/contracts'

/** Montant en unités mineures → texte localisé (« 250 000 F CFA », « 1 250,50 € »). */
export function formatMoney(minor: number | null | undefined, currency: string): string {
  if (minor == null) return '—'
  const decimals = currencyDecimals(currency)
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency, minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(
    minor / 10 ** decimals,
  )
}

/** Saisie (« 1 250,50 ») → unités mineures ; null si vide ; NaN si invalide. */
export function parseMoney(input: string, currency: string): number | null {
  const cleaned = input.replace(/[\s  ]/g, '').replace(',', '.')
  if (cleaned === '') return null
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return Number.NaN
  const decimals = currencyDecimals(currency)
  return Math.round(Number(cleaned) * 10 ** decimals)
}

export function minorToInput(minor: number | null | undefined, currency: string): string {
  if (minor == null) return ''
  const decimals = currencyDecimals(currency)
  return (minor / 10 ** decimals).toFixed(decimals).replace('.', ',')
}
