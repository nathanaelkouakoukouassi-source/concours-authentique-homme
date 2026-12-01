import { describe, expect, it } from 'vitest'
import {
  ALL_STUDIO_PERMISSIONS,
  SYSTEM_ROLE_TEMPLATES,
  effectivePermissions,
  hasAllPermissions,
  hasPermission,
  isStudioPermission,
  roleTemplate,
} from '../src/index'

describe('permissions', () => {
  it('le joker accorde toutes les permissions', () => {
    for (const permission of ALL_STUDIO_PERMISSIONS) {
      expect(hasPermission(['*'], permission)).toBe(true)
    }
  })

  it('refuse une permission non accordée', () => {
    expect(hasPermission(['studio.read'], 'studio.update')).toBe(false)
    expect(hasPermission([], 'dashboard.read')).toBe(false)
  })

  it('une permission `.all` implique la permission limitée', () => {
    expect(hasPermission(['events.read.all'], 'events.read')).toBe(true)
    expect(hasPermission(['events.read'], 'events.read.all')).toBe(false)
  })

  it('hasAllPermissions exige chaque permission', () => {
    expect(hasAllPermissions(['studio.read', 'studio.update'], ['studio.read', 'studio.update'])).toBe(true)
    expect(hasAllPermissions(['studio.read'], ['studio.read', 'studio.update'])).toBe(false)
  })

  it('les modèles de rôles ne référencent que des permissions connues', () => {
    for (const role of SYSTEM_ROLE_TEMPLATES) {
      for (const permission of role.permissions) {
        expect(permission === '*' || isStudioPermission(permission)).toBe(true)
      }
    }
  })

  it('seul le propriétaire est verrouillé et possède le joker', () => {
    expect(roleTemplate('owner').locked).toBe(true)
    expect(roleTemplate('owner').permissions).toEqual(['*'])
    const others = SYSTEM_ROLE_TEMPLATES.filter((role) => role.key !== 'owner')
    expect(others.every((role) => !role.locked && !role.permissions.includes('*'))).toBe(true)
  })

  it("l'administrateur studio n'a pas la facturation", () => {
    expect(hasPermission(roleTemplate('studio_admin').permissions, 'studio.billing.manage')).toBe(false)
    expect(hasPermission(roleTemplate('studio_admin').permissions, 'studio.update')).toBe(true)
  })

  it('le retoucheur ne voit pas les clients ni les finances', () => {
    const granted = roleTemplate('retoucher').permissions
    expect(hasPermission(granted, 'clients.read')).toBe(false)
    expect(hasPermission(granted, 'events.finance.read')).toBe(false)
  })

  it('effectivePermissions développe le joker', () => {
    expect(effectivePermissions(['*'])).toHaveLength(ALL_STUDIO_PERMISSIONS.length)
    expect(effectivePermissions(['events.read.all'])).toEqual(['events.read', 'events.read.all'])
  })
})
