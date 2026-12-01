import { describe, expect, it } from 'vitest'
import {
  COUNTRY_CODES,
  changePasswordInputSchema,
  countryOptions,
  emailSchema,
  phoneSchema,
  registerInputSchema,
  updatePhotographerProfileInputSchema,
} from '../src/index'

const validRegistration = {
  firstName: 'Awa',
  lastName: 'Koné',
  professionalName: 'Awa Koné Photographie',
  email: '  Awa.Kone@Example.com ',
  phone: '+225 07 00 00 00 00',
  password: 'lumiere-douce-2026',
  passwordConfirmation: 'lumiere-douce-2026',
  country: 'ci',
  city: 'Abidjan',
  acceptTerms: true,
  acceptPrivacy: true,
}

describe('inscription', () => {
  it('normalise email et pays', () => {
    const parsed = registerInputSchema.parse(validRegistration)
    expect(parsed.email).toBe('awa.kone@example.com')
    expect(parsed.country).toBe('CI')
  })

  it('exige la confirmation identique', () => {
    const result = registerInputSchema.safeParse({ ...validRegistration, passwordConfirmation: 'autre-chose-123' })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.path).toEqual(['passwordConfirmation'])
  })

  it('exige l’acceptation des conditions et de la politique', () => {
    expect(registerInputSchema.safeParse({ ...validRegistration, acceptTerms: false }).success).toBe(false)
    expect(registerInputSchema.safeParse({ ...validRegistration, acceptPrivacy: false }).success).toBe(false)
  })

  it('refuse un mot de passe trop court', () => {
    const result = registerInputSchema.safeParse({ ...validRegistration, password: 'court', passwordConfirmation: 'court' })
    expect(result.success).toBe(false)
  })

  it('refuse un pays inconnu', () => {
    expect(registerInputSchema.safeParse({ ...validRegistration, country: 'XX' }).success).toBe(false)
  })
})

describe('champs communs', () => {
  it('valide les numéros de téléphone', () => {
    expect(phoneSchema.safeParse('+225 07 00 00 00 00').success).toBe(true)
    expect(phoneSchema.safeParse('06.12.34.56.78').success).toBe(true)
    expect(phoneSchema.safeParse('abc').success).toBe(false)
    expect(phoneSchema.safeParse('123').success).toBe(false)
  })

  it('valide les emails', () => {
    expect(emailSchema.safeParse('pas-un-email').success).toBe(false)
  })

  it('liste 249 pays avec des noms en français', () => {
    expect(COUNTRY_CODES).toHaveLength(249)
    const options = countryOptions('fr')
    expect(options.find((option) => option.code === 'CI')?.name).toBe('Côte d’Ivoire')
  })

  it('le changement de mot de passe exige un nouveau mot de passe différent', () => {
    const result = changePasswordInputSchema.safeParse({
      currentPassword: 'ancien-mot-de-passe',
      newPassword: 'ancien-mot-de-passe',
      newPasswordConfirmation: 'ancien-mot-de-passe',
    })
    expect(result.success).toBe(false)
  })

  it('le profil convertit les chaînes vides en null et dédoublonne les spécialités', () => {
    const parsed = updatePhotographerProfileInputSchema.parse({
      website: '',
      instagram: '@awa.photo',
      specialties: ['wedding', 'wedding', 'portrait'],
    })
    expect(parsed.website).toBeNull()
    expect(parsed.instagram).toBe('awa.photo')
    expect(parsed.specialties).toEqual(['wedding', 'portrait'])
  })
})
