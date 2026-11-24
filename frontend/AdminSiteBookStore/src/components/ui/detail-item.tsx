import type { ReactNode } from 'react'

/** Cặp nhãn nhỏ + giá trị, dùng trong các thẻ chi tiết / dialog chỉ đọc. */
export function DetailItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="mt-1.5 text-sm text-ink">{children}</dd>
    </div>
  )
}
