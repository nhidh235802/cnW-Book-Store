import type { ReactNode } from 'react'
import { Button } from './button'
import { Dialog } from './dialog'
import { FormError } from './form'

interface ConfirmDialogProps {
  open: boolean
  title: string
  /** Nội dung hỏi, vd. `Delete “Atomic Habits”? This cannot be undone.` */
  message: ReactNode
  confirmLabel?: string
  /** Chữ trên nút khi đang chạy. */
  pendingLabel?: string
  pending?: boolean
  /** Lỗi từ backend (vd. 409 "Danh mục còn sách") hiển thị ngay trong hộp thoại. */
  error?: string | null
  onConfirm: () => void
  onClose: () => void
}

/** Hộp thoại xác nhận cho thao tác không hoàn tác (xóa…). */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  pendingLabel = 'Deleting…',
  pending = false,
  error,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} title={title} size="sm" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-ink-soft">{message}</p>
        <FormError message={error ?? null} />
      </div>
      <div className="flex justify-end gap-3 py-6">
        <Button variant="secondary" className="min-w-28" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="danger" className="min-w-28" disabled={pending} onClick={onConfirm}>
          {pending ? pendingLabel : confirmLabel}
        </Button>
      </div>
    </Dialog>
  )
}
