import { useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import { IMAGE_TYPES, isUploadableImage, UPLOAD_KINDS, uploadImage, type UploadKind } from '@/admin/lib/upload'
import { Button } from './button'
import { FormError } from './form'

interface ImageUploadButtonProps {
  label: string
  /** Ảnh danh mục (mặc định) hay ảnh đại diện. */
  kind?: UploadKind
  /** Số ảnh còn chọn thêm được; > 1 thì cho chọn nhiều file một lần. */
  max?: number
  disabled?: boolean
  uploading: boolean
  onUploadingChange: (uploading: boolean) => void
  /** Gọi một lần cho mỗi ảnh đã upload xong. */
  onUploaded: (url: string) => void
}

/** Chọn ảnh rồi upload ngay; URL chỉ được gắn vào bản ghi khi người dùng bấm lưu. */
export function ImageUploadButton({
  label,
  kind = 'catalog',
  max = 1,
  disabled,
  uploading,
  onUploadingChange,
  onUploaded,
}: ImageUploadButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleFiles(files: File[]) {
    if (files.length > max) return setError(`Choose up to ${max} more image${max === 1 ? '' : 's'}.`)
    if (!files.every((file) => isUploadableImage(file, kind))) {
      return setError(`Each image must be ${UPLOAD_KINDS[kind].rules}.`)
    }
    setError(null)
    onUploadingChange(true)
    try {
      for (const file of files) onUploaded(await uploadImage(file, kind))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Your session has expired. Sign in again.')
    } finally {
      onUploadingChange(false)
    }
  }

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept={IMAGE_TYPES.join(',')}
        multiple={max > 1}
        aria-label={label}
        className="hidden"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? [])
          // Xóa giá trị để chọn lại đúng file đó vẫn kích hoạt onChange.
          event.target.value = ''
          if (files.length) void handleFiles(files)
        }}
      />
      <Button
        variant="secondary"
        disabled={disabled || uploading || max < 1}
        onClick={() => inputRef.current?.click()}
      >
        <Upload className="size-4" />
        {uploading ? 'Uploading…' : label}
      </Button>
      <FormError message={error} />
    </div>
  )
}
