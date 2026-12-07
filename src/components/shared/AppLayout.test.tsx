import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom'
import { act } from 'react'
import AppLayout from './AppLayout'

vi.mock('@/lib/keycloak/useAuth', () => ({
  useAuth: () => ({ user: { name: 'Operator' }, logout: vi.fn() }),
}))

// PHEE-536: switching tenant in the header only stored it; the page kept the previous tenant's data.
// A page here fetches with React Query and reads the tenant the way the API interceptor does.

let release: (() => void) | null = null

function TenantPage() {
  const { data } = useQuery({
    queryKey: ['batches'],
    queryFn: async () => {
      const tenant = localStorage.getItem('tenant')
      // the first load answers at once; a refetch waits until the test releases it
      if (tenant !== 'greenbank') await new Promise<void>((resolve) => (release = resolve))
      return `batches of ${tenant}`
    },
  })
  return <p>{data ?? 'loading'}</p>
}

function BatchPage() {
  const { batchId } = useParams()
  return <p>batch {batchId}</p>
}

function TransferPage() {
  const { workflowInstanceKey } = useParams()
  return <p>transfer {workflowInstanceKey}</p>
}

function renderAt(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/payment-hub" element={<TenantPage />} />
            <Route path="/payment-hub/batch/:batchId" element={<BatchPage />} />
            <Route path="/payment-hub/transfer/:workflowInstanceKey" element={<TransferPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('tenant', 'greenbank')
})

describe('AppLayout tenant switch', () => {
  it("drops the previous tenant's data at once and refetches for the new one", async () => {
    renderAt('/payment-hub')
    expect(await screen.findByText('batches of greenbank')).toBeInTheDocument()

    await userEvent.selectOptions(screen.getByLabelText('Tenant'), 'bluebank')

    // not greenbank's data under bluebank's name while the refetch runs
    expect(screen.queryByText('batches of greenbank')).toBeNull()
    expect(screen.getByText('loading')).toBeInTheDocument()
    await act(async () => release?.())
    expect(await screen.findByText('batches of bluebank')).toBeInTheDocument()
    expect(localStorage.getItem('tenant')).toBe('bluebank')
  })

  it("leaves a batch's detail page, which shows the previous tenant's batch, for the list", async () => {
    renderAt('/payment-hub/batch/B-1')
    expect(await screen.findByText('batch B-1')).toBeInTheDocument()

    await userEvent.selectOptions(screen.getByLabelText('Tenant'), 'bluebank')

    expect(screen.queryByText('batch B-1')).toBeNull()
    expect(await screen.findByText('loading')).toBeInTheDocument()
    await act(async () => release?.())
  })

  it("leaves a transfer's detail page for the list too", async () => {
    renderAt('/payment-hub/transfer/2251799813685249')
    expect(await screen.findByText('transfer 2251799813685249')).toBeInTheDocument()

    await userEvent.selectOptions(screen.getByLabelText('Tenant'), 'bluebank')

    expect(screen.queryByText('transfer 2251799813685249')).toBeNull()
    expect(await screen.findByText('loading')).toBeInTheDocument()
    await act(async () => release?.())
  })

  it('follows a tenant switch made in another tab', async () => {
    renderAt('/payment-hub')
    expect(await screen.findByText('batches of greenbank')).toBeInTheDocument()

    localStorage.setItem('tenant', 'redbank')
    await act(async () => window.dispatchEvent(new StorageEvent('storage', { key: 'tenant', newValue: 'redbank' })))

    expect((screen.getByLabelText('Tenant') as HTMLSelectElement).value).toBe('redbank')
    await act(async () => release?.())
    expect(await screen.findByText('batches of redbank')).toBeInTheDocument()
  })
})
