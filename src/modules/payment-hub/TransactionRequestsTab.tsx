import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { fetchTransactionRequests } from '@/lib/api/paymentHub'
import { configuredTenants } from '@/lib/tenants'
import { TRANSACTION_REQUEST_STATES, type TransactionRequest } from './types'
import StatusBadge from '@/components/shared/StatusBadge'
import LoadError from '@/components/shared/LoadError'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { formatAmount } from '@/lib/formatAmount'
import { formatTime, withTimeZone } from '@/lib/formatTime'

const COLUMNS = 8
const SKELETON_ROWS = 5

const formatField = (value: string | null | undefined) => (!value || value === 'null' ? '-' : value)
const formatParty = (type: string | null, id: string | null) =>
  !id || id === 'null' ? '-' : `${type && type !== 'null' ? `${type} ` : ''}${id}`

/**
 * Requests to pay: a payee asks a payer to pay, and the payer accepts or rejects. The bff has always listed them
 * (GET /transactionRequests); the Ops UI had no screen for them (PHEE-540). Paged and filtered by the bff.
 */
export default function TransactionRequestsTab() {
  const [stateFilter, setStateFilter] = useState('all')
  const [payerFilter, setPayerFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(10)

  const { data, isLoading, isError, error, isPlaceholderData } = useQuery({
    queryKey: ['transactionRequests', page, perPage, stateFilter, payerFilter],
    placeholderData: keepPreviousData,
    queryFn: () =>
      fetchTransactionRequests({
        page: page - 1,
        size: perPage,
        state: stateFilter === 'all' ? undefined : stateFilter,
        payerDfspId: payerFilter === 'all' ? undefined : payerFilter,
      }),
  })

  const rows: TransactionRequest[] = data?.content ?? []
  const totalCount = data?.totalElements ?? 0
  const totalPages = Math.max(1, Math.ceil(totalCount / perPage))
  const currentPage = Math.min(page, totalPages)
  const firstShown = (currentPage - 1) * perPage + 1
  const payers = [
    ...new Set([...configuredTenants(), ...rows.map((r) => r.payerDfspId).filter((p): p is string => !!p && p !== 'null')]),
  ]

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 flex-wrap">
        <Select value={stateFilter} onValueChange={(v) => { setStateFilter(v); setPage(1) }}>
          <SelectTrigger className="w-48" aria-label="State"><SelectValue placeholder="State" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All States</SelectItem>
            {TRANSACTION_REQUEST_STATES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={payerFilter} onValueChange={(v) => { setPayerFilter(v); setPage(1) }}>
          <SelectTrigger className="w-40" aria-label="Payer FSP"><SelectValue placeholder="Payer FSP" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Payers</SelectItem>
            {payers.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {isError && <LoadError what="transaction requests" error={error} />}

      <div className="rounded-lg border bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Transaction ID</TableHead>
              <TableHead>{withTimeZone('Start Time')}</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Payer</TableHead>
              <TableHead>Payee</TableHead>
              <TableHead>Scenario</TableHead>
              <TableHead>State</TableHead>
              <TableHead>Error</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading
              ? Array.from({ length: SKELETON_ROWS }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: COLUMNS }).map((__, j) => (
                      <TableCell key={j}><div className="h-4 rounded bg-gray-100 animate-pulse w-full" /></TableCell>
                    ))}
                  </TableRow>
                ))
              : rows.length > 0
                ? rows.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{formatField(r.transactionId)}</TableCell>
                      <TableCell>{formatTime(r.startedAt)}</TableCell>
                      <TableCell className="text-right">{formatAmount(r.amount, r.currency)}</TableCell>
                      <TableCell>
                        {formatParty(r.payerPartyIdType, r.payerPartyId)}
                        <div className="text-xs text-muted-foreground">{formatField(r.payerDfspId)}</div>
                      </TableCell>
                      <TableCell>
                        {formatParty(r.payeePartyIdType, r.payeePartyId)}
                        <div className="text-xs text-muted-foreground">{formatField(r.payeeDfspId)}</div>
                      </TableCell>
                      <TableCell>{formatField(r.scenario)}</TableCell>
                      <TableCell><StatusBadge status={r.state} /></TableCell>
                      <TableCell className="max-w-xs truncate" title={r.errorInformation ?? undefined}>{formatField(r.errorInformation)}</TableCell>
                    </TableRow>
                  ))
                : (
                    <TableRow>
                      <TableCell colSpan={COLUMNS} className="text-center text-muted-foreground py-8">
                        {isError ? 'No transaction requests loaded.' : 'No transaction requests.'}
                      </TableCell>
                    </TableRow>
                  )}
          </TableBody>
        </Table>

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
            <span>{rows.length === 0 ? `0–0 of ${totalCount}` : `${firstShown}–${firstShown + rows.length - 1} of ${totalCount}`}</span>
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
