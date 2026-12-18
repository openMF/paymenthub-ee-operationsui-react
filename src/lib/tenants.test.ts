import { afterEach, describe, expect, it } from 'vitest'
import { configuredTenants, parseTenantList, pickTenant, tokenTenants, userTenants } from '@/lib/tenants'

// PHEE-556: the tenant lists come from the deployment and the user's token, not from the code
function tokenWith(claims: Record<string, unknown>): string {
  const payload = btoa(JSON.stringify(claims)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return `header.${payload}.signature`
}

const saved = window.__RUNTIME_CONFIG__

afterEach(() => {
  window.__RUNTIME_CONFIG__ = saved
})

describe('tenants', () => {
  it('takes the login list from VITE_TENANTS', () => {
    window.__RUNTIME_CONFIG__ = { VITE_TENANTS: ' a, b ,a,, ' }
    expect(configuredTenants()).toEqual(['a', 'b'])
  })

  it('falls back to the one VITE_TENANT_ID, and is empty when neither is set', () => {
    window.__RUNTIME_CONFIG__ = { VITE_TENANT_ID: 'solo' }
    expect(configuredTenants()).toEqual(['solo'])
    window.__RUNTIME_CONFIG__ = {}
    expect(parseTenantList(undefined)).toEqual([])
    expect(configuredTenants()).toEqual([])
  })

  it("offers only the token's tenants after login", () => {
    window.__RUNTIME_CONFIG__ = { VITE_TENANTS: 'greenbank,bluebank,redbank' }
    const token = tokenWith({ tenants: ['greenbank'] })
    expect(tokenTenants(token)).toEqual(['greenbank'])
    expect(userTenants(token)).toEqual(['greenbank'])
    expect(pickTenant('redbank', userTenants(token))).toBe('greenbank')
  })

  it('uses the deployment list when the token has no claim or none can be read', () => {
    window.__RUNTIME_CONFIG__ = { VITE_TENANTS: 'a,b' }
    expect(userTenants(tokenWith({ sub: 'u' }))).toEqual(['a', 'b'])
    expect(userTenants('not-a-token')).toEqual(['a', 'b'])
    expect(userTenants(undefined)).toEqual(['a', 'b'])
  })

  it('gives no tenant to a user whose claim is empty', () => {
    expect(userTenants(tokenWith({ tenants: [] }))).toEqual([])
    expect(pickTenant('a', [])).toBeNull()
  })
})
