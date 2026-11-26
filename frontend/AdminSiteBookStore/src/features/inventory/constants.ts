/** Lý do điều chỉnh tồn kho (bắt buộc chọn khi Adjust stock). */
export const STOCK_ADJUSTMENT_REASONS = [
  { value: 'restock', label: 'Restock from supplier' },
  { value: 'count', label: 'Inventory count correction' },
  { value: 'damaged', label: 'Damaged or lost' },
  { value: 'returned', label: 'Customer return' },
  { value: 'other', label: 'Other' },
]
