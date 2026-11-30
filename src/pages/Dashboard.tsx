import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { TrendingUp, Landmark, Ticket, Users, SlidersHorizontal, UserPlus } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import StatusBadge from '@/components/shared/StatusBadge'
import LoadError, { NotAvailable } from '@/components/shared/LoadError'
import { fetchMainBatches, LATEST_BATCHES } from '@/lib/api/paymentHub'
import { formatAmount } from '@/lib/formatAmount'
import { formatTotals } from '@/lib/formatTotals'
import { formatTime, withTimeZone } from '@/lib/formatTime'

export default function Dashboard() {
  const navigate = useNavigate()

  const { data: batchData, isLoading: isBatchesLoading, isError: isBatchesError, error: batchesError } = useQuery({
    queryKey: ['mainBatches', 'latest'],
    queryFn: () => fetchMainBatches({ limit: LATEST_BATCHES }),
  })

  const batches = batchData?.data ?? []
  const recentBatches = batches.slice(0, 5)

  // the totals cover every batch; the completed count, only the latest ones loaded
  const totalBatches = batchData?.totalBatches ?? 0
  const totalTransactions = batchData?.totalTransactions ?? 0
  const totalAmount = formatTotals(batchData?.totalsByCurrency, batchData?.totalAmount)
  const completedBatches = batches.filter((b) => b.status === 'COMPLETED').length
  const completedSubtitle = totalBatches > batches.length ? `Of the latest ${batches.length}` : 'Payment Hub'

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-gray-800">Dashboard</h1>

      {isBatchesError && <LoadError what="batches" error={batchesError} />}

      {/* Row 1 — Stats */}
      <div className="grid grid-cols-4 gap-4">
        <StatCard
          label="Total Batches"
          value={totalBatches}
          subtitle="Payment Hub"
          icon={<Landmark size={20} className="text-white" />}
          iconBg="bg-[#1565C0]"
          trend="up"
          isLoading={isBatchesLoading}
        />
        <StatCard
          label="Total Transactions"
          value={totalTransactions}
          subtitle="Payment Hub"
          icon={<Ticket size={20} className="text-white" />}
          iconBg="bg-emerald-500"
          trend="up"
          isLoading={isBatchesLoading}
        />
        <StatCard
          label="Total Amount Disbursed"
          value={totalAmount}
          subtitle="Payment Hub"
          icon={<Users size={20} className="text-white" />}
          iconBg="bg-orange-500"
          trend="up"
          isLoading={isBatchesLoading}
        />
        <StatCard
          label="Completed Batches"
          value={completedBatches}
          subtitle={completedSubtitle}
          icon={<SlidersHorizontal size={20} className="text-white" />}
          iconBg="bg-purple-500"
          dot
          isLoading={isBatchesLoading}
        />
      </div>

      {/* Row 2 — Tables */}
      <div className="flex gap-4">
        {/* Recent Batches (60%) */}
        <Card className="flex-3 min-w-0">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold text-gray-800">Recent Batches</CardTitle>
              <Link to="/payment-hub" className="text-xs text-[#1565C0] hover:underline font-medium">
                View All →
              </Link>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-t border-gray-100">
                  <th className="text-left px-6 py-2.5 text-xs font-medium text-gray-500 uppercase tracking-wide">Batch Reference</th>
                  <th className="text-left px-6 py-2.5 text-xs font-medium text-gray-500 uppercase tracking-wide">{withTimeZone('Start Time')}</th>
                  <th className="text-left px-6 py-2.5 text-xs font-medium text-gray-500 uppercase tracking-wide">{withTimeZone('Completed Time')}</th>
                  <th className="text-right px-6 py-2.5 text-xs font-medium text-gray-500 uppercase tracking-wide">Amount</th>
                  <th className="text-left px-6 py-2.5 text-xs font-medium text-gray-500 uppercase tracking-wide">Status</th>
                </tr>
              </thead>
              <tbody>
                {isBatchesLoading
                  ? Array.from({ length: 5 }).map((_, i) => (
                      <tr key={i} className="border-t border-gray-50">
                        {Array.from({ length: 5 }).map((__, j) => (
                          <td key={j} className="px-6 py-3">
                            <div className="h-4 rounded bg-gray-100 animate-pulse w-full" />
                          </td>
                        ))}
                      </tr>
                    ))
                  : recentBatches.length === 0
                  ? (
                      <tr className="border-t border-gray-50">
                        <td colSpan={5} className="px-6 py-8 text-center text-muted-foreground">
                          {isBatchesError ? 'No batches loaded.' : 'No records found.'}
                        </td>
                      </tr>
                    )
                  : recentBatches.map((b) => (
                      <tr key={b.batchId} className="border-t border-gray-50 hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-3 font-mono text-xs text-gray-700">{b.batchId}</td>
                        <td className="px-6 py-3 text-gray-600">{formatTime(b.startedAt)}</td>
                        <td className="px-6 py-3 text-gray-600">{formatTime(b.completedAt)}</td>
                        <td className="px-6 py-3 text-right text-gray-700 font-medium">{formatAmount(b.totalAmount, b.currency)}</td>
                        <td className="px-6 py-3">
                          <StatusBadge status={b.status ?? 'Unknown'} />
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        {/* Recent Vouchers (40%) */}
        <Card className="flex-2 min-w-0">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold text-gray-800">Recent Vouchers</CardTitle>
              <Link to="/vouchers" className="text-xs text-[#1565C0] hover:underline font-medium">
                View All →
              </Link>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="px-6 pb-4">
              <NotAvailable what="Vouchers are" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Row 3 — Quick Actions */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold text-gray-800">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent className="flex gap-3">
          <button
            type="button"
            onClick={() => navigate('/payment-hub')}
            className="flex items-center gap-2 px-4 py-2 rounded-md bg-[#1565C0] hover:bg-[#0d47a1] text-white text-sm font-medium transition-colors"
          >
            <Landmark size={15} />
            Upload Batch
          </button>
          <button
            type="button"
            onClick={() => navigate('/vouchers')}
            className="flex items-center gap-2 px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium transition-colors"
          >
            <Ticket size={15} />
            Create Voucher
          </button>
          <button
            type="button"
            onClick={() => navigate('/account-mapper')}
            className="flex items-center gap-2 px-4 py-2 rounded-md bg-orange-500 hover:bg-orange-600 text-white text-sm font-medium transition-colors"
          >
            <UserPlus size={15} />
            Add Beneficiary
          </button>
        </CardContent>
      </Card>
    </div>
  )
}

function StatCard({
  label,
  value,
  subtitle,
  icon,
  iconBg,
  trend,
  dot,
  isLoading,
}: {
  label: string
  value: number | string
  subtitle: string
  icon: React.ReactNode
  iconBg: string
  trend?: 'up'
  dot?: boolean
  isLoading?: boolean
}) {
  return (
    <Card>
      <CardContent className="pt-5 pb-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs text-gray-500 font-medium mb-1">{label}</p>
            <div className="flex items-end gap-1.5">
              {isLoading ? (
                <div className="h-8 w-16 rounded bg-gray-100 animate-pulse" />
              ) : (
                <span className="text-3xl font-bold text-gray-800">{value}</span>
              )}
              {!isLoading && trend === 'up' && (
                <TrendingUp size={15} className="text-emerald-500 mb-1.5" />
              )}
              {!isLoading && dot && (
                <span className="w-2 h-2 rounded-full bg-emerald-500 mb-2.5 inline-block" />
              )}
            </div>
            <p className="text-xs text-gray-400 mt-1">{subtitle}</p>
          </div>
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${iconBg}`}>
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
