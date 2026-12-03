import { slugify } from '@/admin/lib/format'
import type { Post, PostInput, PostStatus } from './types'

/** Giới hạn của `SaveBlogPostDto` ở backend. */
export const POST_LIMITS = { title: 200, slug: 220, excerpt: 1000, topic: 100, content: 50000, tags: 20, tag: 50 }

export type PostFormValues = {
  title: string
  slug: string
  excerpt: string
  topic: string
  tags: string
  content: string
  status: PostStatus
}

export type PostFormErrors = Partial<Record<keyof PostFormValues, string>>

export function toPostFormValues(post?: Post): PostFormValues {
  return {
    title: post?.title ?? '',
    slug: post?.slug ?? '',
    excerpt: post?.excerpt ?? '',
    topic: post?.topic ?? '',
    tags: post?.tags.join(', ') ?? '',
    content: post?.content ?? '',
    status: post?.status ?? 'draft',
  }
}

const splitTags = (value: string) =>
  value
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)

/** Để trống thì lấy từ tiêu đề. */
const slugOf = (values: PostFormValues) => values.slug.trim() || slugify(values.title).slice(0, POST_LIMITS.slug)

export function validatePostForm(values: PostFormValues): PostFormErrors {
  const errors: PostFormErrors = {}
  const slug = slugOf(values)
  const tags = splitTags(values.tags)

  if (!values.title.trim()) errors.title = 'Enter a title.'
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    errors.slug = 'Use lowercase letters, numbers and single hyphens.'
  } else if (slug === 'popular' || slug === 'featured') {
    errors.slug = 'This address is already used by the shop. Choose another.'
  }
  if (!values.content.trim()) errors.content = 'Write the article.'
  if (tags.length > POST_LIMITS.tags) errors.tags = `Use up to ${POST_LIMITS.tags} tags.`
  else if (tags.some((tag) => tag.length > POST_LIMITS.tag)) {
    errors.tags = `Each tag can have up to ${POST_LIMITS.tag} characters.`
  }
  return errors
}

export function toPostInput(values: PostFormValues, coverImageUrl: string | null, isFeatured: boolean): PostInput {
  return {
    title: values.title.trim(),
    slug: slugOf(values),
    excerpt: values.excerpt.trim() || null,
    topic: values.topic.trim() || null,
    tags: splitTags(values.tags),
    content: values.content,
    status: values.status,
    coverImageUrl,
    isFeatured,
  }
}
