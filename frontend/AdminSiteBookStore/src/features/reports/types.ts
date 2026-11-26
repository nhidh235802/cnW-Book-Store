/** Số liệu của một khoảng thời gian trong báo cáo (vd. một tuần). */
export interface ReportInterval {
  /** Nhãn đầy đủ trong bảng, vd. "Sep 19–25, 2026" */
  label: string
  /** Nhãn ngắn trên trục biểu đồ, vd. "Sep 19" */
  axisLabel: string
  orders: number
  revenue: number
}
