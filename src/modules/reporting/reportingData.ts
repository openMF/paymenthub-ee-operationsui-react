import type { MainBatch } from '@/modules/payment-hub/types'

/**
 * Batch amounts summed by registering institution: the ministry or programme a GovStack batch is registered under.
 * A batch without one is "Not set".
 */
export function buildAmountByInstitution(batches: MainBatch[]) {
  const sums = new Map<string, number>()
  for (const b of batches) {
    const institution = b.registeringInstitutionId && b.registeringInstitutionId !== 'null' ? b.registeringInstitutionId : 'Not set'
    sums.set(institution, (sums.get(institution) ?? 0) + (b.totalAmount ?? 0))
  }
  return [...sums.entries()].sort(([, a], [, b]) => b - a).map(([institution, amount]) => ({ institution, amount }))
}

/** The share of transfers to each payee FSP that failed, from the bff's counts. FSPs with no transfers are left out. */
export function buildFailureRateByDfsp(counts: { dfsp: string; total: number; failed: number }[]) {
  return counts
    .filter((c) => c.total > 0)
    .map((c) => ({ dfsp: c.dfsp, rate: Number(((c.failed / c.total) * 100).toFixed(1)), failed: c.failed, total: c.total }))
}
