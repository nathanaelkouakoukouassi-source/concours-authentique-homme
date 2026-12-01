import { hash, verify } from '@node-rs/argon2'

/** Algorithm.Argon2id (const enum non importable avec isolatedModules). */
const ARGON2ID = 2

/**
 * Hachage des mots de passe : Argon2id, paramètres recommandés par l'OWASP
 * (m = 19 Mio, t = 2, p = 1).
 */
const OPTIONS = {
  algorithm: ARGON2ID,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const

export const PASSWORD_MIN_LENGTH = 10
export const PASSWORD_MAX_LENGTH = 128

export function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS)
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password)
  } catch {
    return false
  }
}

let dummyHash: Promise<string> | null = null

/**
 * Vérification factice pour un compte inexistant : le temps de réponse reste
 * identique, ce qui empêche de deviner quelles adresses possèdent un compte.
 */
export async function verifyDummyPassword(password: string): Promise<false> {
  dummyHash ??= hashPassword('cliche-dummy-password-for-timing')
  await verifyPassword(await dummyHash, password)
  return false
}
