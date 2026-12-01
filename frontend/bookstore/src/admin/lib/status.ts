import type { Tone } from '@/admin/components/ui/styles'

/**
 * Bảng cấu hình trạng thái: mỗi giá trị ứng với nhãn hiển thị + màu badge.
 * Mỗi feature khai báo StatusConfig của mình trong `constants.ts`,
 * nhờ vậy nhãn/màu chỉ định nghĩa ở MỘT chỗ.
 */
export type StatusConfig<S extends string> = Record<S, { label: string; tone: Tone }>

/** Biến StatusConfig thành danh sách option cho <Select>. */
export function statusOptions<S extends string>(config: StatusConfig<S>) {
  return (Object.keys(config) as S[]).map((value) => ({ value, label: config[value].label }))
}
