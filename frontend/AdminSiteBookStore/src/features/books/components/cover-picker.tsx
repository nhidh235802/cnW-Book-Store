import { useRef } from 'react'
import { Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { BookCover } from './book-cover'

const ACCEPTED_TYPES = 'image/jpeg,image/png,image/webp'

interface CoverPickerProps {
  value: string | null
  title: string
  onChange: (url: string | null) => void
}

/**
 * Chọn ảnh bìa. Hiện tại chỉ tạo URL xem trước trên trình duyệt;
 * khi có backend, upload file tại đây và lưu URL trả về.
 */
export function CoverPicker({ value, title, onChange }: CoverPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  function handleFile(file: File | undefined) {
    if (file) onChange(URL.createObjectURL(file))
  }

  return (
    <div className="flex flex-col items-center gap-3">
      {value && <BookCover src={value} title={title || 'Book'} size="lg" />}

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_TYPES}
        className="hidden"
        onChange={(event) => handleFile(event.target.files?.[0])}
      />
      <Button variant="secondary" className="w-full" onClick={() => inputRef.current?.click()}>
        <Upload className="size-4" />
        {value ? 'Replace cover' : 'Upload cover'}
      </Button>
      {value ? (
        <button type="button" className="text-xs text-danger-fg hover:underline" onClick={() => onChange(null)}>
          Remove cover
        </button>
      ) : (
        <p className="text-xs text-ink-muted">JPG, PNG or WebP</p>
      )}
    </div>
  )
}
