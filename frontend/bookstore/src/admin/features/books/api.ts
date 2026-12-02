import { pagingQuery, type ListState } from '@/admin/components/list/server-list'
import type { SelectOption } from '@/admin/components/ui/form'
import { http } from '@/admin/lib/http'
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

/** Giá trị bộ lọc "stock" trên URL → tham số `inStock` của backend. */
const STOCK_FILTER: Record<string, boolean | undefined> = { in: true, out: false }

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

export type BulkBookAction = 'activate' | 'hide' | 'discontinue' | 'delete'

export interface BulkResult {
  succeeded: number
  failed: { id: string; reason: string }[]
}

export const booksApi = {
  /** Một trang sách: backend tìm kiếm (tên, slug, tác giả), lọc, sắp xếp và phân trang. */
  async page(state: ListState, lowStockThreshold: number) {
    const { data, meta } = await http.getPage<BookRowDto>('/admin/books', {
      ...pagingQuery(state),
      sort: state.sort,
      status: state.filters.status,
      categoryId: state.filters.categoryId,
      authorId: state.filters.authorId,
      inStock: STOCK_FILTER[state.filters.stock],
    })
    return { data: data.map((book) => toRow(book, lowStockThreshold)), meta }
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

  /** Xóa mềm; 404 nếu sách đã bị xóa. */
  remove: (id: string) => http.delete(`/admin/books/${id}`),

  /** 200 kể cả khi một số id lỗi — xem `failed`. */
  bulk: (action: BulkBookAction, ids: string[]) =>
    http.post<BulkResult>('/admin/books/bulk-action', { action, ids }),

  create: (input: BookInput) => http.post('/admin/books', { ...toBody(input), initialStock: input.stock }),

  /** Tồn kho không đổi ở đây – chỉnh ở trang Inventory. */
  update: (id: string, input: BookInput) => http.put(`/admin/books/${id}`, toBody(input)),

  /** Upload ảnh bìa, trả về URL để gửi kèm khi lưu sách. */
  async uploadCover(file: File): Promise<string> {
    const form = new FormData()
    form.append('file', file)
    return (await http.post<{ url: string }>('/admin/uploads/images', form)).url
  },
}
