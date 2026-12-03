import { useState } from 'react'
import { useRevalidator } from 'react-router'

/**
 * Bọc một thao tác ghi dữ liệu (tạo/sửa/cập nhật):
 * - theo dõi trạng thái `pending` để khóa nút Save,
 * - bắt lỗi thành chuỗi `error` để hiển thị,
 * - thành công thì chạy lại loader của route để bảng/chi tiết tự cập nhật,
 * - mất phiên đăng nhập thì chuyển tới trang login,
 * - `refreshOnError`: bị từ chối cũng chạy lại loader (vd. người khác vừa xử lý, dữ liệu đang hiển thị đã cũ).
 *
 * Ví dụ:
 *   const save = useAction(categoriesApi.update)
 *   if (await save.run(id, values)) closeDialog()
 */
export function useAction<Args extends unknown[], Result>(
  fn: (...args: Args) => Promise<Result>,
  { refreshOnError = false }: { refreshOnError?: boolean } = {},
) {
  const revalidator = useRevalidator()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(...args: Args): Promise<boolean> {
    setPending(true)
    setError(null)
    try {
      await fn(...args)
      await revalidator.revalidate()
      return true
    } catch (cause) {
      const location = cause instanceof Response ? cause.headers.get('Location') : null
      // Mất phiên: `location` là URL tuyệt đối tới trang login của Next, nằm ngoài basename /admin của router
      // (navigate() sẽ hiểu nhầm là đường dẫn tương đối) → tải lại cả trang.
      if (location) window.location.assign(location)
      else {
        setError(cause instanceof Error ? cause.message : 'Something went wrong. Please try again.')
        if (refreshOnError) await revalidator.revalidate()
      }
      return false
    } finally {
      setPending(false)
    }
  }

  return { run, pending, error, resetError: () => setError(null) }
}
