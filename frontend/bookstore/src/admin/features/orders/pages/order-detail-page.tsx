import { useState } from 'react'
import { Link, useLoaderData } from 'react-router'
import { ArrowRight } from 'lucide-react'
import { paths } from '@/admin/app/paths'
import { Button } from '@/admin/components/ui/button'
import { Card, CardBody, CardHeader } from '@/admin/components/ui/card'
import { DataTable, type Column } from '@/admin/components/ui/data-table'
import { DetailItem } from '@/admin/components/ui/detail-item'
import { PageHeader } from '@/admin/components/ui/page-header'
import { formatCurrency, formatDateTime, formatLongDate } from '@/admin/lib/format'
import { FulfillmentDialog } from '../components/fulfillment-dialog'
import { FULFILLMENT_STATUS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS, nextStatuses } from '../constants'
import type { orderDetailLoader } from '../loaders'
import type { OrderItem } from '../types'

const ITEM_COLUMNS: Column<OrderItem>[] = [
  { key: 'book', header: 'Book', render: (item) => <span className="font-medium">{item.title}</span> },
  { key: 'unit', header: 'Unit price', render: (item) => formatCurrency(item.unitPrice) },
  { key: 'qty', header: 'Quantity', render: (item) => item.quantity },
  { key: 'line', header: 'Line total', render: (item) => formatCurrency(item.lineTotal) },
]

export function OrderDetailPage() {
  const { order } = useLoaderData<typeof orderDetailLoader>()
  const [fulfillmentOpen, setFulfillmentOpen] = useState(false)
  const canUpdate = nextStatuses(order.status).length > 0

  return (
    <>
      <PageHeader
        title={`Order ${order.code}`}
        description={[
          formatLongDate(order.placedAt),
          FULFILLMENT_STATUS[order.status].label.toLowerCase(),
          PAYMENT_STATUS[order.paymentStatus].label.toLowerCase(),
        ].join(' · ')}
        actions={canUpdate && <Button onClick={() => setFulfillmentOpen(true)}>Update status</Button>}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="Order items" aside={`${order.items.length} unique titles`} />
            <DataTable columns={ITEM_COLUMNS} rows={order.items} getRowKey={(item) => item.bookId} />
          </Card>

          <Card>
            <CardHeader title="Order summary" />
            <CardBody>
              <dl className="space-y-4">
                <SummaryRow label={`Subtotal (${order.itemCount} items)`} value={formatCurrency(order.subtotal)} />
                <SummaryRow label="Shipping" value={formatCurrency(order.shippingFee)} />
                {order.discount > 0 && (
                  <SummaryRow
                    label={order.couponCode ? `Discount (${order.couponCode})` : 'Discount'}
                    value={`−${formatCurrency(order.discount)}`}
                  />
                )}
                <div className="flex items-baseline justify-between">
                  <dt className="font-semibold">Order total</dt>
                  <dd className="text-2xl font-semibold">{formatCurrency(order.total)}</dd>
                </div>
              </dl>
            </CardBody>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Customer" />
            <CardBody className="space-y-2.5 text-[13px]">
              <p className="text-sm font-semibold">{order.customerName}</p>
              <p>{order.customerEmail}</p>
              {order.customerId ? (
                <Link
                  to={paths.customer(order.customerId)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
                >
                  View customer <ArrowRight className="size-3" />
                </Link>
              ) : (
                <p className="text-xs text-ink-muted">Guest order · no customer account</p>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Shipping address" />
            <CardBody>
              <address className="text-[13px] leading-6 not-italic">
                {order.recipient.name}
                <br />
                {order.recipient.phone}
                <br />
                {order.recipient.address}
              </address>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Payment" />
            <CardBody>
              <dl className="space-y-4">
                <DetailItem label="Payment method">
                  {PAYMENT_METHOD_LABELS[order.paymentMethod]} ·{' '}
                  {PAYMENT_STATUS[order.paymentStatus].label.toLowerCase()}
                </DetailItem>
                <DetailItem label="Transaction ID">{order.transactionId ?? '—'}</DetailItem>
              </dl>
            </CardBody>
          </Card>

          {order.customerNote && (
            <Card>
              <CardHeader title="Customer note" />
              <CardBody className="text-[13px] whitespace-pre-line text-ink-soft">{order.customerNote}</CardBody>
            </Card>
          )}

          <Card>
            <CardHeader title="History" />
            <CardBody>
              <ol className="space-y-4 text-[13px]">
                {order.history.map((event) => (
                  <li key={event.id}>
                    <p className="font-medium">{FULFILLMENT_STATUS[event.status].label}</p>
                    <p className="text-xs text-ink-muted">
                      {formatDateTime(event.at)} · {event.actor}
                    </p>
                    {event.note && <p className="mt-1 whitespace-pre-line text-ink-soft">{event.note}</p>}
                  </li>
                ))}
              </ol>
            </CardBody>
          </Card>
        </div>
      </div>

      {/* Đơn đã ở trạng thái cuối thì không còn bước nào để chuyển */}
      <FulfillmentDialog open={fulfillmentOpen && canUpdate} order={order} onClose={() => setFulfillmentOpen(false)} />
    </>
  )
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-ink-soft">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}
