export interface ClerkOrgContext {
  orgId: string | null
  orgRole: string | null
  isOrgAdmin: boolean
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function readNonEmptyString(
  source: Record<string, unknown> | null | undefined,
  ...keys: string[]
): string | null {
  if (!source) return null
  for (const key of keys) {
    const value = source[key]
    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim()
    }
  }
  return null
}

/** Normalizes email addresses for consistent collaborator indexing and lookup. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

/** Validates basic email syntax before collaborator lookup or invitation. */
export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(normalizeEmail(email))
}

/**
 * Extracts optional Clerk organization claims from either Convex UserIdentity
 * or Clerk JWT sessionClaims, supporting both standard JWT claims (`org_id`,
 * `org_role`) and Clerk Session Token v2 compact organization claims (`o.id`, `o.rol`).
 */
export function extractClerkOrgContext(
  claims: Record<string, unknown> | null | undefined
): ClerkOrgContext {
  if (!claims || typeof claims !== 'object') {
    return { orgId: null, orgRole: null, isOrgAdmin: false }
  }

  const compactOrg =
    claims.o && typeof claims.o === 'object' && !Array.isArray(claims.o)
      ? (claims.o as Record<string, unknown>)
      : null

  const orgId =
    readNonEmptyString(claims, 'org_id', 'orgId') ?? readNonEmptyString(compactOrg, 'id')
  const orgRole =
    readNonEmptyString(claims, 'org_role', 'orgRole') ?? readNonEmptyString(compactOrg, 'rol')

  return {
    orgId,
    orgRole,
    isOrgAdmin: orgRole === 'org:admin' || orgRole === 'admin',
  }
}
