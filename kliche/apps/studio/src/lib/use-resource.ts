'use client'

import { useCallback, useEffect, useState } from 'react'
import { api, errorMessage } from './api'

/** Charge une ressource de l'API avec états de chargement et d'erreur. */
export function useResource<T>(path: string) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const reload = useCallback(() => {
    setError(null)
    api<T>(path)
      .then(setData)
      .catch((reason: unknown) => setError(errorMessage(reason)))
  }, [path])
  useEffect(reload, [reload])
  return { data, error, reload, setData }
}
