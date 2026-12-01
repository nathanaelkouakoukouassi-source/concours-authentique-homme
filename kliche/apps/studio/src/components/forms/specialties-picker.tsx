'use client'

import { Check } from 'lucide-react'
import { PHOTOGRAPHY_TYPES, type PhotographyType } from '@kliche/contracts'
import { cn } from '@kliche/ui'

export function SpecialtiesPicker({ value, onChange, labelledBy }: { value: string[]; onChange: (value: PhotographyType[]) => void; labelledBy?: string }) {
  const toggle = (key: PhotographyType) => {
    const next = value.includes(key) ? value.filter((item) => item !== key) : [...value, key]
    onChange(next as PhotographyType[])
  }
  return (
    <div role="group" aria-labelledby={labelledBy} className="flex flex-wrap gap-2">
      {PHOTOGRAPHY_TYPES.map((type) => {
        const selected = value.includes(type.key)
        return (
          <button
            key={type.key}
            type="button"
            aria-pressed={selected}
            onClick={() => toggle(type.key)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition-colors',
              selected ? 'border-ink bg-ink text-on-ink' : 'border-line-strong bg-surface text-ink-soft hover:border-ink hover:text-ink',
            )}
          >
            {selected ? <Check className="size-3.5" aria-hidden="true" /> : null}
            {type.label}
          </button>
        )
      })}
    </div>
  )
}
