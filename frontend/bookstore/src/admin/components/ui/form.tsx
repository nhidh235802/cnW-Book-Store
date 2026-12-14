import type {
  FormEvent,
  FormHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/admin/lib/cn'

const CONTROL_CLASSES = cn(
  'w-full rounded-md border border-line bg-surface px-3 text-sm text-ink',
  'placeholder:text-ink-muted/80',
  'focus:border-brand-600 focus:ring-2 focus:ring-brand-100 focus:outline-none',
  'disabled:bg-surface-muted disabled:text-ink-muted',
  'aria-invalid:border-danger-fg aria-invalid:ring-danger-bg',
)

interface FormProps extends Omit<FormHTMLAttributes<HTMLFormElement>, 'onSubmit'> {
  /** Được gọi sau khi đã chặn hành vi submit mặc định của trình duyệt. */
  onSubmit: () => void
}

/** <form> đã tự gọi preventDefault và tắt kiểm tra HTML5 (ta tự validate). */
export function Form({ onSubmit, children, ...props }: FormProps) {
  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    onSubmit()
  }
  return (
    <form noValidate onSubmit={handleSubmit} {...props}>
      {children}
    </form>
  )
}

interface FieldProps {
  label: string
  required?: boolean
  hint?: ReactNode
  error?: string
  className?: string
  /** Bọc nhiều điều khiển (vd. MultiSelect) bằng <div role="group"> thay vì <label>, để click không bị chuyển hướng. */
  group?: boolean
  children: ReactNode
}

/**
 * Nhãn + ô nhập + gợi ý/lỗi. Dùng thẻ <label> bọc ngoài nên
 * click vào nhãn sẽ focus ô nhập mà không cần id.
 */
export function Field({ label, required, hint, error, className, group, children }: FieldProps) {
  const Wrapper = group ? 'div' : 'label'
  return (
    <Wrapper className={cn('block', className)} {...(group ? { role: 'group', 'aria-label': label } : {})}>
      <span className="mb-1.5 block text-[13px] font-medium text-ink-soft">
        {label}
        {required && ' *'}
      </span>
      {children}
      {error ? (
        <span className="mt-1 block text-xs text-danger-fg">{error}</span>
      ) : (
        hint && <span className="mt-1 block text-xs text-ink-muted">{hint}</span>
      )}
    </Wrapper>
  )
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Ký tự đứng trước giá trị, vd. "$" cho ô giá. */
  prefix?: string
}

export function Input({ prefix, className, ...props }: InputProps) {
  if (!prefix) return <input className={cn(CONTROL_CLASSES, 'h-10', className)} {...props} />

  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-ink-soft">
        {prefix}
      </span>
      <input className={cn(CONTROL_CLASSES, 'h-10 pl-7', className)} {...props} />
    </div>
  )
}

export interface SelectOption<V extends string = string> {
  value: V
  label: string
}

interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> {
  options: readonly SelectOption[]
  /** Option rỗng ở đầu, vd. "Select category". */
  placeholder?: string
}

export function Select({ options, placeholder, className, ...props }: SelectProps) {
  return (
    <div className="relative">
      <select className={cn(CONTROL_CLASSES, 'h-10 appearance-none rounded-lg pr-9', className)} {...props}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink-muted"
      />
    </div>
  )
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={4} className={cn(CONTROL_CLASSES, 'resize-y py-2.5', className)} {...props} />
}

/** Lưới 2 cột cho form (1 cột trên màn hình hẹp). */
export function FormGrid({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('grid gap-x-5 gap-y-4 sm:grid-cols-2', className)}>{children}</div>
}

/** Thông báo lỗi chung của form (vd. lỗi khi gọi API). */
export function FormError({ message }: { message: string | null | undefined }) {
  if (!message) return null
  return (
    <p role="alert" className="rounded-md bg-danger-bg px-3 py-2 text-[13px] text-danger-fg">
      {message}
    </p>
  )
}
