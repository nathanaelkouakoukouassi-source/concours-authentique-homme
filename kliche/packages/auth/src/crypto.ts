import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

/** Jeton aléatoire de 256 bits, encodé en base64url (43 caractères). */
export function generateToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url')
}

/** Empreinte SHA-256 d'un jeton : c'est elle qui est stockée en base. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex')
}

/** HMAC-SHA256 avec la clé serveur (pseudonymisation d'IP, etc.). */
export function keyedHash(secret: string, value: string, context: string): string {
  return createHmac('sha256', secret).update(`${context}:${value}`, 'utf8').digest('hex')
}

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  return left.length === right.length && timingSafeEqual(left, right)
}
