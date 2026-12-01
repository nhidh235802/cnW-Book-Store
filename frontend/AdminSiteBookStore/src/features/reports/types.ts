/** Số liệu của một khoảng thời gian trong báo cáo (vd. một tuần). */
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

export interface BestSeller {
  bookId: string
  title: string
  quantitySold: number
  revenue: number
}
