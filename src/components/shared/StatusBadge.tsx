import { cn } from '@/lib/utils'

const statusStyles: Record<string, string> = {
  Completed: 'bg-green-100 text-green-700',
  COMPLETED: 'bg-green-100 text-green-700',
  'Partially Authorized': 'bg-orange-100 text-orange-700',
  Rejected: 'bg-red-100 text-red-700',
  Pending: 'bg-yellow-100 text-yellow-700',
  IN_PROGRESS: 'bg-blue-100 text-blue-700',
  Failed: 'bg-red-100 text-red-700',
  FAILED: 'bg-red-100 text-red-700',
  Unknown: 'bg-gray-100 text-gray-600',
  // Transfer outcome unknown: the switch may or may not have committed it, the payer's hold is kept (PHEE-477)
  UNKNOWN: 'bg-amber-100 text-amber-800 ring-1 ring-inset ring-amber-300',
  // Outcome known, but booking or releasing the payer's funds failed (PHEE-477)
  EXCEPTION: 'bg-orange-100 text-orange-800 ring-1 ring-inset ring-orange-300',
  // Transaction request states (bff TransactionRequestState)
  INITIATED: 'bg-yellow-100 text-yellow-700',
  RECEIVED: 'bg-blue-100 text-blue-700',
  REQUEST_ACCEPTED: 'bg-blue-100 text-blue-700',
  ACCEPTED: 'bg-blue-100 text-blue-700',
  REJECTED: 'bg-red-100 text-red-700',
  SUCCESS: 'bg-green-100 text-green-700',
  // Voucher statuses
  Active: 'bg-green-100 text-green-700',
  Inactive: 'bg-gray-100 text-gray-600',
  'Inactive-G2P': 'bg-red-100 text-red-700',
  Canceled: 'bg-red-100 text-red-700',
  Expired: 'bg-purple-100 text-purple-700',
  Utilized: 'bg-gray-200 text-[#374151]',
  Suspended: 'bg-orange-100 text-orange-700',
}

const statusTitles: Record<string, string> = {
  UNKNOWN: 'Outcome unknown: operator decision needed',
  EXCEPTION: 'Booking or releasing the funds failed: operator decision needed',
}

export default function StatusBadge({
  status,
  label,
}: {
  status: string | null | undefined
  label?: string
}) {
  if (!status) {
    return (
      <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-gray-100 text-gray-600">
        -
      </span>
    )
  }

  return (
    <span
      title={statusTitles[status]}
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        statusStyles[status] ?? 'bg-gray-100 text-gray-600'
      )}
    >
      {label ?? status}
    </span>
  )
}
