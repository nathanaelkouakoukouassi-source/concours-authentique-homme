'use client'

import { useEffect, useState } from 'react'

/** Jeton déjà extrait pour un chemin donné (survit au double montage de React en mode strict). */
const captured = new Map<string, string>()

/**
 * Lit le jeton placé dans le fragment de l'URL (#token=…) puis l'efface de la
 * barre d'adresse : il n'est jamais envoyé au serveur web, ni conservé dans
 * l'historique, ni transmis par l'en-tête Referer.
 * `undefined` = lecture en cours, `null` = absent.
 */
export function useHashToken(): string | null | undefined {
  const [token, setToken] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    const path = window.location.pathname
    const fromHash = new URLSearchParams(window.location.hash.slice(1)).get('token')
    if (fromHash) {
      captured.set(path, fromHash)
      window.history.replaceState(null, '', path)
    }
    const value = fromHash ?? captured.get(path) ?? null
    setToken(value && value.length >= 20 ? value : null)
  }, [])
  return token
}

const inflight = new Map<string, Promise<unknown>>()

/** Exécute une seule fois une action liée à un jeton à usage unique, même si l'effet est rejoué. */
export function once<T>(key: string, action: () => Promise<T>): Promise<T> {
  if (!inflight.has(key)) inflight.set(key, action())
  return inflight.get(key) as Promise<T>
}
