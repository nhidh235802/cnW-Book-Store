import { useState } from 'react'
import { useLocation } from 'react-router'
import { Button } from '@/admin/components/ui/button'
import { ConfirmDialog } from '@/admin/components/ui/confirm-dialog'
import type { RowSelection } from '@/admin/components/ui/data-table'
import { useAction } from '@/admin/hooks/use-action'

export interface BulkDeleteResult {
  succeeded: number
  failed: { id: string; reason: string }[]
}

interface BulkDeleteOptions {
  /** Id các dòng của trang đang xem. */
  rowIds: readonly string[]
  remove: (ids: string[]) => Promise<BulkDeleteResult>
  noun: { one: string; many: string }
  /** Câu giải thích trong hộp xác nhận. */
  warning: string
}

const NO_SELECTION: ReadonlySet<string> = new Set()

/**
 * Chọn nhiều dòng rồi xóa: trả `selection` và `toolbar` cho ServerListPanel, `dialog` để render ngoài bảng.
 * Dòng không xóa được (còn sách…) được báo kèm lý do, các dòng khác vẫn xóa.
 */
export function useBulkDelete({ rowIds, remove, noun, warning }: BulkDeleteOptions) {
  const { search } = useLocation()
  // Lựa chọn gắn với URL hiện tại: đổi trang/bộ lọc/từ khóa thì tự bỏ chọn.
  const [chosen, setChosen] = useState<{ search: string; ids: ReadonlySet<string> }>({ search, ids: NO_SELECTION })
  const selected = chosen.search === search ? chosen.ids : NO_SELECTION
  const ids = rowIds.filter((id) => selected.has(id))
  const [outcome, setOutcome] = useState<BulkDeleteResult | null>(null)
  const [confirming, setConfirming] = useState(false)
  const action = useAction(async (targets: string[]) => setOutcome(await remove(targets)), { refreshOnError: true })
  const named = (count: number) => `${count} ${count === 1 ? noun.one : noun.many}`

  const selection: RowSelection = { selected, onChange: (next) => setChosen({ search, ids: next }) }

  const toolbar = (
    <>
      {ids.length > 0 && (
        <div
          role="toolbar"
          aria-label="Bulk actions"
          className="flex flex-wrap items-center gap-2 border-y border-line bg-brand-50 px-6 py-2.5"
        >
          <span className="mr-2 text-sm font-medium text-ink">{ids.length} selected</span>
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              action.resetError()
              setOutcome(null)
              setConfirming(true)
            }}
          >
            Delete
          </Button>
          <Button
            variant="subtle"
            size="sm"
            className="ml-auto"
            onClick={() => setChosen({ search, ids: NO_SELECTION })}
          >
            Clear selection
          </Button>
        </div>
      )}
      {outcome && (
        <div role="status" className="px-6 py-3 text-sm text-ink-soft">
          {outcome.succeeded > 0 && <p>{named(outcome.succeeded)} deleted.</p>}
          {outcome.failed.length > 0 && (
            <p className="text-danger-fg">
              {outcome.failed.length} could not be deleted:{' '}
              {[...new Set(outcome.failed.map((item) => item.reason))].join('; ')}.
            </p>
          )}
        </div>
      )}
    </>
  )

  const dialog = (
    <ConfirmDialog
      open={confirming}
      title={`Delete selected ${noun.many}`}
      message={`Delete ${named(ids.length)}? ${warning}`}
      pending={action.pending}
      error={action.error}
      onClose={() => setConfirming(false)}
      onConfirm={async () => {
        if (!(await action.run(ids))) return
        setConfirming(false)
        setChosen({ search, ids: NO_SELECTION })
      }}
    />
  )

  return { selection, toolbar, dialog }
}
