import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import type { ReactNode } from 'react'
import type { MainBatch } from './types'

// PHEE-534: every screen summed the first page of batches the BFF returns (10), so the Dashboard said 10
// batches when the BFF had 36, and older batches couldn't be reached.
vi.mock('@/lib/api/paymentHub', () => ({
  fetchMainBatches: vi.fn(),
  fetchTransfers: vi.fn().mockResolvedValue({ content: [] }),
  LATEST_BATCHES: 100,
}))

const api = await import('@/lib/api/paymentHub')
const { default: MainBatchesTab } = await import('./MainBatchesTab')
const { default: Dashboard } = await import('@/pages/Dashboard')
const { default: Reporting } = await import('@/modules/reporting/Reporting')

function batch(n: number): MainBatch {
  return {
    id: n, batchId: `batch-${n}`, totalTransactions: 4, ongoing: 0, failed: 0, completed: 4, totalAmount: 52,
    completedAmount: 52, payerFsp: 'greenbank', status: n % 25 === 0 ? 'FAILED' : 'COMPLETED', startedAt: null, completedAt: null,
    registeringInstitutionId: null, correlationId: `c-${n}`,
  } as MainBatch
}

function renderWithClient(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.resetAllMocks()
  // 136 batches in the BFF, more than the 100 the dashboards load, served a page at a time
  vi.mocked(api.fetchMainBatches).mockImplementation(async ({ offset = 0, limit = 10 } = {}) => ({
    data: Array.from({ length: Math.max(0, Math.min(limit, 136 - offset)) }, (_, i) => batch(offset + i + 1)),
    totalBatches: 136,
    totalTransactions: 544,
    totalAmount: 7072,
    totalsByCurrency: [],
  }))
})

describe('batch totals and paging', () => {
  it('the Dashboard shows the BFF totals over every batch, not the first page', async () => {
    renderWithClient(<Dashboard />)

    // summing the 100 batches loaded would say 100 / 400 / 5,200
    expect(await screen.findByText('136')).toBeInTheDocument()
    expect(screen.getByText('544')).toBeInTheDocument()
    expect(screen.getByText(/7,072/)).toBeInTheDocument()
    expect(screen.getByText('Of the latest 100')).toBeInTheDocument()
  })

  // PHEE-529: batches in two currencies have no single total; each currency is shown, and each row its own
  it('the Dashboard shows a total per currency, and each batch with its currency', async () => {
    vi.mocked(api.fetchMainBatches).mockResolvedValue({
      data: [{ ...batch(1), totalAmount: 26.75, currency: 'USD' }, { ...batch(2), totalAmount: 1000, currency: 'KES' }],
      totalBatches: 2,
      totalTransactions: 8,
      totalAmount: null,
      totalsByCurrency: [
        { currency: 'KES', batches: 1, totalAmount: 1000, totalApprovedAmount: 0 },
        { currency: 'USD', batches: 1, totalAmount: 26.75, totalApprovedAmount: 0 },
      ],
    })

    renderWithClient(<Dashboard />)

    expect(await screen.findByText('1,000.00 KES · 26.75 USD')).toBeInTheDocument()
    expect(screen.getByText('26.75 USD')).toBeInTheDocument()
    expect(screen.getByText('1,000.00 KES')).toBeInTheDocument()
  })

  it('the batch list pages through the BFF, so older batches can be reached', async () => {
    renderWithClient(<MainBatchesTab />)
    expect(await screen.findByText('1–10 of 136')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))

    expect(await screen.findByText('11–20 of 136')).toBeInTheDocument()
    expect(api.fetchMainBatches).toHaveBeenLastCalledWith({ offset: 10, limit: 10 })
    expect(screen.getByText('batch-11')).toBeInTheDocument()
  })

  it('with a status chosen, the list filters the latest batches and says so', async () => {
    renderWithClient(<MainBatchesTab />)
    await screen.findByText('1–10 of 136')

    await userEvent.click(screen.getByRole('button', { name: 'Rejected' }))

    // batches 25, 50, 75 and 100 of the latest 100 failed
    expect(await screen.findByText('1–4 of 4 in the latest 100')).toBeInTheDocument()
    expect(screen.getByText('batch-25')).toBeInTheDocument()
  })

  it('Reporting shows the BFF totals and says its rates cover the latest batches', async () => {
    renderWithClient(<Reporting />)

    expect(await screen.findByText('544')).toBeInTheDocument()
    expect(screen.getByText(/7,072/)).toBeInTheDocument()
    expect(screen.getByText('Success Rate (latest 100)')).toBeInTheDocument()
  })
})
