import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import AppLayout from './AppLayout'

vi.mock('@/lib/keycloak/useAuth', () => ({
  useAuth: () => ({ user: { name: 'Operator' }, logout: vi.fn() }),
}))

// PHEE-536: switching tenant in the header only stored it; the page kept the previous tenant's data.
// A page here fetches with React Query and reads the tenant the way the API interceptor does.

function TenantPage() {
  const { data } = useQuery({
    queryKey: ['batches'],
    queryFn: async () => `batches of ${localStorage.getItem('tenant')}`,
  })
  return <p>{data ?? 'loading'}</p>
}

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('tenant', 'greenbank')
})

describe('AppLayout tenant switch', () => {
  it('refetches what is on screen for the new tenant', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/payment-hub']}>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/payment-hub" element={<TenantPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(await screen.findByText('batches of greenbank')).toBeInTheDocument()

    await userEvent.selectOptions(screen.getByLabelText('Tenant'), 'bluebank')

    expect(await screen.findByText('batches of bluebank')).toBeInTheDocument()
    expect(localStorage.getItem('tenant')).toBe('bluebank')
  })
})
