import { http } from '@/admin/lib/http'
import type { AuthorInput, AuthorRow } from './types'

interface AuthorDto {
  id: string
  name: string
  bio: string | null
  avatarUrl: string | null
  bookCount: number
  updatedAt: string
}

function toRow({ bio, ...dto }: AuthorDto): AuthorRow {
  return { ...dto, biography: bio ?? '' }
}

/** PUT ghi đè cả bản ghi nên luôn gửi đủ, kể cả avatarUrl mà form không sửa. */
function toBody(input: AuthorInput) {
  return { name: input.name, bio: input.biography || null, avatarUrl: input.avatarUrl }
}

export const authorsApi = {
  async list(): Promise<AuthorRow[]> {
    return (await http.all<AuthorDto>('/admin/authors')).map(toRow)
  },

  create: (input: AuthorInput) => http.post('/admin/authors', toBody(input)),

  update: (id: string, input: AuthorInput) => http.put(`/admin/authors/${id}`, toBody(input)),
}
