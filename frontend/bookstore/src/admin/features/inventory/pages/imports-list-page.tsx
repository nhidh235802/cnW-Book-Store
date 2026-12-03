import { Link, useLoaderData } from 'react-router'
import { paths } from '@/admin/app/paths'
import { ServerListPanel } from '@/admin/components/list/server-list-panel'
import { ButtonLink } from '@/admin/components/ui/button'
import { CellTitle, type Column } from '@/admin/components/ui/data-table'
import { PageHeader } from '@/admin/components/ui/page-header'
import { formatCurrency, formatDateTime, formatNumber } from '@/admin/lib/format'
import { IMPORT_LIST, IMPORT_SORTS } from '../list'
import type { importsLoader } from '../loaders'
import type { StockImportRow } from '../types'

const COLUMNS: Column<StockImportRow>[] = [
  {
    key: 'date',
    header: 'Date',
    render: (row) => (
      <Link to={paths.inventoryImport(row.id)} className="font-medium text-brand-600 hover:underline">
        {formatDateTime(row.createdAt)}
      </Link>
    ),
  },
  {
    key: 'supplier',
    header: 'Supplier',
    className: 'max-w-72',
    render: (row) => <CellTitle title={row.supplierName ?? '—'} subtitle={row.note} />,
  },
  { key: 'titles', header: 'Titles', render: (row) => formatNumber(row.itemCount) },
  { key: 'cost', header: 'Total cost', render: (row) => formatCurrency(row.totalCost) },
  { key: 'by', header: 'Recorded by', render: (row) => row.createdByName ?? '—' },
  {
    key: 'actions',
    header: 'Actions',
    render: (row) => (
      <ButtonLink variant="subtle" size="sm" to={paths.inventoryImport(row.id)}>
        View
      </ButtonLink>
    ),
  },
]

export function ImportsListPage() {
  const { rows, meta, state } = useLoaderData<typeof importsLoader>()

  return (
    <>
      <PageHeader title="Stock imports" actions={<ButtonLink to={paths.inventoryImportNew}>+ New import</ButtonLink>} />
      <ServerListPanel
        state={state}
        spec={IMPORT_LIST}
        rows={rows}
        total={meta.total}
        columns={COLUMNS}
        getRowKey={(row) => row.id}
        noun="imports"
        searchPlaceholder="Search by supplier or note"
        sorts={IMPORT_SORTS}
        emptyMessage="No stock imports found."
      />
    </>
  )
}
