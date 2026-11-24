import { data } from 'react-router'
import { NotFoundError } from './mock-collection'

/**
 * Dùng trong loader: nếu bản ghi không tồn tại thì ném lỗi 404
 * để route hiển thị trang "Not found" thay vì lỗi chung.
 */
export async function orNotFound<T>(promise: Promise<T>): Promise<T> {
  try {
    return await promise
  } catch (error) {
    if (error instanceof NotFoundError) throw data(error.message, { status: 404 })
    throw error
  }
}
