'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { Button } from '@kliche/ui'

/** Action destructive en deux temps : un premier clic demande confirmation. */
export function ConfirmButton({ children, confirmLabel, onConfirm }: { children: ReactNode; confirmLabel: string; onConfirm: () => Promise<void> }) {
  const [armed, setArmed] = useState(false)
  const [pending, setPending] = useState(false)
  useEffect(() => {
    if (!armed) return
    const timer = setTimeout(() => setArmed(false), 5000)
    return () => clearTimeout(timer)
  }, [armed])
  if (!armed) {
    return (
      <Button variant="danger" size="sm" onClick={() => setArmed(true)}>
        {children}
      </Button>
    )
  }
  return (
    <span className="inline-flex items-center gap-2">
      <Button variant="ghost" size="sm" onClick={() => setArmed(false)}>
        Annuler
      </Button>
      <Button
        variant="danger"
        size="sm"
        loading={pending}
        onClick={async () => {
          setPending(true)
          try {
            await onConfirm()
          } finally {
            setPending(false)
          }
        }}
      >
        {confirmLabel}
      </Button>
    </span>
  )
}
