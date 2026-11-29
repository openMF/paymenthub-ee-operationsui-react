import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'

// PHEE-533: the form is pre-filled during render now, not in an effect (react-hooks/set-state-in-effect).
vi.mock('@/lib/api/accountMapper', () => ({
  lookupBeneficiary: vi.fn().mockResolvedValue({
    functionalId: 'B-1',
    governmentEntity: 'Ministry',
    financialInstitution: 'bluebank',
    financialAddress: '0495822412',
    paymentModality: 'MSISDN',
    bbic: 'BLUEBANK',
  }),
  updateBeneficiary: vi.fn(),
}))

const { default: SelfServicePortal } = await import('./SelfServicePortal')

describe('SelfServicePortal', () => {
  it('fills the form with the beneficiary once it is loaded', async () => {
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={['/self-service?beneficiaryId=B-1']}>
          <SelfServicePortal />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(await screen.findByDisplayValue('bluebank')).toBeInTheDocument()
    expect(screen.getByDisplayValue('0495822412')).toBeInTheDocument()
    expect(screen.getByDisplayValue('BLUEBANK')).toBeInTheDocument()
  })
})
