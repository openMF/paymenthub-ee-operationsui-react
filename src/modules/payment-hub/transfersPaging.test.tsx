import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import type { Transfer } from './types'

// PHEE-535: the Transfers tab fetched one page of 20 and filtered and paged it in the browser, so older
// transfers never showed and the filters missed them; there was no payee column.
vi.mock('@/lib/api/paymentHub', () => ({ fetchTransfers: vi.fn() }))

const api = await import('@/lib/api/paymentHub')
const { default: TransfersTab } = await import('./TransfersTab')

function transfer(n: number, status: string): Transfer {
  return {
    id: n, transactionId: `tx-${n}`, startedAt: null, completedAt: null, status, statusDetail: null,
    payeeDfspId: 'bluebank', payeePartyId: `payee-${n}`, payeePartyIdType: 'MSISDN', payerDfspId: 'greenbank',
    payerPartyId: 'payer', payerPartyIdType: 'MSISDN', amount: '10', currency: 'USD', direction: 'OUTGOING',
    errorInformation: null, batchId: null, clientCorrelationId: null,
    // PHEE-539: transfer 2 has no workflow key, so it has no detail link
    workflowInstanceKey: n === 2 ? null : `22517998137${String(n).padStart(5, '0')}`,
  }
}

const ALL = Array.from({ length: 45 }, (_, i) => transfer(i + 1, i % 9 === 0 ? 'FAILED' : 'COMPLETED'))

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(api.fetchTransfers).mockImplementation(async ({ page = 0, size = 20, status } = {}) => {
    const matching = ALL.filter((t) => !status || t.status === status)
    return { content: matching.slice(page * size, page * size + size), totalElements: matching.length }
  })
})

function renderTab() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <TransfersTab />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Transfers tab', () => {
  it('pages through the BFF and shows the payee', async () => {
    renderTab()
    expect(await screen.findByText('1–10 of 45')).toBeInTheDocument()
    expect(screen.getByText('payee-1')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))

    expect(await screen.findByText('11–20 of 45')).toBeInTheDocument()
    expect(api.fetchTransfers).toHaveBeenLastCalledWith({ page: 1, size: 10, status: undefined, payerDfspId: undefined })
    expect(screen.getByText('tx-11')).toBeInTheDocument()
  })

  it('asks the BFF for the status, so every matching transfer is counted, not only this page', async () => {
    renderTab()
    await screen.findByText('1–10 of 45')

    await userEvent.click(screen.getByRole('button', { name: 'FAILED' }))

    expect(await screen.findByText('1–5 of 5')).toBeInTheDocument()
    expect(api.fetchTransfers).toHaveBeenLastCalledWith({ page: 0, size: 10, status: 'FAILED', payerDfspId: undefined })
  })

  it('links a transfer to its detail page by its workflow key (PHEE-539)', async () => {
    renderTab()
    const link = await screen.findByRole('link', { name: 'tx-1' })
    expect(link).toHaveAttribute('href', '/payment-hub/transfer/2251799813700001')
    expect(screen.getByText('tx-2').closest('a')).toBeNull()
  })
})
