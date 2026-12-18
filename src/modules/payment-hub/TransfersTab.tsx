import { useState } from 'react'
import { Link } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { fetchTransfers } from '@/lib/api/paymentHub'
import { configuredTenants } from '@/lib/tenants'
import type { Transfer } from './types'
import StatusBadge from '@/components/shared/StatusBadge'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { ChevronLeft, ChevronRight, Download, FileText } from 'lucide-react'
import LoadError from '@/components/shared/LoadError'
import { exportCsv, csvDate } from '@/lib/exportCsv'
import { exportPdf } from '@/lib/exportPdf'
import { formatAmount } from '@/lib/formatAmount'
import { formatTime, withTimeZone } from '@/lib/formatTime'

const STATUSES = ['COMPLETED', 'IN_PROGRESS', 'UNKNOWN', 'EXCEPTION', 'FAILED']
const SKELETON_ROWS = 5


const formatField = (value: string | null) =>
  !value || value === 'null' ? '-' : value

export default function TransfersTab() {
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [payerFilter, setPayerFilter] = useState<string>('all')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)

  // the BFF pages and filters: one page of 20 was fetched and filtered in the browser (PHEE-535)
  const { data: apiData, isLoading, isError, error, isPlaceholderData } = useQuery({
    queryKey: ['transfers', page, perPage, statusFilter, payerFilter],
    // the previous page stays on screen while the next one loads
    placeholderData: keepPreviousData,
    queryFn: () =>
      fetchTransfers({
        page: page - 1,
        size: perPage,
        status: statusFilter === 'all' ? undefined : statusFilter,
        payerDfspId: payerFilter === 'all' ? undefined : payerFilter,
      }),
  })

  const rows: Transfer[] = apiData?.content ?? []
  const totalCount: number = apiData?.totalElements ?? 0
  const totalPages = Math.max(1, Math.ceil(totalCount / perPage))
  // a page past the end (fewer transfers than before) shows the last one
  const currentPage = Math.min(page, totalPages)
  const firstShown = (currentPage - 1) * perPage + 1

  // the deployment's DFSPs, and any other payer seen: the BFF pages, so the payers on one page aren't all of them
  const payers = [
    ...new Set([
      ...configuredTenants(),
      ...rows.map((t) => t.payerDfspId).filter((p): p is string => !!p && p !== 'null'),
    ]),
  ]

  const exportRows: Record<string, unknown>[] = rows.map((t) => ({
    'Transaction ID': t.transactionId,
    [withTimeZone('Start Time')]: formatTime(t.startedAt),
    [withTimeZone('Completed Time')]: formatTime(t.completedAt),
    'Batch ID': formatField(t.batchId),
    Amount: formatAmount(t.amount, t.currency),
    Payee: formatField(t.payeePartyId),
    'Payer FSP': formatField(t.payerDfspId),
    Status: t.status ?? 'Unknown',
  }))

  return (
    <div className="space-y-4">
      {/* Filters + Export */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => { setStatusFilter('all'); setPage(1) }}
              className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
                statusFilter === 'all'
                  ? 'bg-[#1565C0] text-white border-[#1565C0]'
                  : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
              }`}
            >
              All
            </button>
            {STATUSES.map((s) => (
              <button
                key={s}
                onClick={() => { setStatusFilter(s); setPage(1) }}
                className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
                  statusFilter === s
                    ? 'bg-[#1565C0] text-white border-[#1565C0]'
                    : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          <Select value={payerFilter} onValueChange={(v) => { setPayerFilter(v); setPage(1) }}>
            <SelectTrigger className="w-40"><SelectValue placeholder="Payer FSP" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Payers</SelectItem>
              {payers.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline" size="sm" className="gap-1.5 text-xs"
            onClick={() => exportCsv(exportRows, `transfers-${csvDate()}.csv`)}
          >
            <Download size={13} /> Export CSV
          </Button>
          <Button
            variant="outline" size="sm" className="gap-1.5 text-xs"
            onClick={() => exportPdf(
              'Transfers',
              ['Transaction ID', withTimeZone('Start Time'), withTimeZone('Completed Time'), 'Batch ID', 'Amount', 'Payee', 'Payer FSP', 'Status'],
              rows.map((t) => [t.transactionId, formatTime(t.startedAt), formatTime(t.completedAt), formatField(t.batchId), formatAmount(t.amount, t.currency), formatField(t.payeePartyId), formatField(t.payerDfspId), t.status ?? 'Unknown']),
              `transfers-${csvDate()}.pdf`,
            )}
          >
            <FileText size={13} /> Export PDF
          </Button>
        </div>
      </div>

      {/* Error banner */}
      {isError && <LoadError what="transfers" error={error} />}

      {/* Table */}
      <div className="rounded-lg border bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Transaction ID</TableHead>
              <TableHead>{withTimeZone('Start Time')}</TableHead>
              <TableHead>{withTimeZone('Completed Time')}</TableHead>
              <TableHead>Batch ID</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Payee</TableHead>
              <TableHead>Payer FSP</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading
              ? Array.from({ length: SKELETON_ROWS }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 8 }).map((__, j) => (
                      <TableCell key={j}>
                        <div className="h-4 rounded bg-gray-100 animate-pulse w-full" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              : rows.length > 0
                ? rows.map((transfer) => (
                    <TableRow key={transfer.id}>
                      <TableCell className="font-medium">
                        {transfer.workflowInstanceKey ? (
                          <Link
                            to={`/payment-hub/transfer/${encodeURIComponent(transfer.workflowInstanceKey)}`}
                            className="text-[#1565C0] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1565C0] rounded-sm"
                          >
                            {transfer.transactionId}
                          </Link>
                        ) : (
                          transfer.transactionId
                        )}
                      </TableCell>
                      <TableCell>{formatTime(transfer.startedAt)}</TableCell>
                      <TableCell>{formatTime(transfer.completedAt)}</TableCell>
                      <TableCell>{formatField(transfer.batchId)}</TableCell>
                      <TableCell className="text-right">{formatAmount(transfer.amount, transfer.currency)}</TableCell>
                      <TableCell>{formatField(transfer.payeePartyId)}</TableCell>
                      <TableCell>{formatField(transfer.payerDfspId)}</TableCell>
                      <TableCell><StatusBadge status={transfer.status} /></TableCell>
                    </TableRow>
                  ))
                : (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                        {isError ? 'No transfers loaded.' : 'No records found.'}
                      </TableCell>
                    </TableRow>
                  )
            }
          </TableBody>
        </Table>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t px-4 py-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>Items per page</span>
            <Select value={String(perPage)} onValueChange={(v) => { setPerPage(Number(v)); setPage(1) }}>
              <SelectTrigger className="w-17.5"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="5">5</SelectItem>
                <SelectItem value="10">10</SelectItem>
                <SelectItem value="20">20</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>
              {rows.length === 0
                ? `0–0 of ${totalCount}`
                : `${firstShown}–${firstShown + rows.length - 1} of ${totalCount}`}
            </span>
            <Button variant="outline" size="icon-sm" aria-label="Previous page" disabled={currentPage <= 1 || isPlaceholderData} onClick={() => setPage(currentPage - 1)}>
              <ChevronLeft />
            </Button>
            <Button variant="outline" size="icon-sm" aria-label="Next page" disabled={currentPage >= totalPages || isPlaceholderData} onClick={() => setPage(currentPage + 1)}>
              <ChevronRight />
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
