export interface AuditEntry {
  /** bigint dạng chuỗi */
  id: string
  adminName: string | null
  adminEmail: string | null
  /** Vd. "coupon.toggle" */
  action: string
  /** Vd. "coupon" */
  entityType: string
  entityId: string | null
  oldValues: Record<string, unknown> | null
  newValues: Record<string, unknown> | null
  ip: string | null
  userAgent: string | null
  createdAt: string
}
