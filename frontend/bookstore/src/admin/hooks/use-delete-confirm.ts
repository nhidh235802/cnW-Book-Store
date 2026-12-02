import { useState } from 'react'
import { useAction } from './use-action'

/**
 * Luồng "bấm Delete → hỏi xác nhận → gọi API → tải lại danh sách".
 *
 *   const del = useDeleteConfirm<CategoryRow>(categoriesApi.remove)
 *   <Button onClick={() => del.ask(row)}>Delete</Button>
 *   <ConfirmDialog {...del.dialogProps} title="Delete category" message={`Delete “${del.target?.name}”?`} />
 *
 * Lỗi của backend (409 khi còn dữ liệu liên quan…) hiện trong hộp thoại; thành công thì đóng và loader chạy lại.
 */
export function useDeleteConfirm<T extends { id: string }>(remove: (id: string) => Promise<unknown>) {
  // Bị từ chối thường vì dữ liệu đang hiển thị đã cũ → tải lại danh sách phía sau hộp thoại.
  const action = useAction(remove, { refreshOnError: true })
  const [target, setTarget] = useState<T | null>(null)

  return {
    /** Dòng đang chờ xác nhận xóa (null = hộp thoại đóng). */
    target,
    ask: (row: T) => {
      action.resetError()
      setTarget(row)
    },
    dialogProps: {
      open: target !== null,
      pending: action.pending,
      error: action.error,
      onClose: () => setTarget(null),
      onConfirm: async () => {
        if (target && (await action.run(target.id))) setTarget(null)
      },
    },
  }
}
