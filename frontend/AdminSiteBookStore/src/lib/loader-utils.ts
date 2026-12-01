import { data } from 'react-router'
import { ApiError } from './http'

/**
 * Dùng trong loader: nếu bản ghi không tồn tại (404) hoặc id trên URL sai định dạng (422)
 * thì ném lỗi 404 để route hiển thị trang "Not found" thay vì lỗi chung.
 */
export async function orNotFound<T>(promise: Promise<T>): Promise<T> {
  try {
    return await promise
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 422)) {
      throw data(error.message, { status: 404 })
    }
    throw error
  }
}
