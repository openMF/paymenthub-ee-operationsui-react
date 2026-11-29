import { describe, it, expect } from 'vitest'
import { buildAmountByInstitution, buildFailureRateByDfsp } from './reportingData'
import type { MainBatch } from '@/modules/payment-hub/types'

// PHEE-541: the ministry and DFSP charts said "not available".
const batch = (registeringInstitutionId: string | null, totalAmount: number | null) =>
  ({ registeringInstitutionId, totalAmount }) as unknown as MainBatch

describe('Reporting charts', () => {
  it('sums batch amounts by registering institution, largest first', () => {
    expect(buildAmountByInstitution([batch('health', 10), batch('education', 50), batch('health', 15), batch(null, 5), batch('null', 1)]))
      .toEqual([
        { institution: 'education', amount: 50 },
        { institution: 'health', amount: 25 },
        { institution: 'Not set', amount: 6 },
      ])
  })

  it('gives each payee FSP its share of failed transfers, leaving out FSPs with none', () => {
    expect(buildFailureRateByDfsp([
      { dfsp: 'greenbank', total: 160, failed: 4 },
      { dfsp: 'redbank', total: 0, failed: 0 },
      { dfsp: 'bluebank', total: 159, failed: 9 },
    ])).toEqual([
      { dfsp: 'greenbank', rate: 2.5, failed: 4, total: 160 },
      { dfsp: 'bluebank', rate: 5.7, failed: 9, total: 159 },
    ])
  })
})
