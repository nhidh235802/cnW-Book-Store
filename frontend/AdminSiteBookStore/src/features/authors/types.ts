export interface Author {
  id: string
  name: string
  biography: string
  avatarUrl: string | null
  updatedAt: string
}

export interface AuthorRow extends Author {
  bookCount: number
}

export type AuthorInput = Pick<Author, 'name' | 'biography' | 'avatarUrl'>
