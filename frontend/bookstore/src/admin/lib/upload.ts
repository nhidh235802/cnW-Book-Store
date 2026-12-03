import { http } from './http'

/** Giới hạn của bucket `books` ở backend (ảnh bìa, gallery, ảnh tác giả). */
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
export const IMAGE_RULES = 'JPG, PNG or WebP, up to 5 MB'

/** Giới hạn của bucket `avatars`. */
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024
export const AVATAR_RULES = 'JPG, PNG or WebP, up to 2 MB'

/** Hai nơi nhận ảnh của trang quản trị: ảnh danh mục sách và ảnh đại diện của chính admin. */
export const UPLOAD_KINDS = {
  catalog: { path: '/admin/uploads/images', maxBytes: MAX_IMAGE_BYTES, rules: IMAGE_RULES },
  avatar: { path: '/uploads/avatar', maxBytes: MAX_AVATAR_BYTES, rules: AVATAR_RULES },
} as const

export type UploadKind = keyof typeof UPLOAD_KINDS

export const isUploadableImage = (file: File, kind: UploadKind = 'catalog') =>
  IMAGE_TYPES.includes(file.type) && file.size <= UPLOAD_KINDS[kind].maxBytes

/** Upload và trả URL công khai để gửi kèm khi lưu bản ghi. */
export async function uploadImage(file: File, kind: UploadKind): Promise<string> {
  const form = new FormData()
  form.append('file', file)
  return (await http.post<{ url: string }>(UPLOAD_KINDS[kind].path, form)).url
}

export const uploadAdminImage = (file: File) => uploadImage(file, 'catalog')
