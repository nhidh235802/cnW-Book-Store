import type { ActiveStatus } from '@/lib/status'

export interface Author {
  id: string
  name: string
  biography: string
  status: ActiveStatus
  /** ISO date "YYYY-MM-DD" */
  updatedAt: string
}

/** Author kèm số sách – được tính từ danh sách sách. */
export interface AuthorRow extends Author {
  bookCount: number
}

export type AuthorInput = Pick<Author, 'name' | 'biography' | 'status'>
