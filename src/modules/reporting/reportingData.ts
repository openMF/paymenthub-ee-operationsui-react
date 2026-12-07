import type { MainBatch } from '@/modules/payment-hub/types'

/**
 * The amount each registering institution (the ministry or programme a GovStack batch is registered under) has had
 * paid out: the batches' completed amounts. A batch with no institution is "Not set". Batches carry no currency, so
 * this assumes one currency per deployment.
 */
export function buildAmountByInstitution(batches: MainBatch[]) {
  const sums = new Map<string, number>()
  for (const b of batches) {
    const institution = b.registeringInstitutionId && b.registeringInstitutionId !== 'null' ? b.registeringInstitutionId : 'Not set'
    sums.set(institution, (sums.get(institution) ?? 0) + (b.completedAmount ?? 0))
  }
  return [...sums.entries()].sort(([, a], [, b]) => b - a).map(([institution, amount]) => ({ institution, amount }))
}

/** Finished transfers by outcome. EXCEPTION is a transfer whose workflow hit an incident: a failure. */
export interface OutcomeCounts {
  completed: number
  failed: number
  exception: number
}

export const NO_PAYEE_DFSP = 'Not known'

/**
 * Each payee DFSP's share of its finished transfers that failed: (FAILED + EXCEPTION) / (COMPLETED + FAILED +
 * EXCEPTION). Transfers still in progress aren't counted. Transfers with no payee DFSP (a failed party lookup leaves
 * it empty) or another DFSP are the remainder of `all`, shown as "Not known". Bars with no finished transfers are
 * left out.
 */
export function buildFailureRateByDfsp(byDfsp: { dfsp: string; counts: OutcomeCounts }[], all: OutcomeCounts) {
  const sum = (key: keyof OutcomeCounts) => byDfsp.reduce((n, d) => n + d.counts[key], 0)
  const rest: OutcomeCounts = {
    completed: Math.max(0, all.completed - sum('completed')),
    failed: Math.max(0, all.failed - sum('failed')),
    exception: Math.max(0, all.exception - sum('exception')),
  }
  return [...byDfsp, { dfsp: NO_PAYEE_DFSP, counts: rest }]
    .map(({ dfsp, counts }) => {
      const failed = counts.failed + counts.exception
      const finished = counts.completed + failed
      return { dfsp, failed, finished, rate: finished === 0 ? 0 : Number(((failed / finished) * 100).toFixed(1)) }
    })
    .filter((d) => d.finished > 0)
}
