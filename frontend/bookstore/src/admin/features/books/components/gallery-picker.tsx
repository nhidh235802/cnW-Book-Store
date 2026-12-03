import { ArrowLeft, ArrowRight, Trash2 } from 'lucide-react'
import { ImageUploadButton } from '@/admin/components/ui/image-upload-button'
import { IMAGE_RULES } from '@/admin/lib/upload'
import { BOOK_LIMITS } from '../book-form-model'

interface GalleryPickerProps {
  value: string[]
  /** Nhận hàm cập nhật: ảnh upload xong lần lượt không được ghi đè thay đổi vừa làm. */
  onChange: (update: (current: string[]) => string[]) => void
  uploading: boolean
  onUploadingChange: (uploading: boolean) => void
}

const ICON_BUTTON = 'rounded p-1 text-ink-muted hover:bg-surface-muted hover:text-ink disabled:opacity-30'

/** Ảnh phụ của sách: thêm, bỏ và đổi thứ tự. Thứ tự ở đây là thứ tự trong shop. */
export function GalleryPicker({ value, onChange, uploading, onUploadingChange }: GalleryPickerProps) {
  function move(from: number, to: number) {
    onChange((current) => {
      const next = [...current]
      next.splice(to, 0, ...next.splice(from, 1))
      return next
    })
  }

  return (
    <div className="space-y-4">
      {value.length > 0 && (
        <ul aria-label="Gallery images" className="flex flex-wrap gap-3">
          {value.map((url, index) => (
            <li key={`${url}-${index}`} className="flex flex-col items-center gap-1">
              {/* eslint-disable-next-line @next/next/no-img-element -- ảnh người dùng tải lên, xem trước trong admin */}
              <img
                src={url}
                alt={`Gallery image ${index + 1}`}
                className="h-32 w-24 rounded-md border border-line object-cover"
              />
              <div className="flex">
                <button
                  type="button"
                  className={ICON_BUTTON}
                  aria-label={`Move image ${index + 1} earlier`}
                  disabled={index === 0}
                  onClick={() => move(index, index - 1)}
                >
                  <ArrowLeft className="size-4" />
                </button>
                <button
                  type="button"
                  className={ICON_BUTTON}
                  aria-label={`Remove image ${index + 1}`}
                  onClick={() => onChange((current) => current.filter((_, i) => i !== index))}
                >
                  <Trash2 className="size-4" />
                </button>
                <button
                  type="button"
                  className={ICON_BUTTON}
                  aria-label={`Move image ${index + 1} later`}
                  disabled={index === value.length - 1}
                  onClick={() => move(index, index + 1)}
                >
                  <ArrowRight className="size-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <ImageUploadButton
        label="Add images"
        max={BOOK_LIMITS.images - value.length}
        uploading={uploading}
        onUploadingChange={onUploadingChange}
        onUploaded={(url) => onChange((current) => [...current, url])}
      />
      <p className="text-xs text-ink-muted">
        Up to {BOOK_LIMITS.images} images besides the cover. {IMAGE_RULES} each.
      </p>
    </div>
  )
}
