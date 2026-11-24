import { today } from '@/lib/format'
import { db } from '@/mocks/db'
import type { CategoryInput, CategoryRow } from './types'

function assertUniqueSlug(slug: string, exceptId?: string) {
  const taken = db.categories.snapshot().some((category) => category.slug === slug && category.id !== exceptId)
  if (taken) throw new Error(`A category with slug "${slug}" already exists.`)
}

export const categoriesApi = {
  async list(): Promise<CategoryRow[]> {
    const [categories, books] = await Promise.all([db.categories.list(), db.books.list()])
    return categories.map((category) => ({
      ...category,
      bookCount: books.filter((book) => book.categoryId === category.id).length,
    }))
  },

  async create(input: CategoryInput) {
    assertUniqueSlug(input.slug)
    return db.categories.create({ ...input, id: `cat-${input.slug}`, updatedAt: today() })
  },

  async update(id: string, input: CategoryInput) {
    assertUniqueSlug(input.slug, id)
    return db.categories.update(id, { ...input, updatedAt: today() })
  },
}
