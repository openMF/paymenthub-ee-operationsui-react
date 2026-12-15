import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { fetchMainBatches, LATEST_BATCHES } from '@/lib/api/paymentHub'
import type { MainBatch } from './types'
import StatusBadge from '@/components/shared/StatusBadge'
import { failureReason } from '@/lib/failureReason'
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

const STATUSES = [
  { label: 'Completed', value: 'COMPLETED' },
  { label: 'Partially Authorized', value: 'IN_PROGRESS' },
  { label: 'Rejected', value: 'FAILED' },
]
const SKELETON_ROWS = 5

const formatInstitutionId = (id: string | null) =>
  !id || id === 'null' ? '-' : id

export default function MainBatchesTab() {
  const navigate = useNavigate()
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)

  // Without a status filter, the BFF pages (older batches were unreachable when only its first page was loaded,
  // PHEE-534). The BFF can't filter by status, so with one the latest batches are filtered and paged here,
  // and the counter says so.
  const filtering = statusFilter !== 'all'
  const { data: apiData, isLoading, isError, error, isPlaceholderData } = useQuery({
    queryKey: filtering ? ['mainBatches', 'latest'] : ['mainBatches', page, perPage],
    queryFn: () =>
      filtering ? fetchMainBatches({ limit: LATEST_BATCHES }) : fetchMainBatches({ offset: (page - 1) * perPage, limit: perPage }),
    // the previous page stays on screen while the next one loads
    placeholderData: keepPreviousData,
  })

  const loaded: MainBatch[] = apiData?.data ?? []
  const filtered = filtering ? loaded.filter((b) => b.status === statusFilter) : loaded
  const totalCount: number = filtering ? filtered.length : (apiData?.totalBatches ?? 0)
  const totalPages = Math.max(1, Math.ceil(totalCount / perPage))
  // a page past the end (fewer batches than before) shows the last one
  const currentPage = Math.min(page, totalPages)
  const paginated = filtering ? filtered.slice((currentPage - 1) * perPage, currentPage * perPage) : loaded
  const firstShown = (currentPage - 1) * perPage + 1

  const exportRows: Record<string, unknown>[] = filtered.map((b) => ({
    'Batch Reference': b.batchId,
    [withTimeZone('Start Time')]: formatTime(b.startedAt),
    [withTimeZone('Completed Time')]: formatTime(b.completedAt),
    'Institution ID': formatInstitutionId(b.registeringInstitutionId),
    Instructions: b.totalTransactions,
    Amount: formatAmount(b.totalAmount, b.currency),
    'Payer FSP': b.payerFsp ?? '-',
    Status: b.status ?? 'Unknown',
  }))

  return (
    <div className="space-y-4">
      {/* Filters + Export */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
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
              key={s.value}
              onClick={() => { setStatusFilter(s.value); setPage(1) }}
              className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
                statusFilter === s.value
                  ? 'bg-[#1565C0] text-white border-[#1565C0]'
                  : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline" size="sm" className="gap-1.5 text-xs"
            onClick={() => exportCsv(exportRows, `main-batches-${csvDate()}.csv`)}
          >
            <Download size={13} /> Export CSV
          </Button>
          <Button
            variant="outline" size="sm" className="gap-1.5 text-xs"
            onClick={() => exportPdf(
              'Main Batches',
              ['Batch Reference', withTimeZone('Start Time'), withTimeZone('Completed Time'), 'Institution ID', 'Instructions', 'Amount', 'Payer FSP', 'Status'],
              filtered.map((b) => [b.batchId, formatTime(b.startedAt), formatTime(b.completedAt), formatInstitutionId(b.registeringInstitutionId), b.totalTransactions, formatAmount(b.totalAmount, b.currency), b.payerFsp ?? '-', b.status ?? 'Unknown']),
              `main-batches-${csvDate()}.pdf`,
            )}
          >
            <FileText size={13} /> Export PDF
          </Button>
        </div>
      </div>

      {/* Error banner */}
      {isError && <LoadError what="batches" error={error} />}

      {/* Table */}
      <div className="rounded-lg border bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Batch Reference</TableHead>
              <TableHead>{withTimeZone('Start Time')}</TableHead>
              <TableHead>{withTimeZone('Completed Time')}</TableHead>
              <TableHead>Institution ID</TableHead>
              <TableHead className="text-right">Instructions</TableHead>
              <TableHead className="text-right">Amount</TableHead>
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
              : paginated.length > 0
                ? paginated.map((batch) => (
                    <TableRow
                      key={batch.batchId}
                      className="cursor-pointer"
                      onClick={() => navigate(`/payment-hub/batch/${batch.batchId}`)}
                    >
                      <TableCell className="font-medium">{batch.batchId}</TableCell>
                      <TableCell>{formatTime(batch.startedAt)}</TableCell>
                      <TableCell>{formatTime(batch.completedAt)}</TableCell>
                      <TableCell>{formatInstitutionId(batch.registeringInstitutionId)}</TableCell>
                      <TableCell className="text-right">{batch.totalTransactions}</TableCell>
                      <TableCell className="text-right">{formatAmount(batch.totalAmount, batch.currency)}</TableCell>
                      <TableCell>{batch.payerFsp ?? '-'}</TableCell>
                      <TableCell>
                        <StatusBadge status={batch.status} />
                        {failureReason(batch.note) && (
                          <div className="mt-1 max-w-56 truncate text-xs text-red-700" title={failureReason(batch.note) ?? undefined}>
                            {failureReason(batch.note)}
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                : (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                        {isError ? 'No batches loaded.' : 'No records found.'}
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
              {paginated.length === 0
                ? `0–0 of ${totalCount}`
                : `${firstShown}–${firstShown + paginated.length - 1} of ${totalCount}`}
              {filtering && ` in the latest ${loaded.length}`}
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
