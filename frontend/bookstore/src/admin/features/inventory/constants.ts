import type { SelectOption } from '@/admin/components/ui/form'
import type { StatusConfig } from '@/admin/lib/status'
import type { AdjustmentType, MovementType } from './types'

export const ADJUSTMENT_TYPES: readonly SelectOption<AdjustmentType>[] = [
  { value: 'set', label: 'Set exact quantity' },
  { value: 'increase', label: 'Add to stock' },
  { value: 'decrease', label: 'Remove from stock' },
]

/** Hàng mua từ nhà cung cấp phải đi qua phiếu nhập (có giá vốn), không phải điều chỉnh tay. */
export const RESTOCK_REASON = 'Restock from supplier'

/** Lý do điều chỉnh tồn kho (bắt buộc chọn khi Adjust stock) – lưu vào ghi chú lịch sử kho. */
export const STOCK_ADJUSTMENT_REASONS = [
  RESTOCK_REASON,
  'Inventory count correction',
  'Damaged or lost',
  'Customer return',
  'Other',
].map((reason) => ({ value: reason, label: reason }))

export const MOVEMENT_TYPE: StatusConfig<MovementType> = {
  import: { label: 'Import', tone: 'success' },
  sale: { label: 'Sale', tone: 'neutral' },
  cancel_release: { label: 'Order cancelled', tone: 'neutral' },
  return: { label: 'Customer return', tone: 'warning' },
  refused_return: { label: 'Refused delivery', tone: 'warning' },
  adjustment: { label: 'Adjustment', tone: 'neutral' },
}

/** Giới hạn của backend cho tồn kho và phiếu nhập. */
export const STOCK_LIMITS = {
  quantity: 1_000_000,
  unitCost: 1_000_000_000,
  importLines: 100,
  supplierName: 150,
  note: 1000,
}
