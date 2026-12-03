import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { Button } from '@/admin/components/ui/button'
import { Card } from '@/admin/components/ui/card'
import { Field, Form, Input, Select } from '@/admin/components/ui/form'
import { today } from '@/admin/lib/format'
import {
  DEFAULT_DAYS,
  MIN_DATE,
  PRESET_DAYS,
  allowedGroups,
  lastDays,
  presetLabel,
  rangeError,
  type DateRange,
  type ReportRange,
} from '../range'

const GROUP_LABELS = { day: 'Day', week: 'Week', month: 'Month' } as const

/** Khoảng ngày và cách gộp của báo cáo, ghi lên URL để loader tải lại. */
export function RangeToolbar({ range }: { range: ReportRange }) {
  const [, setSearchParams] = useSearchParams()

  const preset = PRESET_DAYS.find((days) => {
    const dates = lastDays(days)
    return dates.from === range.from && dates.to === range.to
  })

  function update(patch: Record<string, string | null>) {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        for (const [key, value] of Object.entries(patch)) {
          if (value === null) next.delete(key)
          else next.set(key, value)
        }
        return next
      },
      { replace: true },
    )
  }

  /** 30 ngày gần nhất là mặc định: không ghi lên URL để link đã lưu luôn là "30 ngày tính từ hôm mở". */
  function choosePreset(value: string) {
    if (value === 'custom') return
    const days = Number(value)
    update(days === DEFAULT_DAYS ? { from: null, to: null, group: null } : { ...lastDays(days), group: null })
  }

  return (
    <Card className="mb-6 flex flex-wrap items-start gap-x-5 gap-y-3 px-6 py-4">
      <Field label="Period" className="w-44">
        <Select
          value={preset === undefined ? 'custom' : String(preset)}
          onChange={(event) => choosePreset(event.target.value)}
          options={[
            ...PRESET_DAYS.map((days) => ({ value: String(days), label: presetLabel(days) })),
            { value: 'custom', label: 'Custom dates' },
          ]}
        />
      </Field>
      {/* key: URL đổi (preset, nút Back) thì hai ô ngày lấy lại giá trị mới. */}
      <CustomDates key={`${range.from}:${range.to}`} range={range} onApply={(dates) => update({ ...dates })} />
      <Field label="Group by" className="w-32">
        <Select
          value={range.groupBy}
          onChange={(event) => update({ group: event.target.value })}
          options={allowedGroups(range).map((group) => ({ value: group, label: GROUP_LABELS[group] }))}
        />
      </Field>
    </Card>
  )
}

/** Hai ô ngày chỉ có hiệu lực khi bấm Apply (gõ năm dở dang không làm trang tải lại). */
function CustomDates({ range, onApply }: { range: DateRange; onApply: (dates: { from: string; to: string }) => void }) {
  const [from, setFrom] = useState(range.from)
  const [to, setTo] = useState(range.to)
  const [error, setError] = useState<string | null>(null)

  function apply() {
    const problem = rangeError(from, to)
    setError(problem)
    if (!problem) onApply({ from, to })
  }

  return (
    <Form onSubmit={apply} className="flex flex-wrap items-start gap-3">
      <Field label="From">
        <Input type="date" value={from} min={MIN_DATE} max={today()} onChange={(event) => setFrom(event.target.value)} />
      </Field>
      <Field label="To" error={error ?? undefined}>
        <Input type="date" value={to} min={MIN_DATE} max={today()} onChange={(event) => setTo(event.target.value)} />
      </Field>
      {/* mt: thẳng hàng với ô nhập, không phải với nhãn. */}
      <Button type="submit" variant="secondary" className="mt-[26px]">
        Apply
      </Button>
    </Form>
  )
}
