import { useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import { Button } from '@/admin/components/ui/button'
import { FormError } from '@/admin/components/ui/form'
import { booksApi } from '../api'
import { BookCover } from './book-cover'

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_BYTES = 5 * 1024 * 1024

interface CoverPickerProps {
  value: string | null
  title: string
  onChange: (url: string | null) => void
  uploading: boolean
  onUploadingChange: (uploading: boolean) => void
}

/** Chọn ảnh bìa: upload ngay, URL trả về chỉ được gắn vào sách khi bấm lưu form. */
export function CoverPicker({ value, title, onChange, uploading, onUploadingChange }: CoverPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleFile(file: File) {
    if (!ACCEPTED_TYPES.includes(file.type) || file.size > MAX_BYTES) {
      setError('Choose a JPG, PNG or WebP image up to 5 MB.')
      return
    }
    setError(null)
    onUploadingChange(true)
    try {
      onChange(await booksApi.uploadCover(file))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Your session has expired. Sign in again.')
    } finally {
      onUploadingChange(false)
    }
  }

  return (
    <div className="flex flex-col items-center gap-3">
      {value && <BookCover src={value} title={title || 'Book'} size="lg" />}

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_TYPES.join(',')}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          // Xóa giá trị để chọn lại đúng file đó vẫn kích hoạt onChange.
          event.target.value = ''
          if (file) void handleFile(file)
        }}
      />
      <Button variant="secondary" className="w-full" disabled={uploading} onClick={() => inputRef.current?.click()}>
        <Upload className="size-4" />
        {uploading ? 'Uploading…' : value ? 'Replace cover' : 'Upload cover'}
      </Button>
      <FormError message={error} />
      {value ? (
        <button type="button" className="text-xs text-danger-fg hover:underline" onClick={() => onChange(null)}>
          Remove cover
        </button>
      ) : (
        <p className="text-xs text-ink-muted">JPG, PNG or WebP, up to 5 MB</p>
      )}
    </div>
  )
}
