import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Login from './Login'
import ToastProvider from '@/components/shared/ToastProvider'

// PHEE-556: the login page offers the deployment's tenants, and refuses one the user's token doesn't list
function tokenWith(claims: Record<string, unknown>): string {
  const payload = btoa(JSON.stringify(claims)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return `header.${payload}.signature`
}

function renderLogin() {
  render(
    <ToastProvider>
      <Login />
    </ToastProvider>,
  )
}

async function signIn() {
  await userEvent.type(screen.getByLabelText('Username'), 'operator')
  await userEvent.type(screen.getByLabelText('Password'), 'secret')
  await userEvent.click(screen.getByRole('button', { name: 'Sign In' }))
}

beforeEach(() => {
  localStorage.clear()
  window.__RUNTIME_CONFIG__ = { VITE_KEYCLOAK_URL: 'https://kc.example.test', VITE_KEYCLOAK_REALM: 'r', VITE_TENANTS: 'greenbank,redbank' }
})

afterEach(() => {
  vi.restoreAllMocks()
  delete window.__RUNTIME_CONFIG__
})

describe('Login tenants', () => {
  it('says so, and offers no sign-in, when no tenant is configured', () => {
    window.__RUNTIME_CONFIG__ = { VITE_KEYCLOAK_URL: 'https://kc.example.test' }
    renderLogin()
    expect(screen.getByRole('alert')).toHaveTextContent('No tenants are configured for this deployment')
    expect(screen.getByRole('button', { name: 'Sign In' })).toBeDisabled()
  })

  it("refuses a tenant the user's token doesn't list, and keeps no token", async () => {
    localStorage.setItem('defaultTenant', 'redbank')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ access_token: tokenWith({ tenants: ['greenbank'] }) })),
    )
    renderLogin()
    await signIn()
    expect(await screen.findByText("This user can't use redbank. Their tenants: greenbank")).toBeInTheDocument()
    expect(localStorage.getItem('kc_token')).toBeNull()
    expect(localStorage.getItem('tenant')).toBeNull()
  })

  it('asks for a tenant before signing in', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    renderLogin()
    await signIn()
    expect(await screen.findByText('Select a tenant')).toBeInTheDocument()
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})
