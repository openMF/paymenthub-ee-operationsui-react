/**
 * Why a batch failed, from the note the importer writes for a failed flow (PHEE-512): "Failed Batch Request:
 * <end event>", then "(<errorCode>: <errorDescription>)" when the flow says why. Returns that reason, or the end
 * event when there's none; null for any other note, or none.
 */
export function failureReason(note: string | null | undefined): string | null {
  const prefix = 'Failed Batch Request: '
  if (!note || !note.startsWith(prefix)) return null
  const rest = note.slice(prefix.length)
  const open = rest.indexOf(' (')
  if (open >= 0 && rest.endsWith(')')) return rest.slice(open + 2, -1)
  return open >= 0 ? rest.slice(open + 2) : rest
}
