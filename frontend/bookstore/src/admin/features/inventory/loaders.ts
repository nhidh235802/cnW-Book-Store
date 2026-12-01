import { booksApi } from '@/admin/features/books/api'

/** Inventory dùng chung dữ liệu sách – tồn kho là thuộc tính của Book. */
export async function inventoryLoader() {
  return { books: await booksApi.list() }
}
