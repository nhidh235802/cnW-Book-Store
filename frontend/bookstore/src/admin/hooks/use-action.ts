import { useState } from 'react'
import { useNavigate, useRevalidator } from 'react-router'

/**
 * Bọc một thao tác ghi dữ liệu (tạo/sửa/cập nhật):
 * - theo dõi trạng thái `pending` để khóa nút Save,
 * - bắt lỗi thành chuỗi `error` để hiển thị,
 * - thành công thì chạy lại loader của route để bảng/chi tiết tự cập nhật,
 * - mất phiên đăng nhập thì chuyển tới trang login.
 *
 * Ví dụ:
 *   const save = useAction(categoriesApi.update)
 *   if (await save.run(id, values)) closeDialog()
 */
export function useAction<Args extends unknown[], Result>(fn: (...args: Args) => Promise<Result>) {
  const revalidator = useRevalidator()
  const navigate = useNavigate()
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
      if (location) navigate(location)
      else setError(cause instanceof Error ? cause.message : 'Something went wrong. Please try again.')
      return false
    } finally {
      setPending(false)
    }
  }

  return { run, pending, error, resetError: () => setError(null) }
}
