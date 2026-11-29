import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { AxiosError, AxiosHeaders } from 'axios'
import type { TransactionRequest } from './types'

// PHEE-540: the bff lists requests to pay (GET /transactionRequests); the Ops UI had no screen for them.
vi.mock('@/lib/api/paymentHub', () => ({ fetchTransactionRequests: vi.fn() }))

const api = await import('@/lib/api/paymentHub')
const { default: TransactionRequestsTab } = await import('./TransactionRequestsTab')

function request(n: number, state: string): TransactionRequest {
  return {
    id: n, workflowInstanceKey: String(n), transactionId: `tr-${n}`, startedAt: null, completedAt: null, state,
    payeeDfspId: 'bluebank', payeePartyId: `payee-${n}`, payeePartyIdType: 'MSISDN', payerDfspId: 'greenbank',
    payerPartyId: 'payer', payerPartyIdType: 'MSISDN', amount: 12.5, currency: 'USD', direction: 'INCOMING',
    scenario: 'PAYMENT', clientCorrelationId: null, errorInformation: n === 3 ? 'payer rejected' : null,
  }
}

const ALL = Array.from({ length: 13 }, (_, i) => request(i + 1, i % 4 === 0 ? 'REJECTED' : 'SUCCESS'))

function renderTab() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter><TransactionRequestsTab /></MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Transaction Requests tab', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(api.fetchTransactionRequests).mockImplementation(async ({ page = 0, size = 20, state } = {}) => {
      const matching = ALL.filter((r) => !state || r.state === state)
      return { content: matching.slice(page * size, page * size + size), totalElements: matching.length }
    })
  })

  it('lists the requests a page at a time, with parties, amount and error', async () => {
    renderTab()
    expect(await screen.findByText('1–10 of 13')).toBeInTheDocument()
    expect(screen.getByText('tr-1')).toBeInTheDocument()
    expect(screen.getAllByText('12.50 USD')).toHaveLength(10)
    expect(screen.getByText('MSISDN payee-1')).toBeInTheDocument()
    expect(screen.getByText('payer rejected')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))

    expect(await screen.findByText('11–13 of 13')).toBeInTheDocument()
    expect(api.fetchTransactionRequests).toHaveBeenLastCalledWith({ page: 1, size: 10, state: undefined, payerDfspId: undefined })
  })

  it('says there are none when the tenant has none (as on Gazelle)', async () => {
    vi.mocked(api.fetchTransactionRequests).mockResolvedValue({ content: [], totalElements: 0 })
    renderTab()
    expect(await screen.findByText('No transaction requests.')).toBeInTheDocument()
    expect(screen.getByText('0–0 of 0')).toBeInTheDocument()
  })

  it('shows the error, not an empty list, when the bff fails', async () => {
    const headers = new AxiosHeaders()
    vi.mocked(api.fetchTransactionRequests).mockRejectedValue(new AxiosError('Request failed with status code 403', 'ERR_BAD_REQUEST',
      undefined, undefined, { status: 403, statusText: 'Forbidden', headers, config: { headers }, data: {} }))
    renderTab()
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load transaction requests: HTTP 403 Forbidden')
    expect(screen.getByText('No transaction requests loaded.')).toBeInTheDocument()
  })

  it('asks the bff for the chosen state, from the first page', async () => {
    // Radix Select uses pointer capture and scrollIntoView, which jsdom lacks
    Element.prototype.hasPointerCapture ??= () => false
    Element.prototype.releasePointerCapture ??= () => {}
    Element.prototype.scrollIntoView ??= () => {}
    renderTab()
    await screen.findByText('1–10 of 13')
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))
    await screen.findByText('11–13 of 13')

    await userEvent.click(screen.getByRole('combobox', { name: 'State' }))
    await userEvent.click(await screen.findByRole('option', { name: 'REJECTED' }))

    expect(await screen.findByText('1–4 of 4')).toBeInTheDocument()
    expect(api.fetchTransactionRequests).toHaveBeenLastCalledWith({ page: 0, size: 10, state: 'REJECTED', payerDfspId: undefined })
  })
})
