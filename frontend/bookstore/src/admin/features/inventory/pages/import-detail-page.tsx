import { Link, useLoaderData } from 'react-router'
import { paths } from '@/admin/app/paths'
import { Card, CardBody, CardHeader } from '@/admin/components/ui/card'
import { DataTable, type Column } from '@/admin/components/ui/data-table'
import { DetailItem } from '@/admin/components/ui/detail-item'
import { PageHeader } from '@/admin/components/ui/page-header'
import { formatCurrency, formatDateTime, formatNumber } from '@/admin/lib/format'
import type { importDetailLoader } from '../loaders'
import type { StockImportLine } from '../types'

const LINE_COLUMNS: Column<StockImportLine>[] = [
  {
    key: 'book',
    header: 'Book',
    className: 'max-md:min-w-52',
    render: (line) => (
      <Link to={paths.inventoryHistory(line.bookId)} className="font-medium text-brand-600 hover:underline">
        {line.title}
      </Link>
    ),
  },
  { key: 'qty', header: 'Quantity', render: (line) => formatNumber(line.quantity) },
  { key: 'cost', header: 'Unit cost', render: (line) => formatCurrency(line.unitCost) },
  { key: 'total', header: 'Line total', render: (line) => formatCurrency(line.quantity * line.unitCost) },
]

export function ImportDetailPage() {
  const { stockImport } = useLoaderData<typeof importDetailLoader>()
  const copies = stockImport.items.reduce((sum, line) => sum + line.quantity, 0)

  return (
    <>
      <PageHeader
        title={stockImport.supplierName ?? 'Stock import'}
        description={`Recorded ${formatDateTime(stockImport.createdAt)}`}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <CardHeader title="Books received" aside={`${formatNumber(copies)} copies`} />
          <DataTable columns={LINE_COLUMNS} rows={stockImport.items} getRowKey={(line) => line.bookId} />
        </Card>

        <Card className="self-start">
          <CardHeader title="Details" />
          <CardBody>
            <dl className="space-y-4">
              <DetailItem label="Total cost">
                <span className="text-xl font-semibold">{formatCurrency(stockImport.totalCost)}</span>
              </DetailItem>
              <DetailItem label="Supplier">{stockImport.supplierName ?? '—'}</DetailItem>
              <DetailItem label="Recorded by">{stockImport.createdByName ?? '—'}</DetailItem>
              <DetailItem label="Note">
                <span className="whitespace-pre-line">{stockImport.note ?? '—'}</span>
              </DetailItem>
            </dl>
          </CardBody>
        </Card>
      </div>
    </>
  )
}
