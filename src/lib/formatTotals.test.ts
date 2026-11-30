import { describe, expect, it } from 'vitest'
import { formatTotals } from './formatTotals'

// PHEE-529: totals across batches are per currency, never added together.
describe('formatTotals', () => {
  it('shows one currency with its decimals', () => {
    expect(formatTotals([{ currency: 'USD', batches: 2, totalAmount: 26.75, totalApprovedAmount: 0 }], null)).toBe('26.75 USD')
  })

  it('shows each currency on its own', () => {
    expect(
      formatTotals(
        [
          { currency: 'KES', batches: 1, totalAmount: 1000, totalApprovedAmount: 0 },
          { currency: 'USD', batches: 2, totalAmount: 26.75, totalApprovedAmount: 0 },
        ],
        null,
      ),
    ).toBe('1,000.00 KES · 26.75 USD')
  })

  it('says when batches have no known currency', () => {
    expect(formatTotals([{ currency: null, batches: 3, totalAmount: 52, totalApprovedAmount: 0 }], null)).toBe(
      '52.00 (currency not known)',
    )
  })

  it('falls back to the single total from an older bff', () => {
    expect(formatTotals([], 52)).toBe('52.00')
    expect(formatTotals(undefined, undefined)).toBe('0.00')
  })
})
