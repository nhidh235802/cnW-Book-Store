/**
 * Class dùng chung giữa nhiều component UI.
 * Tách khỏi file .tsx để Fast Refresh hoạt động đúng
 * (file component chỉ nên export component).
 */
import { cn } from '@/admin/lib/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'subtle' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md'

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 disabled:bg-brand-600/60',
  secondary: 'border border-line bg-surface text-ink hover:bg-surface-muted',
  subtle: 'bg-surface-muted text-ink-soft hover:bg-neutral-bg',
  ghost: 'text-brand-600 hover:bg-brand-50',
  danger: 'border border-danger-bg bg-surface text-danger-fg hover:bg-danger-bg',
}

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-[13px]',
  md: 'h-10 px-5 text-sm',
}

export function buttonClasses(variant: ButtonVariant = 'primary', size: ButtonSize = 'md'): string {
  return cn(
    'inline-flex shrink-0 items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap',
    'transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600',
    'disabled:cursor-not-allowed disabled:opacity-70',
    BUTTON_VARIANTS[variant],
    BUTTON_SIZES[size],
  )
}

export type Tone = 'success' | 'warning' | 'danger' | 'neutral'

export const TONE_BADGE_CLASSES: Record<Tone, string> = {
  success: 'bg-success-bg text-success-fg',
  warning: 'bg-warning-bg text-warning-fg',
  danger: 'bg-danger-bg text-danger-fg',
  neutral: 'bg-neutral-bg text-neutral-fg',
}

/** Màu chữ theo tone (cho text thường như "4 (Low stock)"). */
export const TONE_TEXT_CLASSES: Record<Tone, string> = {
  success: 'text-success-fg',
  warning: 'text-warning-fg',
  danger: 'text-danger-fg',
  neutral: 'text-ink-soft',
}
