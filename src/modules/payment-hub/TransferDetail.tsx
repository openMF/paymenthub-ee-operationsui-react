import { useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { fetchTransferDetail } from '@/lib/api/paymentHub'
import StatusBadge from '@/components/shared/StatusBadge'
import LoadError from '@/components/shared/LoadError'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { formatAmount } from '@/lib/formatAmount'
import { formatTime, withTimeZone } from '@/lib/formatTime'

const formatField = (value: string | null | undefined) => (!value || value === 'null' ? '-' : value)

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2 border-b border-gray-50 last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium text-gray-800 text-right break-all">{value}</span>
    </div>
  )
}

/**
 * One transfer: its fields and its workflow's variables, as the importer recorded them. The Ops UI had no transfer
 * detail; the BFF's GET /transfer/{workflowInstanceKey} has always returned it (PHEE-539).
 */
export default function TransferDetail() {
  const { workflowInstanceKey } = useParams()
  const navigate = useNavigate()

  const { data, isLoading, isError, error, isSuccess } = useQuery({
    queryKey: ['transferDetail', workflowInstanceKey],
    queryFn: () => fetchTransferDetail(workflowInstanceKey!),
    enabled: !!workflowInstanceKey,
  })

  const transfer = data?.transfer ?? null
  const variables = data?.variables ?? []

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="icon-sm" aria-label="Back to transfers" onClick={() => navigate('/payment-hub')}>
          <ArrowLeft size={16} />
        </Button>
        <h1 className="text-2xl font-semibold tracking-tight">{transfer?.transactionId ?? workflowInstanceKey}</h1>
        <StatusBadge status={transfer?.status ?? null} />
      </div>

      {isError && <LoadError what="the transfer" error={error} />}
      {isSuccess && !transfer && (
        <p role="alert" className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Transfer {workflowInstanceKey} was not found for this tenant.
        </p>
      )}

      <div className="flex gap-4 items-start">
        <Card className="flex-1 min-w-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-gray-700">Transfer</CardTitle>
          </CardHeader>
          <CardContent>
            <InfoRow label="Transaction ID" value={formatField(transfer?.transactionId)} />
            <InfoRow label="Amount" value={transfer ? formatAmount(transfer.amount, transfer.currency) : '-'} />
            <InfoRow label="Direction" value={formatField(transfer?.direction)} />
            <InfoRow label={withTimeZone('Started At')} value={formatTime(transfer?.startedAt ?? null)} />
            <InfoRow label={withTimeZone('Completed At')} value={formatTime(transfer?.completedAt ?? null)} />
            <InfoRow label="Batch ID" value={formatField(transfer?.batchId)} />
            <InfoRow label="Client Correlation ID" value={formatField(transfer?.clientCorrelationId)} />
            <InfoRow label="Status Detail" value={formatField(transfer?.statusDetail)} />
            <InfoRow label="Error" value={formatField(transfer?.errorInformation)} />
          </CardContent>
        </Card>
        <Card className="flex-1 min-w-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-gray-700">Parties</CardTitle>
          </CardHeader>
          <CardContent>
            <InfoRow label="Payer" value={`${formatField(transfer?.payerPartyIdType)} ${formatField(transfer?.payerPartyId)}`} />
            <InfoRow label="Payer FSP" value={formatField(transfer?.payerDfspId)} />
            <InfoRow label="Payee" value={`${formatField(transfer?.payeePartyIdType)} ${formatField(transfer?.payeePartyId)}`} />
            <InfoRow label="Payee FSP" value={formatField(transfer?.payeeDfspId)} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-gray-700">Workflow variables ({variables.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Value</TableHead>
                <TableHead>{withTimeZone('Recorded')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={3} className="text-center text-muted-foreground py-8">Loading…</TableCell>
                </TableRow>
              ) : variables.length > 0 ? (
                variables.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell className="font-medium align-top">{v.name}</TableCell>
                    <TableCell className="align-top">
                      <pre className="max-h-40 max-w-xl overflow-auto whitespace-pre-wrap break-all font-mono text-xs">{v.value ?? '-'}</pre>
                    </TableCell>
                    <TableCell className="align-top whitespace-nowrap">{formatTime(v.timestamp)}</TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={3} className="text-center text-muted-foreground py-8">No variables recorded.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
