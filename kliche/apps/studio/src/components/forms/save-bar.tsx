'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { Check } from 'lucide-react'
import { Alert, Button } from '@kliche/ui'

/** Bas de formulaire : erreur globale, confirmation d'enregistrement, bouton. */
export function SaveBar({ formError, submitting, savedAt, label = 'Enregistrer', disabled, extra, onSubmit }: { formError: string | null; submitting: boolean; savedAt: number | null; label?: string; disabled?: boolean; extra?: ReactNode; onSubmit?: () => void }) {
  const [showSaved, setShowSaved] = useState(false)
  useEffect(() => {
    if (!savedAt) return
    setShowSaved(true)
    const timer = setTimeout(() => setShowSaved(false), 3000)
    return () => clearTimeout(timer)
  }, [savedAt])
  return (
    <div className="space-y-4">
      {formError ? <Alert tone="danger">{formError}</Alert> : null}
      <div className="flex flex-wrap items-center justify-end gap-3">
        <span role="status" className="text-sm text-success">
          {showSaved ? (
            <span className="inline-flex items-center gap-1.5">
              <Check className="size-4" aria-hidden="true" /> Enregistré
            </span>
          ) : null}
        </span>
        {extra}
        <Button type={onSubmit ? 'button' : 'submit'} onClick={onSubmit} loading={submitting} disabled={disabled}>
          {label}
        </Button>
      </div>
    </div>
  )
}
