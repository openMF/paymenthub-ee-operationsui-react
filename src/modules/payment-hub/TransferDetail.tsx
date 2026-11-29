import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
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

/** Values longer than this (a channel request, a batch payload) are cut, with a toggle: the DOM gets one copy at most. */
export const VALUE_PREVIEW_CHARS = 2000

const prettyJson = (value: string) => {
  const trimmed = value.trim()
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return value
  try {
    return JSON.stringify(JSON.parse(trimmed), null, 2)
  } catch {
    return value
  }
}

function VariableValue({ name, value }: { name: string; value: string | null }) {
  const [showAll, setShowAll] = useState(false)
  if (value == null) return <span className="text-muted-foreground">-</span>
  const text = prettyJson(value)
  const cut = !showAll && text.length > VALUE_PREVIEW_CHARS
  return (
    <div>
      <pre
        tabIndex={0}
        aria-label={`Value of ${name}`}
        className="max-h-40 max-w-xl overflow-auto whitespace-pre-wrap break-all font-mono text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1565C0]"
      >
        {cut ? `${text.slice(0, VALUE_PREVIEW_CHARS)}…` : text}
      </pre>
      {text.length > VALUE_PREVIEW_CHARS && (
        <button type="button" className="mt-1 text-xs text-[#1565C0] hover:underline" onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Show less' : `Show all (${text.length} characters)`}
        </button>
      )}
    </div>
  )
}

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
  const location = useLocation()
  // workflow instance keys are numbers; anything else can't be a transfer, and the bff would answer 400
  const validKey = !!workflowInstanceKey && /^\d+$/.test(workflowInstanceKey)

  const { data, isLoading, isError, error, isSuccess } = useQuery({
    queryKey: ['transferDetail', workflowInstanceKey],
    queryFn: () => fetchTransferDetail(workflowInstanceKey!),
    enabled: validKey,
  })

  const transfer = data?.transfer ?? null
  const variables = data?.variables ?? []
  const tasks = data?.tasks ?? []
  const notFound = !validKey || (isSuccess && !transfer)
  const showDetail = !isError && !notFound
  // back to where the user came from (the transfers tab, its page and filters); a link opened directly goes to the list
  const goBack = () => (location.key !== 'default' ? navigate(-1) : navigate('/payment-hub'))

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="icon-sm" aria-label="Back to transfers" onClick={goBack}>
          <ArrowLeft size={16} />
        </Button>
        <h1 className="text-2xl font-semibold tracking-tight">{transfer?.transactionId ?? workflowInstanceKey}</h1>
        <StatusBadge status={transfer?.status ?? null} />
      </div>

      {isError && <LoadError what="the transfer" error={error} />}
      {notFound && (
        <p role="alert" className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Transfer {workflowInstanceKey} was not found for this tenant.
        </p>
      )}

      {showDetail && (
      <>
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
                      <VariableValue name={v.name} value={v.value} />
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

      {tasks.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-gray-700">Workflow tasks ({tasks.length})</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Element</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Intent</TableHead>
                  <TableHead>{withTimeZone('Recorded')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tasks.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="font-medium">{formatField(t.elementId)}</TableCell>
                    <TableCell>{formatField(t.type)}</TableCell>
                    <TableCell>{formatField(t.intent)}</TableCell>
                    <TableCell className="whitespace-nowrap">{formatTime(t.timestamp)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
      </>
      )}
    </div>
  )
}
