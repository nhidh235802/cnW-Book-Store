export type PostStatus = 'draft' | 'published' | 'archived'

/** Số bài theo trạng thái, thêm tổng ở `all` (cho các tab). */
export type PostCounts = Record<PostStatus | 'all', number>

export interface PostInput {
  title: string
  slug: string
  excerpt: string | null
  /** HTML; backend bỏ script, style và thẻ không được phép khi lưu. */
  content: string
  coverImageUrl: string | null
  topic: string | null
  tags: string[]
  status: PostStatus
  isFeatured: boolean
}

export interface Post extends PostInput {
  id: string
  viewCount: number
  publishedAt: string | null
  createdAt: string
}
