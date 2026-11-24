import type { SelectOption } from '@/components/ui/form'
import { today } from '@/lib/format'
import { db } from '@/mocks/db'
import type { Book, BookInput, BookRow } from './types'

function toRow(book: Book): BookRow {
  const author = db.authors.snapshot().find((entry) => entry.id === book.authorId)
  const category = db.categories.snapshot().find((entry) => entry.id === book.categoryId)
  return { ...book, authorName: author?.name ?? '—', categoryName: category?.name ?? '—' }
}

export interface BookFormOptions {
  categories: SelectOption[]
  authors: SelectOption[]
}

export const booksApi = {
  async list(): Promise<BookRow[]> {
    const books = await db.books.list()
    return books.map(toRow)
  },

  async get(id: string): Promise<Book> {
    return db.books.get(id)
  },

  /** Danh sách category/author (đang active) cho dropdown trong form sách. */
  async getFormOptions(): Promise<BookFormOptions> {
    const [categories, authors] = await Promise.all([db.categories.list(), db.authors.list()])
    const toOptions = (items: { id: string; name: string; status: string }[]) =>
      items.filter((item) => item.status === 'active').map((item) => ({ value: item.id, label: item.name }))
    return { categories: toOptions(categories), authors: toOptions(authors) }
  },

  async create(input: BookInput) {
    if (db.books.snapshot().some((book) => book.id === input.id)) {
      throw new Error(`SKU "${input.id}" is already used by another book.`)
    }
    return db.books.create({ ...input, updatedAt: today() })
  },

  async update(id: string, input: BookInput) {
    return db.books.update(id, { ...input, id, updatedAt: today() })
  },

  /** Đặt lại số lượng tồn kho. `reason` sẽ được backend ghi vào lịch sử kho. */
  async adjustStock(id: string, quantity: number, reason: string) {
    void reason // mock chưa lưu lịch sử điều chỉnh
    return db.books.update(id, { stock: quantity, updatedAt: today() })
  },
}
