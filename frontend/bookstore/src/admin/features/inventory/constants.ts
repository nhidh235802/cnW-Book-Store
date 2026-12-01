/** Lý do điều chỉnh tồn kho (bắt buộc chọn khi Adjust stock) – lưu vào ghi chú lịch sử kho. */
export const STOCK_ADJUSTMENT_REASONS = [
  'Restock from supplier',
  'Inventory count correction',
  'Damaged or lost',
  'Customer return',
  'Other',
].map((reason) => ({ value: reason, label: reason }))
