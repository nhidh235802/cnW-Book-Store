import type { SelectOption } from '@/admin/components/ui/form'
import { http } from '@/admin/lib/http'
import { settingsApi } from '@/admin/features/settings/api'
import type { Book, BookInput, BookRow, PublicationStatus } from './types'

interface Brief {
  id: string
  name: string
}

interface BookRowDto {
  id: string
  title: string
  slug: string
  price: number
  salePrice: number | null
  coverUrl: string | null
  status: PublicationStatus
  stock: number
  publisher: Brief | null
  authors: Brief[]
  categories: Brief[]
  updatedAt: string
}

interface BookDetailDto extends BookRowDto {
  description: string | null
  pageCount: number | null
  publishYear: number | null
  language: string
}

interface LookupsDto {
  categories: Brief[]
  authors: Brief[]
  publishers: Brief[]
}

const names = (items: Brief[]) => items.map((item) => item.name).join(', ') || '—'
const ids = (items: Brief[]) => items.map((item) => item.id)

function toRow(dto: BookRowDto, lowStockThreshold: number): BookRow {
  return {
    id: dto.id,
    slug: dto.slug,
    title: dto.title,
    authorName: names(dto.authors),
    categoryName: names(dto.categories),
    price: dto.price,
    salePrice: dto.salePrice,
    stock: dto.stock,
    lowStockThreshold,
    status: dto.status,
    coverUrl: dto.coverUrl,
    updatedAt: dto.updatedAt,
  }
}

/** PUT ghi đè cả bản ghi nên luôn gửi đủ mọi trường (trừ ảnh gallery: không gửi = giữ nguyên). */
function toBody({ details, ...input }: BookInput) {
  return {
    title: input.title,
    price: input.price,
    status: input.status,
    coverUrl: input.coverUrl,
    authorIds: input.authorIds,
    categoryIds: input.categoryIds,
    publisherId: details.publisherId,
    publishYear: details.publishYear,
    pageCount: details.pageCount,
    language: details.language,
    salePrice: details.salePrice,
    description: details.description || null,
  }
}

export interface BookFormOptions {
  categories: SelectOption[]
  authors: SelectOption[]
  publishers: SelectOption[]
}

export const booksApi = {
  async list(): Promise<BookRow[]> {
    const [books, store] = await Promise.all([http.all<BookRowDto>('/admin/books'), settingsApi.getStore()])
    return books.map((book) => toRow(book, store.lowStockThreshold))
  },

  async get(id: string): Promise<Book> {
    const dto = await http.get<BookDetailDto>(`/admin/books/${id}`)
    return {
      id: dto.id,
      title: dto.title,
      authorIds: ids(dto.authors),
      categoryIds: ids(dto.categories),
      price: dto.price,
      stock: dto.stock,
      status: dto.status,
      coverUrl: dto.coverUrl,
      details: {
        publisherId: dto.publisher?.id ?? null,
        publishYear: dto.publishYear,
        pageCount: dto.pageCount,
        language: dto.language,
        salePrice: dto.salePrice,
        description: dto.description ?? '',
      },
    }
  },

  /** Danh sách cho các dropdown trong form sách. */
  async getFormOptions(): Promise<BookFormOptions> {
    const lookups = await http.get<LookupsDto>('/admin/lookups')
    const toOptions = (items: Brief[]) => items.map((item) => ({ value: item.id, label: item.name }))
    return {
      categories: toOptions(lookups.categories),
      authors: toOptions(lookups.authors),
      publishers: toOptions(lookups.publishers),
    }
  },

  create: (input: BookInput) => http.post('/admin/books', { ...toBody(input), initialStock: input.stock }),

  /** Tồn kho không đổi ở đây – dùng adjustStock. */
  update: (id: string, input: BookInput) => http.put(`/admin/books/${id}`, toBody(input)),

  /** Đặt lại số lượng tồn kho; `reason` được ghi vào lịch sử kho. */
  adjustStock: (id: string, quantity: number, reason: string) =>
    http.post(`/admin/inventory/${id}/adjustments`, { type: 'set', quantity, note: reason }),

  /** Upload ảnh bìa, trả về URL để gửi kèm khi lưu sách. */
  async uploadCover(file: File): Promise<string> {
    const form = new FormData()
    form.append('file', file)
    return (await http.post<{ url: string }>('/admin/uploads/images', form)).url
  },
}
