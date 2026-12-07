import { describe, it, expect, vi } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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

function renderPortal(client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/self-service?beneficiaryId=B-1']}>
        <SelfServicePortal />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return client
}

describe('SelfServicePortal', () => {
  it('keeps an edit when the same beneficiary is fetched again', async () => {
    const client = renderPortal()
    const institution = await screen.findByDisplayValue('bluebank')
    const edit = screen.queryByRole('button', { name: /edit/i })
    if (edit) await userEvent.click(edit)
    await userEvent.clear(institution)
    await userEvent.type(institution, 'greenbank')

    await act(async () => {
      await client.refetchQueries({ queryKey: ['beneficiary', 'B-1'] })
    })

    expect(screen.getByDisplayValue('greenbank')).toBeInTheDocument()
  })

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
