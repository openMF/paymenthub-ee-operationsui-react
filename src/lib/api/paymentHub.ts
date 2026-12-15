import { isAxiosError } from 'axios'
import apiClient from './client'
import type { CurrencyTotal } from '@/lib/formatTotals'
import type { BatchSummary, BatchTransfer, MainBatch, Transfer, TransferDetail, TransactionRequestsPage } from '@/modules/payment-hub/types'

/** One page of batches (newest first) and the BFF's totals over every batch of the tenant. */
export interface MainBatchesPage {
  data: MainBatch[]
  totalBatches: number
  totalTransactions: number
  /** Null when the batches are in more than one currency: see `totalsByCurrency` (PHEE-529). */
  totalAmount: number | null
  totalsByCurrency: CurrencyTotal[]
}

/** How many of the latest batches the dashboards' status counts and charts use. */
export const LATEST_BATCHES = 100

/**
 * A page of batches. Every screen used to sum the first page the BFF returns (10 batches), so the totals were wrong
 * and older batches couldn't be reached (PHEE-534). The totals now come from the BFF.
 */
export const fetchMainBatches = async ({
  offset = 0,
  limit = 10,
  batchId,
}: { offset?: number; limit?: number; batchId?: string } = {}): Promise<MainBatchesPage> => {
  const response = await apiClient.get('/batches', { params: { offset, limit, ...(batchId ? { batchId } : {}) } })
  const body = response.data ?? {}
  return {
    data: body.data ?? [],
    totalBatches: body.totalBatches ?? 0,
    totalTransactions: body.totalTransactions ?? 0,
    totalAmount: body.totalAmount ?? null,
    totalsByCurrency: body.totalsByCurrency ?? [],
  }
}

/**
 * A page of transfers, newest first, filtered by the BFF. The Transfers tab fetched one page of 20 and filtered and
 * paged that in the browser, so it never showed older transfers and the filters missed them (PHEE-535).
 * `page` is 0-based.
 */
export interface TransfersPage {
  content: Transfer[]
  /** Right only with the BFF fix for PHEE-504; before it, the BFF put its page count here. */
  totalElements: number
}

export const fetchTransfers = async ({
  page = 0,
  size = 20,
  status,
  payerDfspId,
}: { page?: number; size?: number; status?: string; payerDfspId?: string } = {}): Promise<TransfersPage> => {
  const response = await apiClient.get('/transfers', {
    params: { page, size, ...(status ? { status } : {}), ...(payerDfspId ? { payerDfspId } : {}) },
  })
  const body = response.data ?? {}
  return { content: body.content ?? [], totalElements: body.totalElements ?? 0 }
}

export const fetchBatchTransactions = async (batchId: string) => {
  const response = await apiClient.get('/batch/transactions', {
    params: { batchId, page: 0, size: 20 },
  })
  return response.data
}

// The BFF requires X-Correlation-ID on /batches/{batchId}; any unique value will do.
function correlationId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `ops-ui-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

/** The batch's summary and its sub-batches (`subBatchSummaryList`). */
export const fetchBatchSummary = async (batchId: string): Promise<BatchSummary> => {
  const response = await apiClient.get(`/batches/${encodeURIComponent(batchId)}`, {
    headers: { 'X-Correlation-ID': correlationId() },
  })
  return response.data
}

interface Instruction {
  instructionId: string
  status: string | null
  amount: number | null
  payeeFunctionalId: string | null
  subBatchId: string | null
  startedAt: number | null
  completedAt: number | null
}

export const INSTRUCTION_PAGE_SIZE = 100
export const INSTRUCTION_MAX_PAGES = 50

/**
 * Every transfer in a batch. The BFF keeps them in two places:
 * - Mojaloop batches: under each sub-batch's ID. GET /batches/{batchId}?associations=all lists them
 *   (amount, payee, sub-batch), one page of every sub-batch per request, so pages are requested until
 *   one comes back empty. Its totalInstruction field isn't reliable, so it isn't used.
 * - Closedloop batches: under the batch's own ID. Only GET /batch/transactions finds them (status only).
 * Both are asked; a transfer found in both is listed once, with the richer row.
 */
export const fetchBatchTransfers = async (batchId: string): Promise<BatchTransfer[]> => {
  const byId = new Map<string, BatchTransfer>()

  for (let page = 0; page < INSTRUCTION_MAX_PAGES; page++) {
    let instructions: Instruction[]
    try {
      const response = await apiClient.get(`/batches/${encodeURIComponent(batchId)}`, {
        params: { associations: 'all', offset: page * INSTRUCTION_PAGE_SIZE, limit: INSTRUCTION_PAGE_SIZE },
        headers: { 'X-Correlation-ID': correlationId() },
      })
      instructions = response.data?.instructionList ?? []
    } catch (error) {
      // 404 = the BFF has no payment detail for this batch; any other failure is reported.
      if (isAxiosError(error) && error.response?.status === 404) break
      throw error
    }
    if (instructions.length === 0) break
    const before = byId.size
    for (const i of instructions) {
      byId.set(i.instructionId, {
        transactionId: i.instructionId,
        status: i.status,
        amount: i.amount,
        payeeFunctionalId: i.payeeFunctionalId,
        subBatchId: i.subBatchId,
        startedAt: i.startedAt,
        completedAt: i.completedAt,
      })
    }
    // A short page means every sub-batch has run out; a page with nothing new means the
    // offset isn't moving, so asking again would only repeat it.
    if (instructions.length < INSTRUCTION_PAGE_SIZE || byId.size === before) break
  }

  const statuses: Record<string, string> = (await fetchBatchTransactions(batchId)) ?? {}
  for (const [transactionId, status] of Object.entries(statuses)) {
    if (!byId.has(transactionId)) {
      byId.set(transactionId, {
        transactionId, status, amount: null, payeeFunctionalId: null, subBatchId: null, startedAt: null, completedAt: null,
      })
    }
  }
  return [...byId.values()]
}

/** One transfer with its workflow's tasks and variables, by its workflow instance key (PHEE-539). */
export const fetchTransferDetail = async (workflowInstanceKey: string): Promise<TransferDetail> => {
  const response = await apiClient.get(`/transfer/${encodeURIComponent(workflowInstanceKey)}`)
  const body = response.data ?? {}
  return { transfer: body.transfer ?? null, tasks: body.tasks ?? [], variables: body.variables ?? [] }
}

/** One page of requests to pay, newest first, filtered by the bff (PHEE-540). */
export const fetchTransactionRequests = async ({
  page = 0,
  size = 20,
  state,
  payerDfspId,
}: { page?: number; size?: number; state?: string; payerDfspId?: string } = {}): Promise<TransactionRequestsPage> => {
  const response = await apiClient.get('/transactionRequests', {
    params: { page, size, ...(state ? { state } : {}), ...(payerDfspId ? { payerDfspId } : {}) },
  })
  const body = response.data ?? {}
  return { content: body.content ?? [], totalElements: body.totalElements ?? 0 }
}

/**
 * How many transfers match, counted by the bff (one row fetched, `totalElements` read). Used for the failure rate by
 * payee FSP on Reporting (PHEE-541). Needs the bff fix for PHEE-504, which makes `totalElements` the count.
 */
export const fetchTransferCount = async (filter: { payeeDfspId?: string; status?: string }): Promise<number> => {
  const response = await apiClient.get('/transfers', { params: { page: 0, size: 1, ...filter } })
  return response.data?.totalElements ?? 0
}

/**
 * The newest batches, up to `limit`, with how many there are in all (`totalBatches`). Reporting's ministry chart
 * reads this: `fetchMainBatches` gets the bff's default page of 10 (PHEE-541).
 */
export const fetchBatchesForReport = async (limit: number): Promise<{ data: MainBatch[]; totalBatches: number }> => {
  const response = await apiClient.get('/batches', { params: { offset: 0, limit } })
  const body = response.data ?? {}
  return { data: body.data ?? [], totalBatches: body.totalBatches ?? (body.data ?? []).length }
}
