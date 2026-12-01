import { describe, expect, it } from 'vitest'
import { generateToken, hashPassword, hashToken, keyedHash, safeEqual, verifyDummyPassword, verifyPassword } from '../src/index'

describe('crypto', () => {
  it('génère des jetons imprévisibles de 256 bits', () => {
    const tokens = new Set(Array.from({ length: 200 }, () => generateToken()))
    expect(tokens.size).toBe(200)
    for (const token of tokens) expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/)
  })

  it('hashToken est déterministe et ne révèle pas le jeton', () => {
    const token = generateToken()
    expect(hashToken(token)).toBe(hashToken(token))
    expect(hashToken(token)).not.toContain(token)
    expect(hashToken(token)).toMatch(/^[a-f0-9]{64}$/)
  })

  it('keyedHash dépend de la clé et du contexte', () => {
    expect(keyedHash('a'.repeat(32), '1.2.3.4', 'ip')).not.toBe(keyedHash('b'.repeat(32), '1.2.3.4', 'ip'))
    expect(keyedHash('a'.repeat(32), '1.2.3.4', 'ip')).not.toBe(keyedHash('a'.repeat(32), '1.2.3.4', 'other'))
  })

  it('safeEqual compare sans court-circuit', () => {
    expect(safeEqual('abc', 'abc')).toBe(true)
    expect(safeEqual('abc', 'abd')).toBe(false)
    expect(safeEqual('abc', 'abcd')).toBe(false)
  })
})

describe('mots de passe', () => {
  it('hache en Argon2id et vérifie', async () => {
    const hash = await hashPassword('un mot de passe solide')
    expect(hash.startsWith('$argon2id$')).toBe(true)
    expect(await verifyPassword(hash, 'un mot de passe solide')).toBe(true)
    expect(await verifyPassword(hash, 'un autre mot de passe')).toBe(false)
  })

  it('deux hachages du même mot de passe diffèrent (sel)', async () => {
    expect(await hashPassword('identique-identique')).not.toBe(await hashPassword('identique-identique'))
  })

  it('un hachage corrompu ne lève pas d’exception', async () => {
    expect(await verifyPassword('pas-un-hash', 'x')).toBe(false)
  })

  it('la vérification factice renvoie toujours faux', async () => {
    expect(await verifyDummyPassword('kliche-dummy-password-for-timing')).toBe(false)
  })
})
