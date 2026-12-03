import { useState } from 'react'
import { Button } from '@/admin/components/ui/button'
import { reportsApi } from '../api'
import type { ReportRange } from '../range'
import type { ExportReport } from '../types'

/** Nút tải CSV của một báo cáo theo khoảng ngày đang xem. */
export function ExportButton({ report, range }: { report: ExportReport; range: ReportRange }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function download() {
    setPending(true)
    setError(null)
    try {
      await reportsApi.exportCsv(report, range)
    } catch (cause) {
      // Mất phiên: lớp http trả redirect tới trang login (xem use-action.ts).
      const location = cause instanceof Response ? cause.headers.get('Location') : null
      if (location) window.location.assign(location)
      else setError(cause instanceof Error ? cause.message : 'The export failed. Please try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <span className="flex flex-col items-end gap-1">
      <Button variant="secondary" size="sm" onClick={download} disabled={pending}>
        {pending ? 'Exporting…' : 'Export CSV'}
      </Button>
      {error && (
        <span role="alert" className="max-w-64 text-right text-xs text-danger-fg">
          {error}
        </span>
      )}
    </span>
  )
}
