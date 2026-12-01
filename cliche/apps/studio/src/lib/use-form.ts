'use client'

import { useCallback, useState, type FormEvent } from 'react'
import type { ZodType } from 'zod'
import { ApiError, errorMessage } from './api'

/**
 * État de formulaire minimal : valeurs, erreurs par champ (validation locale
 * avec le même schéma que l'API, puis erreurs renvoyées par l'API), envoi.
 */
export function useForm<TValues extends Record<string, unknown>, TOutput>(options: {
  initial: TValues
  schema: ZodType<TOutput>
  onSubmit: (values: TOutput) => Promise<void>
}) {
  const [values, setValues] = useState<TValues>(options.initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const set = useCallback(<K extends keyof TValues>(key: K, value: TValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }))
    setErrors((current) => {
      if (!current[key as string]) return current
      const next = { ...current }
      delete next[key as string]
      return next
    })
  }, [])

  const handleSubmit = async (event?: FormEvent) => {
    event?.preventDefault()
    setFormError(null)
    const parsed = options.schema.safeParse(values)
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const path = issue.path.join('.')
        fieldErrors[path] ??= issue.message
      }
      setErrors(fieldErrors)
      setFormError('Vérifiez les champs signalés.')
      return
    }
    setErrors({})
    setSubmitting(true)
    try {
      await options.onSubmit(parsed.data)
    } catch (error) {
      if (error instanceof ApiError && error.details.length > 0) setErrors(error.fieldErrors())
      setFormError(errorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  return { values, set, setValues, errors, formError, setFormError, submitting, handleSubmit }
}
