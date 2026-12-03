import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/admin/lib/cn'
import { Button } from './button'

const SIZE_CLASSES = {
  sm: 'max-w-[520px]',
  md: 'max-w-[600px]',
  lg: 'max-w-[720px]',
} as const

interface DialogProps {
  open: boolean
  title: string
  onClose: () => void
  size?: keyof typeof SIZE_CLASSES
  children: ReactNode
}

/**
 * Hộp thoại dựa trên thẻ <dialog> gốc của trình duyệt:
 * có sẵn khóa focus, phím Esc để đóng và lớp nền mờ.
 *
 * Nội dung chỉ được mount khi `open` = true, nên form bên trong
 * tự khởi tạo lại state mỗi lần mở dialog. Mẫu dùng:
 *
 *   <Dialog open={open} title="Category editor" onClose={close}>
 *     <CategoryEditorForm ... />      // tự chứa <form> + <DialogActions>
 *   </Dialog>
 */
export function Dialog({ open, title, onClose, size = 'md', children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      // Esc hoặc dialog.close() → báo cho component cha để đồng bộ state `open`
      onClose={onClose}
      aria-label={title}
      className={cn(
        'm-auto w-[calc(100%-2rem)] rounded-xl border border-line bg-surface p-0 text-ink shadow-xl',
        'backdrop:bg-ink/40',
        SIZE_CLASSES[size],
      )}
    >
      {open && (
        <>
          <header className="flex items-center justify-between px-6 pt-6 pb-5">
            <h2 className="text-xl font-semibold text-ink">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded p-1 text-ink-muted hover:bg-surface-muted hover:text-ink"
            >
              <X className="size-4" />
            </button>
          </header>
          <div className="px-6">{children}</div>
        </>
      )}
    </dialog>
  )
}

interface DialogActionsProps {
  onCancel: () => void
  pending?: boolean
  submitLabel?: string
  cancelLabel?: string
}

/** Hàng nút cuối dialog: [Cancel] [Save]. Nút Save là submit của <form> bao ngoài. */
export function DialogActions({
  onCancel,
  pending = false,
  submitLabel = 'Save',
  cancelLabel = 'Cancel',
}: DialogActionsProps) {
  return (
    <div className="flex justify-end gap-3 py-6">
      <Button variant="secondary" className="min-w-28" onClick={onCancel}>
        {cancelLabel}
      </Button>
      <Button type="submit" disabled={pending} className="min-w-32">
        {pending ? 'Saving…' : submitLabel}
      </Button>
    </div>
  )
}
