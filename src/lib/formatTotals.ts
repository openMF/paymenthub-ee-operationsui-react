import { formatAmount } from './formatAmount'

/** One currency's batches and their totals, from the bff's `totalsByCurrency` (PHEE-529). */
export interface CurrencyTotal {
  currency: string | null
  batches: number
  totalAmount: number
  totalApprovedAmount: number
}

/**
 * Totals across batches, one per currency: amounts in different currencies aren't added together ("26.75 USD ·
 * 1,000 KES"). Batches whose currency isn't known are shown as such. Without per-currency totals (an older bff) the
 * single `fallback` total is shown, without a currency.
 */
export function formatTotals(totals: CurrencyTotal[] | undefined, fallback: number | null | undefined): string {
  if (!totals || totals.length === 0) return formatAmount(fallback ?? 0)
  return totals
    .map((t) => (t.currency ? formatAmount(t.totalAmount, t.currency) : `${formatAmount(t.totalAmount)} (currency not known)`))
    .join(' · ')
}
