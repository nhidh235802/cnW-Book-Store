import { Button } from '@/admin/components/ui/button'
import { DetailItem } from '@/admin/components/ui/detail-item'
import { formatDateTime } from '@/admin/lib/format'
import { ENTITY_LABELS, actionLabel } from '../list'
import type { AuditEntry } from '../types'

/** Giá trị trong `old_values` / `new_values` thành chữ đọc được. */
function show(value: unknown): string {
  if (value === undefined) return '—'
  if (typeof value === 'string') return value === '' ? '""' : value
  return JSON.stringify(value, null, 1)
}

/** Một dòng nhật ký: ai, làm gì, trên đối tượng nào, giá trị trước và sau. */
export function AuditEntryDetail({ entry, onClose }: { entry: AuditEntry; onClose: () => void }) {
  const before = entry.oldValues ?? {}
  const after = entry.newValues ?? {}
  const fields = [...new Set([...Object.keys(before), ...Object.keys(after)])]

  return (
    <>
      <dl className="grid gap-4 sm:grid-cols-2">
        <DetailItem label="Action">
          {actionLabel(entry.action)} <span className="text-xs text-ink-muted">({entry.action})</span>
        </DetailItem>
        <DetailItem label="When">{formatDateTime(entry.createdAt)}</DetailItem>
        <DetailItem label="Admin">
          {entry.adminName ?? 'Unknown'}
          {entry.adminEmail && <span className="block text-xs break-all text-ink-muted">{entry.adminEmail}</span>}
        </DetailItem>
        <DetailItem label={ENTITY_LABELS[entry.entityType] ?? entry.entityType}>
          <span className="text-xs break-all">{entry.entityId ?? '—'}</span>
        </DetailItem>
        <DetailItem label="IP address">{entry.ip ?? '—'}</DetailItem>
        <DetailItem label="Browser">
          <span className="text-xs break-all">{entry.userAgent ?? '—'}</span>
        </DetailItem>
      </dl>

      <h3 className="mt-5 mb-2 text-sm font-semibold">Values</h3>
      {fields.length === 0 ? (
        <p className="text-[13px] text-ink-muted">No values were recorded for this action.</p>
      ) : (
        <div className="max-h-72 overflow-auto rounded-md border border-line">
          <table className="w-full table-fixed text-left text-xs">
            <thead className="bg-surface-muted text-ink-muted">
              <tr>
                <th className="w-1/4 px-3 py-2 font-medium">Field</th>
                <th className="px-3 py-2 font-medium">Before</th>
                <th className="px-3 py-2 font-medium">After</th>
              </tr>
            </thead>
            <tbody>
              {fields.map((field) => (
                <tr key={field} className="border-t border-line align-top">
                  <th scope="row" className="px-3 py-2 font-medium break-words">
                    {field}
                  </th>
                  <td className="px-3 py-2 break-words whitespace-pre-wrap text-ink-soft">{show(before[field])}</td>
                  <td className="px-3 py-2 break-words whitespace-pre-wrap">{show(after[field])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex justify-end py-6">
        <Button variant="secondary" className="min-w-28" onClick={onClose}>
          Close
        </Button>
      </div>
    </>
  )
}
