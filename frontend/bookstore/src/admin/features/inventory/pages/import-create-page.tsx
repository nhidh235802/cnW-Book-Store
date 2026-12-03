import { useState } from 'react'
import { useLoaderData, useNavigate } from 'react-router'
import { paths } from '@/admin/app/paths'
import { Button, ButtonLink } from '@/admin/components/ui/button'
import { Card, CardBody, CardHeader } from '@/admin/components/ui/card'
import { ConfirmDialog } from '@/admin/components/ui/confirm-dialog'
import { CellTitle, DataTable, type Column } from '@/admin/components/ui/data-table'
import { Field, Form, FormError, FormGrid, Input, Textarea } from '@/admin/components/ui/form'
import { PageHeader } from '@/admin/components/ui/page-header'
import { useAction } from '@/admin/hooks/use-action'
import { useFormState } from '@/admin/hooks/use-form-state'
import { formatCurrency, formatNumber } from '@/admin/lib/format'
import { inventoryApi } from '../api'
import { BookPicker } from '../components/book-picker'
import { STOCK_LIMITS } from '../constants'
import { isValidLine, lineErrors, lineTotal, newLine, toImportItem, type ImportDraftLine } from '../import-form-model'
import type { importCreateLoader } from '../loaders'
import type { StockBook, StockImportInput } from '../types'

export function ImportCreatePage() {
  const { preset } = useLoaderData<typeof importCreateLoader>()
  // Đổi `?bookId=` là một phiếu mới.
  return <ImportForm key={preset?.id ?? ''} preset={preset} />
}

async function createImport(input: StockImportInput, onCreated: (id: string) => void) {
  onCreated((await inventoryApi.createImport(input)).id)
}

function ImportForm({ preset }: { preset: StockBook | null }) {
  const navigate = useNavigate()
  const create = useAction(createImport)
  const header = useFormState({ supplierName: '', note: '' })
  const [lines, setLines] = useState<ImportDraftLine[]>(preset ? [newLine(preset)] : [])
  const [checked, setChecked] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const total = lines.reduce((sum, line) => sum + lineTotal(line), 0)
  const copies = lines.reduce((sum, line) => sum + (isValidLine(line) ? Number(line.quantity) : 0), 0)
  const full = lines.length >= STOCK_LIMITS.importLines

  function change(bookId: string, field: 'quantity' | 'unitCost', value: string) {
    setLines((current) => current.map((line) => (line.book.id === bookId ? { ...line, [field]: value } : line)))
  }

  function handleSubmit() {
    setChecked(true)
    if (lines.length === 0 || !lines.every(isValidLine)) return
    create.resetError()
    setConfirming(true)
  }

  async function confirm() {
    let id = ''
    const input = { ...header.values, items: lines.map(toImportItem) }
    if (await create.run(input, (created) => (id = created))) navigate(paths.inventoryImport(id), { replace: true })
  }

  function numberCell(line: ImportDraftLine, field: 'quantity' | 'unitCost', label: string) {
    const error = checked ? lineErrors(line)[field] : undefined
    return (
      <>
        <Input
          type="number"
          min={field === 'quantity' ? 1 : 0}
          max={STOCK_LIMITS[field]}
          step={1}
          aria-label={`${label} of ${line.book.title}`}
          aria-invalid={error ? true : undefined}
          value={line[field]}
          onChange={(event) => change(line.book.id, field, event.target.value)}
        />
        {error && <p className="mt-1 text-xs text-danger-fg">{error}</p>}
      </>
    )
  }

  const columns: Column<ImportDraftLine>[] = [
    {
      key: 'book',
      header: 'Book',
      render: ({ book }) => <CellTitle title={book.title} subtitle={`${book.authorName} · ${book.stock} in stock`} />,
    },
    { key: 'qty', header: 'Quantity', className: 'w-32', render: (line) => numberCell(line, 'quantity', 'Quantity') },
    {
      key: 'cost',
      header: 'Unit cost (₫)',
      className: 'w-44',
      render: (line) => numberCell(line, 'unitCost', 'Unit cost'),
    },
    { key: 'total', header: 'Line total', className: 'w-36', render: (line) => formatCurrency(lineTotal(line)) },
    {
      key: 'actions',
      header: 'Actions',
      className: 'w-28',
      render: (line) => (
        <Button
          variant="danger"
          size="sm"
          onClick={() => setLines((current) => current.filter((other) => other.book.id !== line.book.id))}
        >
          Remove
        </Button>
      ),
    },
  ]

  return (
    <>
      <PageHeader title="New import" description="Books received from a supplier are added to stock." />
      <Form onSubmit={handleSubmit} className="space-y-5">
        <Card>
          <CardHeader title="Supplier" />
          <CardBody>
            <FormGrid>
              <Field label="Supplier name">
                <Input maxLength={STOCK_LIMITS.supplierName} {...header.field('supplierName')} />
              </Field>
              <Field label="Note">
                <Textarea rows={2} maxLength={STOCK_LIMITS.note} {...header.field('note')} />
              </Field>
            </FormGrid>
          </CardBody>
        </Card>

        {/* `overflow-visible`: danh sách gợi ý sách không bị cắt mất. */}
        <Card className="overflow-visible">
          <CardHeader title="Books" aside={`${lines.length} of ${STOCK_LIMITS.importLines} lines`} />
          <CardBody className="pb-4">
            <BookPicker
              taken={new Set(lines.map((line) => line.book.id))}
              onPick={(book) => setLines((current) => [...current, newLine(book)])}
              disabled={full}
            />
          </CardBody>
          <DataTable
            columns={columns}
            rows={lines}
            getRowKey={(line) => line.book.id}
            emptyMessage="No books added yet."
          />
          <div className="flex justify-end gap-6 border-t border-line px-6 py-4 text-sm">
            <span className="text-ink-muted">{formatNumber(copies)} copies</span>
            <span className="font-semibold">Total cost {formatCurrency(total)}</span>
          </div>
        </Card>

        <FormError
          message={checked && lines.length === 0 ? 'Add at least one book.' : confirming ? null : create.error}
        />
        <div className="flex justify-end gap-3">
          <ButtonLink variant="secondary" className="min-w-28" to={paths.inventoryImports}>
            Cancel
          </ButtonLink>
          <Button type="submit" className="min-w-36" disabled={create.pending}>
            Record import
          </Button>
        </div>
      </Form>

      <ConfirmDialog
        open={confirming}
        title="Record import"
        message={`${formatNumber(copies)} copies are added to stock at a total cost of ${formatCurrency(total)}. An import cannot be edited or deleted.`}
        confirmLabel="Record"
        pendingLabel="Recording…"
        pending={create.pending}
        error={create.error}
        onConfirm={confirm}
        onClose={() => setConfirming(false)}
      />
    </>
  )
}
