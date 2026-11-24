import type { UIMatch } from 'react-router'

/**
 * Metadata gắn vào mỗi route qua thuộc tính `handle`.
 * Layout đọc nó bằng useMatches() để dựng breadcrumb và ô tìm kiếm.
 */
export interface RouteHandle {
  /** Nhãn breadcrumb – chuỗi cố định hoặc tính từ params/loaderData. */
  crumb?: string | ((match: UIMatch) => string)
  /** Trang danh sách hỗ trợ ?q= – ô tìm kiếm trên topbar sẽ lọc ngay tại trang này. */
  searchable?: boolean
}

export function getHandle(match: UIMatch): RouteHandle {
  return (match.handle ?? {}) as RouteHandle
}
