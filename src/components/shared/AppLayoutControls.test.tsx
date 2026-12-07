import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

// PHEE-538: controls with no function (language, notifications, search, help), an Audit Trails entry that
// was a 404, and two sidebar entries for the one Users and Roles screen.
vi.mock('@/lib/keycloak/useAuth', () => ({ useAuth: () => ({ user: { name: 'Ops', email: 'ops@example.test' }, logout: vi.fn() }) }))

const { default: AppLayout } = await import('./AppLayout')

function renderLayout() {
  // AppLayout uses the query client (a tenant switch refetches the page's data, PHEE-536)
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/payment-hub']}>
        <Routes>
          <Route path="/" element={<AppLayout />}>
            <Route path="payment-hub" element={<p>page</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('AppLayout controls', () => {
  it('has no controls that do nothing', () => {
    renderLayout()
    for (const name of ['Language', 'Notifications', 'Search', 'Help']) {
      expect(screen.queryByLabelText(name)).toBeNull()
    }
    expect(screen.getByLabelText('Tenant')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'User menu' })).toBeInTheDocument()
  })

  it('has one sidebar entry per screen, and none that leads nowhere', () => {
    renderLayout()
    const links = within(screen.getByRole('navigation')).getAllByRole('link')
    const targets = links.map((a) => a.getAttribute('href'))
    expect(new Set(targets).size).toBe(targets.length)
    expect(targets).not.toContain('/audit')
    expect(screen.getByRole('link', { name: 'Users & Roles' })).toHaveAttribute('href', '/rbac')
    expect(screen.getByRole('link', { name: 'Reporting' })).toHaveAttribute('href', '/reporting')
  })
})
