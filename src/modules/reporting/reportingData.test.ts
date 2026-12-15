import { describe, it, expect } from 'vitest'
import { buildAmountByInstitution, buildFailureRateByDfsp, NO_PAYEE_DFSP } from './reportingData'
import type { MainBatch } from '@/modules/payment-hub/types'

// PHEE-541: the ministry and DFSP charts said "not available".
const batch = (registeringInstitutionId: string | null, completedAmount: number | null, totalAmount = 999, currency: string | null = null) =>
  ({ registeringInstitutionId, completedAmount, totalAmount, currency }) as unknown as MainBatch

describe('Reporting charts', () => {
  it('sums what was paid (completed amounts) by registering institution, largest first', () => {
    expect(buildAmountByInstitution([batch('health', 10), batch('education', 50), batch('health', 15), batch(null, 5), batch('null', 1)]))
      .toEqual([
        { institution: 'education', currency: null, amount: 50 },
        { institution: 'health', currency: null, amount: 25 },
        { institution: 'Not set', currency: null, amount: 6 },
      ])
  })

  // PHEE-529: amounts in different currencies aren't added together
  it('keeps each currency apart, and names it when there is more than one', () => {
    expect(buildAmountByInstitution([batch('health', 10.5, 0, 'USD'), batch('health', 1000, 0, 'KES'), batch('health', 16.25, 0, 'USD')]))
      .toEqual([
        { institution: 'health (KES)', currency: 'KES', amount: 1000 },
        { institution: 'health (USD)', currency: 'USD', amount: 26.75 },
      ])
  })

  it('rates failures over finished transfers, counts EXCEPTION as failed, and shows the rest as not known', () => {
    const rows = buildFailureRateByDfsp(
      [
        { dfsp: 'greenbank', counts: { completed: 156, failed: 3, exception: 1 } },
        { dfsp: 'redbank', counts: { completed: 0, failed: 0, exception: 0 } },
        { dfsp: 'bluebank', counts: { completed: 150, failed: 9, exception: 0 } },
      ],
      // 20 failed transfers with no payee DFSP (failed party lookups), 2 completed elsewhere
      { completed: 308, failed: 32, exception: 1 },
    )
    expect(rows).toEqual([
      { dfsp: 'greenbank', failed: 4, finished: 160, rate: 2.5 },
      { dfsp: 'bluebank', failed: 9, finished: 159, rate: 5.7 },
      { dfsp: NO_PAYEE_DFSP, failed: 20, finished: 22, rate: 90.9 },
    ])
  })
})
