import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { fetchMainBatches, fetchBatchSummary, fetchBatchTransfers } from '@/lib/api/paymentHub'
import type { BatchTransfer } from './types'
import SubBatchTable from './SubBatchTable'
import StatusBadge from '@/components/shared/StatusBadge'
import { failureReason } from '@/lib/failureReason'
import LoadError from '@/components/shared/LoadError'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { formatAmount } from '@/lib/formatAmount'
import { formatTime, withTimeZone } from '@/lib/formatTime'

const SKELETON_ROWS = 5
const TRANSFER_COLUMNS = 6

const formatField = (value: string | null | undefined) =>
  !value || value === 'null' ? '-' : value

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium text-gray-800">{value}</span>
    </div>
  )
}

function StatCard({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="pt-5 pb-5">
        <p className="text-xs text-gray-500 font-medium mb-1">{label}</p>
        <span className="text-3xl font-bold text-gray-800">{value}</span>
      </CardContent>
    </Card>
  )
}

export default function BatchDetail() {
  const { batchId } = useParams()
  const navigate = useNavigate()

  const { data: batchData, isError: isBatchesError, error: batchesError, isSuccess: isBatchSuccess } = useQuery({
    // just this batch: it was looked for in the first page of the list, so an older batch wasn't found (PHEE-534)
    queryKey: ['mainBatches', 'one', batchId],
    queryFn: () => fetchMainBatches({ batchId, limit: 1 }),
    enabled: !!batchId,
  })

  const batches = batchData?.data ?? []
  const batch = batches.find((b) => b.batchId === batchId)

  // Transfers of every kind of batch: Mojaloop ones are stored under their sub-batch's ID, so
  // GET /batch/transactions alone listed none of them (PHEE-468; see fetchBatchTransfers).
  const { data: transfersData, isLoading: isTransactionsLoading, isError: isTransactionsError, error: transactionsError } = useQuery({
    queryKey: ['batchTransfers', batchId],
    queryFn: () => fetchBatchTransfers(batchId!),
    enabled: !!batchId,
  })
  const transactions: BatchTransfer[] = transfersData ?? []
  // Transfers waiting for an operator: the batch row has no count for them (the bff works it out only for
  // GET /batch/{id}), so count the transfers (PHEE-477).
  const unknownCount = transactions.filter((t) => t.status === 'UNKNOWN').length

  const { data: summary, isLoading: isSummaryLoading, isError: isSummaryError, error: summaryError } = useQuery({
    queryKey: ['batchSummary', batchId],
    queryFn: () => fetchBatchSummary(batchId!),
    enabled: !!batchId,
  })

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Link to="/" className="hover:text-foreground transition-colors">
          Dashboard
        </Link>
        <span>/</span>
        <Link to="/payment-hub" className="hover:text-foreground transition-colors">
          Payment Hub
        </Link>
        <span>/</span>
        <span className="text-foreground font-medium">Batch Detail</span>
      </nav>

      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="outline" size="icon-sm" onClick={() => navigate('/payment-hub')}>
          <ArrowLeft size={16} />
        </Button>
        <h1 className="text-2xl font-semibold tracking-tight">{batchId}</h1>
        <StatusBadge status={batch?.status ?? null} />
      </div>

      {isBatchesError && <LoadError what="the batch" error={batchesError} />}
      {/* the BFF answered, without this batch: say so rather than show an empty batch. Until PHEE-503, the BFF's list
          leaves out batches without a registering institution (non-GovStack ones) */}
      {isBatchSuccess && !batch && (
        <p role="alert" className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Batch {batchId} was not found for this tenant.
        </p>
      )}

      {/* Info cards */}
      <div className="grid grid-cols-5 gap-4">
        <StatCard label="Total Transactions" value={batch?.totalTransactions ?? 0} />
        <StatCard label="Completed" value={batch?.completed ?? 0} />
        <StatCard label="Failed" value={batch?.failed ?? 0} />
        <StatCard label="Unknown (operator decision)" value={unknownCount} />
        <StatCard label="Total Amount" value={formatAmount(batch?.totalAmount ?? null, batch?.currency)} />
      </div>

      {/* Batch info + Sub-batches */}
      <div className="flex gap-4 items-start">
        {/* Batch Info */}
        <Card className="flex-1 min-w-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-gray-700">Batch Info</CardTitle>
          </CardHeader>
          <CardContent>
            <InfoRow label="Batch ID" value={formatField(batch?.batchId)} />
            <InfoRow label="Payer FSP" value={formatField(batch?.payerFsp)} />
            <InfoRow label={withTimeZone('Started At')} value={formatTime(batch?.startedAt ?? null)} />
            <InfoRow label={withTimeZone('Completed At')} value={formatTime(batch?.completedAt ?? null)} />
            <InfoRow label="Correlation ID" value={formatField(batch?.correlationId)} />
            <InfoRow label="Registering Institution ID" value={formatField(batch?.registeringInstitutionId)} />
            {failureReason(batch?.note) && <InfoRow label="Failure Reason" value={failureReason(batch?.note)} />}
          </CardContent>
        </Card>

        {/* Sub-batches */}
        <Card className="flex-2 min-w-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-gray-700">Sub-batches</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {isSummaryError && (
              <div className="px-6 pb-3">
                <LoadError what="the batch's sub-batches" error={summaryError} />
              </div>
            )}
            <SubBatchTable
              subBatches={summary?.subBatchSummaryList ?? []}
              isLoading={isSummaryLoading}
              emptyText={isSummaryError ? 'No sub-batches loaded.' : 'This batch has no sub-batches.'}
              compact
            />
          </CardContent>
        </Card>
      </div>

      {/* Transactions */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-gray-700">
            Transactions{transfersData ? ` (${transactions.length})` : ''}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isTransactionsError && (
            <div className="px-6 pb-3">
              <LoadError what="the batch's transactions" error={transactionsError} />
            </div>
          )}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Transaction ID</TableHead>
                <TableHead>Payee</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Sub-batch</TableHead>
                <TableHead>{withTimeZone('Completed')}</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isTransactionsLoading
                ? Array.from({ length: SKELETON_ROWS }).map((_, i) => (
                    <TableRow key={i}>
                      {Array.from({ length: TRANSFER_COLUMNS }).map((__, j) => (
                        <TableCell key={j}>
                          <div className="h-4 rounded bg-gray-100 animate-pulse w-full" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                : transactions.length > 0
                  ? transactions.map((t) => (
                      <TableRow key={t.transactionId}>
                        <TableCell className="font-medium">{t.transactionId}</TableCell>
                        <TableCell>{formatField(t.payeeFunctionalId)}</TableCell>
                        <TableCell className="text-right">{formatAmount(t.amount, batch?.currency)}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{formatField(t.subBatchId)}</TableCell>
                        <TableCell>{formatTime(t.completedAt)}</TableCell>
                        <TableCell><StatusBadge status={t.status} /></TableCell>
                      </TableRow>
                    ))
                  : (
                      <TableRow>
                        <TableCell colSpan={TRANSFER_COLUMNS} className="text-center text-muted-foreground py-8">
                          {isTransactionsError ? 'No transactions loaded.' : 'No transactions found.'}
                        </TableCell>
                      </TableRow>
                    )
              }
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
