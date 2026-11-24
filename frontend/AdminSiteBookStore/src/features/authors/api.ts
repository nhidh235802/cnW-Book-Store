import { slugify, today } from '@/lib/format'
import { db } from '@/mocks/db'
import type { AuthorInput, AuthorRow } from './types'

export const authorsApi = {
  async list(): Promise<AuthorRow[]> {
    const [authors, books] = await Promise.all([db.authors.list(), db.books.list()])
    return authors.map((author) => ({
      ...author,
      bookCount: books.filter((book) => book.authorId === author.id).length,
    }))
  },

  async create(input: AuthorInput) {
    return db.authors.create({ ...input, id: `au-${slugify(input.name)}-${Date.now()}`, updatedAt: today() })
  },

  async update(id: string, input: AuthorInput) {
    return db.authors.update(id, { ...input, updatedAt: today() })
  },
}
