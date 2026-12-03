import type { FulfillmentStatus } from '@/admin/features/orders/types'
import type { DiscountType } from '@/admin/features/promotions/types'

/** Số liệu của một khoảng thời gian trong báo cáo (ngày, tuần hoặc tháng). */
export interface ReportInterval {
  /** Nhãn đầy đủ trong bảng, vd. "Sep 19 – Sep 25" */
  label: string
  /** Nhãn ngắn trên trục biểu đồ, vd. "Sep 19" */
  axisLabel: string
  /** Số đơn được tạo. */
  orders: number
  /** Doanh thu của đơn hoàn tất. */
  revenue: number
}

export interface ReportSummary {
  totalRevenue: number
  completedOrders: number
  totalOrders: number
  averageOrderValue: number
  newCustomers: number
  /** % đơn chuyển khoản đã hủy; null khi không có đơn chuyển khoản. */
  bankingExpiredRate: number | null
  /** Tiền hoàn đang chờ khách điền tài khoản, tính tới hiện tại (không theo khoảng ngày). */
  pendingRefundAmount: number
}

export type OrderStatusCounts = Record<FulfillmentStatus, number>

export interface BestSeller {
  bookId: string
  title: string
  quantitySold: number
  revenue: number
}

export interface CouponUse {
  code: string
  description: string | null
  discountType: DiscountType
  usedCount: number
  totalDiscount: number
}

export type ExportReport = 'revenue' | 'orders-over-time' | 'orders-by-status' | 'best-sellers' | 'coupons'
