/**
 * Kho dữ liệu giả lập dùng chung cho mọi feature.
 * Các file `features/<x>/api.ts` là nơi DUY NHẤT được import file này –
 * khi có backend, xóa thư mục `mocks/` và sửa các file api.ts sang gọi HTTP.
 */
import { createMockCollection } from '@/lib/mock-collection'
import { authorSeed, bookSeed, categorySeed } from './seed/catalog'
import { promotionSeed, reviewSeed } from './seed/engagement'
import { customerSeed, orderSeed } from './seed/sales'

export const db = {
  books: createMockCollection('Book', bookSeed),
  categories: createMockCollection('Category', categorySeed),
  authors: createMockCollection('Author', authorSeed),
  orders: createMockCollection('Order', orderSeed),
  customers: createMockCollection('Customer', customerSeed),
  reviews: createMockCollection('Review', reviewSeed),
  promotions: createMockCollection('Promotion', promotionSeed),
}
