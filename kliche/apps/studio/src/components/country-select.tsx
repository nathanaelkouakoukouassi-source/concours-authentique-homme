'use client'

import { useEffect, useState, type SelectHTMLAttributes } from 'react'
import { countryOptions } from '@kliche/contracts'
import { Select } from '@kliche/ui'

/**
 * Sélecteur de pays. Les noms viennent d'Intl.DisplayNames, dont le résultat
 * diffère entre Node et les navigateurs : la liste complète est donc
 * construite après l'hydratation pour éviter tout écart de rendu.
 */
export function CountrySelect(props: SelectHTMLAttributes<HTMLSelectElement>) {
  const [options, setOptions] = useState<{ code: string; name: string }[] | null>(null)
  useEffect(() => setOptions(countryOptions('fr')), [])
  const current = typeof props.value === 'string' ? props.value : ''
  return (
    <Select {...props}>
      <option value="">Choisir un pays…</option>
      {options
        ? options.map((option) => (
            <option key={option.code} value={option.code}>
              {option.name}
            </option>
          ))
        : current
          ? <option value={current}>{current}</option>
          : null}
    </Select>
  )
}

/** Pays suggéré d'après la langue du navigateur (ex. fr-CI → CI), sinon vide. */
export function guessCountry(): string {
  if (typeof navigator === 'undefined') return ''
  for (const language of navigator.languages ?? [navigator.language]) {
    const region = language.split('-')[1]
    if (region && /^[A-Z]{2}$/.test(region.toUpperCase())) return region.toUpperCase()
  }
  return ''
}
