import { today } from '@/lib/format'
import { nextId } from '@/lib/mock-collection'
import { db } from '@/mocks/db'
import type { Promotion, PromotionInput } from './types'

function assertUniqueCode(code: string, exceptId?: string) {
  const taken = db.promotions.snapshot().some((promo) => promo.code === code && promo.id !== exceptId)
  if (taken) throw new Error(`Promotion code "${code}" is already in use.`)
}

export const promotionsApi = {
  async list(): Promise<Promotion[]> {
    return db.promotions.list()
  },

  async create(input: PromotionInput) {
    assertUniqueCode(input.code)
    const ids = db.promotions.snapshot().map((promo) => promo.id)
    return db.promotions.create({ ...input, id: nextId('PR-', ids), usedCount: 0, updatedAt: today() })
  },

  async update(id: string, input: PromotionInput) {
    assertUniqueCode(input.code, id)
    return db.promotions.update(id, { ...input, updatedAt: today() })
  },
}
