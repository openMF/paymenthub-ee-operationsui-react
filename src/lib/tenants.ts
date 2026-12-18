import { getEnv } from '@/lib/runtime-config'
import { decodeJwtPayload } from '@/lib/keycloak/keycloak'

// The tenant lists came from the code (Gazelle's greenbank, bluebank, redbank), so any other deployment needed a new
// image (PHEE-556). Now:
// - the deployment's list is VITE_TENANTS (comma-separated) in env-config.js, or else the one VITE_TENANT_ID;
// - after login, the user's own tenants are the access token's `tenants` claim, when it has one.

/** A comma-separated list, trimmed, without blanks or repeats. */
export function parseTenantList(value: string | undefined): string[] {
  if (!value) return []
  return [...new Set(value.split(',').map((t) => t.trim()).filter(Boolean))]
}

/** The deployment's tenants: what the login page offers. Empty if none is configured. */
export function configuredTenants(): string[] {
  const list = parseTenantList(getEnv('VITE_TENANTS'))
  return list.length > 0 ? list : parseTenantList(getEnv('VITE_TENANT_ID'))
}

/** The token's `tenants` claim, or null if there is no token, it can't be read, or it has no such claim. */
export function tokenTenants(token: string | null | undefined): string[] | null {
  if (!token) return null
  try {
    const claim: unknown = decodeJwtPayload(token).tenants
    if (!Array.isArray(claim)) return null
    return parseTenantList(claim.filter((t): t is string => typeof t === 'string').join(','))
  } catch {
    return null
  }
}

/** The tenants this user can switch to: the token's claim if it has one, else the deployment's list. */
export function userTenants(token: string | null | undefined): string[] {
  return tokenTenants(token) ?? configuredTenants()
}

/** The tenant to use: the saved one if the user may use it, else the first they may. Null if they may use none. */
export function pickTenant(saved: string | null, allowed: string[]): string | null {
  if (saved && allowed.includes(saved)) return saved
  return allowed[0] ?? null
}
