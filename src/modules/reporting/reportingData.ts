import type { MainBatch } from '@/modules/payment-hub/types'

/**
 * The amount each registering institution (the ministry or programme a GovStack batch is registered under) has had
 * paid out: the batches' completed amounts, per currency, since amounts in different currencies can't be added
 * (PHEE-529). A batch with no institution is "Not set". When the batches are in more than one currency, each
 * bar's label names its currency.
 */
export function buildAmountByInstitution(batches: MainBatch[]) {
  const sums = new Map<string, { institution: string; currency: string | null; amount: number }>()
  for (const b of batches) {
    const institution = b.registeringInstitutionId && b.registeringInstitutionId !== 'null' ? b.registeringInstitutionId : 'Not set'
    const currency = b.currency ?? null
    const key = `${institution}\u0000${currency ?? ''}`
    const entry = sums.get(key) ?? { institution, currency, amount: 0 }
    entry.amount += b.completedAmount ?? 0
    sums.set(key, entry)
  }
  const entries = [...sums.values()]
  const severalCurrencies = new Set(entries.map((e) => e.currency)).size > 1
  return entries
    .sort((a, b) => b.amount - a.amount)
    .map((e) => ({
      institution: severalCurrencies ? `${e.institution} (${e.currency ?? 'currency not known'})` : e.institution,
      currency: e.currency,
      amount: e.amount,
    }))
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
