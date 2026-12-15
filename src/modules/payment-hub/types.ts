export interface MainBatch {
  id: number
  batchId: string
  totalTransactions: number
  ongoing: number
  failed: number
  completed: number
  totalAmount: number | null
  completedAmount: number | null
  payerFsp: string
  status: string | null
  startedAt: number | null
  completedAt: number | null
  registeringInstitutionId: string | null
  correlationId: string
  /** ISO 4217 code of the batch's amounts: one per batch (PHEE-529); null for a batch from before it was stored. */
  currency?: string | null
  /** For a batch whose flow failed: "Failed Batch Request: <end event> (<errorCode>: <errorDescription>)". */
  note?: string | null
}

export interface BatchTransaction {
  transactionId: string
  status: string
}

/** One sub-batch, from `subBatchSummaryList` in GET /batches/{batchId}. */
export interface SubBatchSummary {
  subBatchId: string
  status: string | null
  modes: string | null
  payeeFspSet: string[] | null
  total: number | null
  successful: number | null
  failed: number | null
  ongoing: number | null
  totalAmount: number | null
  /** The parent batch's currency (PHEE-529). */
  currency?: string | null
  startedAt: number | null
  completedAt: number | null
}

/** GET /batches/{batchId}: the batch's summary and its sub-batches. */
export interface BatchSummary {
  batchId: string
  total: number | null
  successful: number | null
  failed: number | null
  ongoing: number | null
  totalAmount: number | null
  currency?: string | null
  status: string | null
  totalSubBatches: number | null
  subBatchSummaryList: SubBatchSummary[] | null
}

/**
 * A transfer in a batch, merged from the two places the BFF lists them: closedloop transfers
 * carry the batch's own ID (GET /batch/transactions, status only), Mojaloop transfers their
 * sub-batch's ID (GET /batches/{batchId}?associations=all, with amount and payee).
 */
export interface BatchTransfer {
  transactionId: string
  status: string | null
  amount: number | null
  payeeFunctionalId: string | null
  subBatchId: string | null
  startedAt: number | null
  completedAt: number | null
}

export interface Transfer {
  id: number
  transactionId: string
  startedAt: number | null
  completedAt: number | null
  status: string | null
  statusDetail: string | null
  payeeDfspId: string | null
  payeePartyId: string | null
  payeePartyIdType: string | null
  payerDfspId: string | null
  payerPartyId: string | null
  payerPartyIdType: string | null
  amount: string | null
  currency: string | null
  direction: string | null
  errorInformation: string | null
  batchId: string | null
  clientCorrelationId: string | null
  /** The transfer's workflow; its detail is looked up by this. The bff sends it as a string (no precision loss). */
  workflowInstanceKey?: string | null
}

/** A workflow variable the importer recorded for a transfer. */
export interface TransferVariable {
  id: number
  workflowKey?: number | null
  workflowInstanceKey?: number | null
  name: string
  value: string | null
  timestamp: number | null
}

/** A workflow task the importer recorded for a transfer. */
export interface TransferTask {
  id: number
  workflowKey?: number | null
  workflowInstanceKey?: number | null
  timestamp: number | null
  intent?: string | null
  recordType?: string | null
  type?: string | null
  elementId?: string | null
}

/** GET /transfer/{workflowInstanceKey}: the transfer, its tasks and its variables. */
export interface TransferDetail {
  transfer: Transfer | null
  tasks: TransferTask[]
  variables: TransferVariable[]
}

/** The bff's TransactionRequestState. */
export const TRANSACTION_REQUEST_STATES = [
  'INITIATED', 'IN_PROGRESS', 'RECEIVED', 'REQUEST_ACCEPTED', 'ACCEPTED', 'REJECTED', 'FAILED', 'SUCCESS',
] as const

/** A request to pay (GET /transactionRequests): a payee asks a payer to pay. */
export interface TransactionRequest {
  id: number
  workflowInstanceKey: string | null
  transactionId: string | null
  startedAt: number | null
  completedAt: number | null
  state: string | null
  payeeDfspId: string | null
  payeePartyId: string | null
  payeePartyIdType: string | null
  payerDfspId: string | null
  payerPartyId: string | null
  payerPartyIdType: string | null
  amount: number | string | null
  currency: string | null
  direction: string | null
  scenario: string | null
  clientCorrelationId: string | null
  errorInformation: string | null
}

export interface TransactionRequestsPage {
  content: TransactionRequest[]
  totalElements: number
}
