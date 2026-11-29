import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AxiosError, AxiosHeaders } from 'axios'

// PHEE-539: the Ops UI had no transfer detail. It shows the transfer and its workflow variables.
vi.mock('@/lib/api/paymentHub', () => ({ fetchTransferDetail: vi.fn() }))

const api = await import('@/lib/api/paymentHub')
const fetchTransferDetail = vi.mocked(api.fetchTransferDetail)
const { default: TransferDetail } = await import('./TransferDetail')

function http500() {
  const headers = new AxiosHeaders()
  return new AxiosError('Request failed with status code 500', 'ERR_BAD_RESPONSE', undefined, undefined, {
    status: 500, statusText: 'Internal Server Error', headers, config: { headers }, data: {},
  })
}

const renderAt = (key: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/payment-hub/transfer/${key}`]}>
        <Routes><Route path="/payment-hub/transfer/:workflowInstanceKey" element={<TransferDetail />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )

describe('TransferDetail', () => {
  beforeEach(() => vi.resetAllMocks())

  it('shows the transfer, its parties and its variables', async () => {
    fetchTransferDetail.mockResolvedValue({
      transfer: {
        id: 7, transactionId: 'T-1', status: 'FAILED', statusDetail: null, amount: '15', currency: 'USD', direction: 'OUTGOING',
        payerPartyId: '0413356886', payerPartyIdType: 'MSISDN', payerDfspId: 'greenbank',
        payeePartyId: '0495822412', payeePartyIdType: 'MSISDN', payeeDfspId: 'bluebank',
        errorInformation: 'party lookup failed', startedAt: null, completedAt: null, batchId: null, clientCorrelationId: 'c-1',
      },
      tasks: [],
      variables: [
        { id: 1, name: 'partyLookupFailed', value: 'true', timestamp: null },
        { id: 2, name: 'channelRequest', value: '{"payer":{"partyIdInfo":{}}}', timestamp: null },
      ],
    })
    renderAt('2251799813700001')
    expect(await screen.findByText('partyLookupFailed')).toBeInTheDocument()
    expect(fetchTransferDetail).toHaveBeenCalledWith('2251799813700001')
    expect(screen.getByRole('heading', { name: 'T-1' })).toBeInTheDocument()
    expect(screen.getByText('Workflow variables (2)')).toBeInTheDocument()
    expect(screen.getByText('party lookup failed')).toBeInTheDocument()
    expect(screen.getByText('MSISDN 0495822412')).toBeInTheDocument()
    expect(screen.getByText('bluebank')).toBeInTheDocument()
  })

  it('says so when the tenant has no such transfer', async () => {
    fetchTransferDetail.mockResolvedValue({ transfer: null, tasks: [], variables: [] })
    renderAt('42')
    expect(await screen.findByRole('alert')).toHaveTextContent('Transfer 42 was not found for this tenant.')
    expect(screen.getByText('No variables recorded.')).toBeInTheDocument()
  })

  it('shows a load error instead of an empty page', async () => {
    fetchTransferDetail.mockRejectedValue(http500())
    renderAt('42')
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the transfer: HTTP 500 Internal Server Error')
    expect(screen.queryByText(/was not found/)).toBeNull()
  })
})
