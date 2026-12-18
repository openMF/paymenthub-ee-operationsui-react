import { useQuery } from '@tanstack/react-query'
import {
  LineChart, Line,
  BarChart, Bar,
  PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer,
} from 'recharts'
import { TrendingUp, TrendingDown } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import StatusBadge from '@/components/shared/StatusBadge'
import { failureReason } from '@/lib/failureReason'
import LoadError from '@/components/shared/LoadError'
import { fetchBatchesForReport, fetchMainBatches, LATEST_BATCHES, fetchTransferCount, fetchTransfers } from '@/lib/api/paymentHub'
import { configuredTenants } from '@/lib/tenants'
import { buildAmountByInstitution, buildFailureRateByDfsp, type OutcomeCounts } from './reportingData'

// the volume chart counts the latest transfers (it counted 20, unlabelled)
const LATEST_TRANSFERS = 100
import type { MainBatch } from '@/modules/payment-hub/types'
import { formatAmount } from '@/lib/formatAmount'
import { formatTotals } from '@/lib/formatTotals'
import { formatTime, withTimeZone } from '@/lib/formatTime'

const STATUS_COLORS: Record<string, string> = {
  COMPLETED: '#22c55e',
  IN_PROGRESS: '#f97316',
  FAILED: '#ef4444',
}

function buildStatusBreakdown(batches: MainBatch[]) {
  const total = batches.length
  if (total === 0) return []
  const counts: Record<string, number> = { COMPLETED: 0, IN_PROGRESS: 0, FAILED: 0 }
  for (const b of batches) {
    if (b.status && b.status in counts) counts[b.status] += 1
  }
  return Object.entries(counts)
    .filter(([, count]) => count > 0)
    .map(([status, count]) => ({
      name: status,
      value: Number(((count / total) * 100).toFixed(1)),
      color: STATUS_COLORS[status],
    }))
}

function buildVolumeData(transfers: { startedAt: number | null }[]) {
  const counts = new Map<string, number>()
  for (const t of transfers) {
    if (!t.startedAt) continue
    const key = new Date(t.startedAt).toISOString().slice(0, 10)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return [...counts.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-7)
    .map(([date, count]) => ({
      date: new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      count,
    }))
}

// the ministry chart reads up to this many of the newest batches, and says so when there are more
const REPORT_BATCHES = 1000

async function fetchOutcomeCounts(payeeDfspId?: string): Promise<OutcomeCounts> {
  const [completed, failed, exception] = await Promise.all(
    ['COMPLETED', 'FAILED', 'EXCEPTION'].map((status) => fetchTransferCount({ payeeDfspId, status })),
  )
  return { completed, failed, exception }
}

async function fetchFailureCountsByDfsp() {
  const [byDfsp, all] = await Promise.all([
    Promise.all(configuredTenants().map(async (dfsp) => ({ dfsp, counts: await fetchOutcomeCounts(dfsp) }))),
    fetchOutcomeCounts(),
  ])
  return { byDfsp, all }
}

const compactNumber = (v: number) => new Intl.NumberFormat(undefined, { notation: 'compact' }).format(v)

// ── KPI Card ───────────────────────────────────────────────────────────────

function KpiCard({ label, value, trend, isLoading }: { label: string; value: string; trend: 'up' | 'down'; isLoading?: boolean }) {
  const isUp = trend === 'up'
  return (
    <Card>
      <CardContent className="pt-5 pb-5">
        <p className="text-xs text-gray-500 font-medium mb-1">{label}</p>
        <div className="flex items-end gap-1.5">
          {isLoading ? (
            <div className="h-8 w-20 rounded bg-gray-100 animate-pulse" />
          ) : (
            <>
              <span className="text-3xl font-bold text-gray-800">{value}</span>
              {isUp
                ? <TrendingUp size={15} className="text-emerald-500 mb-1.5" />
                : <TrendingDown size={15} className="text-red-500 mb-1.5" />}
            </>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

// ── Page ───────────────────────────────────────────────────────────────────

export default function Reporting() {
  const { data: batchData, isLoading: isBatchesLoading, isError: isBatchesError, error: batchesError } = useQuery({
    queryKey: ['mainBatches', 'latest'],
    queryFn: () => fetchMainBatches({ limit: LATEST_BATCHES }),
  })

  const { data: transferData, isError: isTransfersError, error: transfersError } = useQuery({
    queryKey: ['transfers', 'latest'],
    queryFn: () => fetchTransfers({ size: LATEST_TRANSFERS }),
  })

  const { data: dfspCounts, isLoading: isDfspLoading, isError: isDfspError, error: dfspError } = useQuery({
    queryKey: ['transferCounts', 'byPayeeDfsp'],
    queryFn: fetchFailureCountsByDfsp,
  })

  const { data: reportBatches, isLoading: isReportBatchesLoading } = useQuery({
    queryKey: ['batches', 'report', REPORT_BATCHES],
    queryFn: () => fetchBatchesForReport(REPORT_BATCHES),
  })

  const batches: MainBatch[] = batchData?.data ?? []
  const transfers = transferData?.content ?? []

  // the totals cover every batch; the rates, chart and failed list, the latest ones loaded
  const totalBatches = batches.length
  const totalTransactions = batchData?.totalTransactions ?? 0
  const totalAmount = formatTotals(batchData?.totalsByCurrency, batchData?.totalAmount)
  const ratesNote = (batchData?.totalBatches ?? 0) > batches.length ? ` (latest ${batches.length})` : ''
  const completedBatches = batches.filter((b) => b.status === 'COMPLETED').length
  const failedBatchCount = batches.filter((b) => b.status === 'FAILED').length
  const successRate = totalBatches > 0 ? ((completedBatches / totalBatches) * 100).toFixed(1) : '0.0'
  const failureRate = totalBatches > 0 ? ((failedBatchCount / totalBatches) * 100).toFixed(1) : '0.0'

  const pieData = buildStatusBreakdown(batches)
  const volumeData = buildVolumeData(transfers)
  const failedBatches = batches.filter((b) => b.status === 'FAILED')
  const institutionBatches = reportBatches?.data ?? []
  const institutionData = buildAmountByInstitution(institutionBatches)
  const allBatches = reportBatches?.totalBatches ?? institutionBatches.length
  const dfspData = dfspCounts ? buildFailureRateByDfsp(dfspCounts.byDfsp, dfspCounts.all) : []

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-gray-800">Reporting Dashboard</h1>

      {isBatchesError && <LoadError what="batches" error={batchesError} />}
      {isTransfersError && <LoadError what="transfers" error={transfersError} />}

      {/* Row 1 — KPIs */}
      <div className="grid grid-cols-4 gap-4">
        <KpiCard label="Total Transactions" value={totalTransactions.toLocaleString()} trend="up" isLoading={isBatchesLoading} />
        <KpiCard label="Total Amount Disbursed" value={totalAmount} trend="up" isLoading={isBatchesLoading} />
        <KpiCard label={`Success Rate${ratesNote}`} value={`${successRate}%`} trend="up" isLoading={isBatchesLoading} />
        <KpiCard label={`Failure Rate${ratesNote}`} value={`${failureRate}%`} trend="down" isLoading={isBatchesLoading} />
      </div>

      {/* Row 2 — Line + Pie */}
      <div className="flex gap-4">
        {/* Transaction Volume Over Time */}
        <Card className="flex-3 min-w-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-gray-700">
              Transaction Volume Over Time
              {(transferData?.totalElements ?? 0) > transfers.length && ` (latest ${transfers.length} transfers)`}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={volumeData} margin={{ top: 4, right: 16, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="count" stroke="#1565C0" strokeWidth={2} dot={false} name="Transfers" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Batch Status Breakdown */}
        <Card className="flex-2 min-w-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-gray-700">Batch Status Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center">
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={2}
                  dataKey="value"
                >
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => `${v}%`} />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex flex-col gap-1.5 mt-2 w-full px-2">
              {pieData.map((d) => (
                <div key={d.name} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: d.color }} />
                    <span className="text-gray-600">{d.name}</span>
                  </div>
                  <span className="font-medium text-gray-800">{d.value}%</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Row 3 — amount by registering institution (ministry), failure rate by payee DFSP (PHEE-541) */}
      <div className="flex gap-4">
        <Card className="flex-1 min-w-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-gray-700">
              Amount Disbursed by Ministry
              <span className="font-normal text-gray-500">
                {' '}(completed amounts by registering institution,{' '}
                {allBatches > institutionBatches.length ? `latest ${institutionBatches.length} of ${allBatches}` : `${institutionBatches.length}`} batches)
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {institutionData.length === 0 ? (
              <p className="py-16 text-center text-sm text-muted-foreground">{isReportBatchesLoading ? 'Loading…' : 'No batches.'}</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={institutionData} margin={{ top: 4, right: 16, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="institution" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={compactNumber} />
                  <Tooltip formatter={(v, _name, item) => formatAmount(Number(v), item.payload.currency)} />
                  <Bar dataKey="amount" name="Amount" fill="#1565C0" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
        <Card className="flex-1 min-w-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-gray-700">
              Failure Rate by DFSP
              <span className="font-normal text-gray-500"> (payee DFSP, this tenant's finished transfers)</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isDfspError ? (
              <LoadError what="the failure rates" error={dfspError} />
            ) : dfspData.length === 0 ? (
              <p className="py-16 text-center text-sm text-muted-foreground">{isDfspLoading ? 'Loading…' : 'No transfers.'}</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={dfspData} margin={{ top: 4, right: 16, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="dfsp" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} unit="%" />
                  <Tooltip
                    formatter={(v, _name, item) => [`${v}% (${item.payload.failed} of ${item.payload.finished})`, 'Failed']}
                  />
                  <Bar dataKey="rate" name="Failed" fill="#ef4444" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 4 — Failed batches table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold text-gray-800">Recent Failed Batches</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-t border-gray-100">
                <th className="text-left px-6 py-2.5 text-xs font-medium text-gray-500 uppercase tracking-wide">Batch Reference</th>
                <th className="text-left px-6 py-2.5 text-xs font-medium text-gray-500 uppercase tracking-wide">{withTimeZone('Start Time')}</th>
                <th className="text-right px-6 py-2.5 text-xs font-medium text-gray-500 uppercase tracking-wide">Amount</th>
                <th className="text-left px-6 py-2.5 text-xs font-medium text-gray-500 uppercase tracking-wide">Status</th>
                <th className="text-left px-6 py-2.5 text-xs font-medium text-gray-500 uppercase tracking-wide">Reason</th>
              </tr>
            </thead>
            <tbody>
              {failedBatches.length > 0
                ? failedBatches.map((b) => (
                    <tr key={b.batchId} className="border-t border-gray-50 hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-3 font-mono text-xs text-gray-700">{b.batchId}</td>
                      <td className="px-6 py-3 text-gray-600">{formatTime(b.startedAt)}</td>
                      <td className="px-6 py-3 text-right font-medium text-gray-700">{formatAmount(b.totalAmount, b.currency)}</td>
                      <td className="px-6 py-3"><StatusBadge status={b.status} /></td>
                      <td className="px-6 py-3 max-w-md truncate text-xs text-red-700" title={failureReason(b.note) ?? undefined}>
                        {failureReason(b.note) ?? '-'}
                      </td>
                    </tr>
                  ))
                : (
                    <tr>
                      <td colSpan={5} className="text-center text-muted-foreground py-8">
                        {isBatchesError ? 'No batches loaded.' : 'No failed batches.'}
                      </td>
                    </tr>
                  )
              }
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  )
}
