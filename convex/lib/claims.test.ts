import { describe, expect, it } from 'vitest'
import { extractClerkOrgContext, isValidEmail, normalizeEmail } from './claims'

describe('claims & identity helpers', () => {
  it('extracts org context from standard and Clerk v2 compact claims', () => {
    expect(extractClerkOrgContext(null)).toEqual({ orgId: null, orgRole: null, isOrgAdmin: false })
    expect(extractClerkOrgContext({ org_id: 'org_1', org_role: 'org:admin' })).toEqual({
      orgId: 'org_1',
      orgRole: 'org:admin',
      isOrgAdmin: true,
    })
    expect(extractClerkOrgContext({ o: { id: 'org_2', rol: 'admin' } })).toEqual({
      orgId: 'org_2',
      orgRole: 'admin',
      isOrgAdmin: true,
    })
    expect(extractClerkOrgContext({ o: { id: 'org_3', rol: 'basic_member' } })).toEqual({
      orgId: 'org_3',
      orgRole: 'basic_member',
      isOrgAdmin: false,
    })
  })

  it('normalizes and validates collaborator emails', () => {
    expect(normalizeEmail('  Alice@Example.COM  ')).toBe('alice@example.com')
    expect(isValidEmail('Alice@Example.COM')).toBe(true)
    expect(isValidEmail('invalid-email')).toBe(false)
    expect(isValidEmail('user@domain')).toBe(false)
  })
})
