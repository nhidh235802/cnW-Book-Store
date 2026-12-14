import { useState } from 'react'
import { Link, useLoaderData } from 'react-router'
import { ArrowRight, Printer } from 'lucide-react'
import { paths } from '@/admin/app/paths'
import { StatusBadge } from '@/admin/components/ui/badge'
import { Button } from '@/admin/components/ui/button'
import { Card, CardBody, CardHeader } from '@/admin/components/ui/card'
import { DataTable, type Column } from '@/admin/components/ui/data-table'
import { DetailItem } from '@/admin/components/ui/detail-item'
import { PageHeader } from '@/admin/components/ui/page-header'
import { RETURN_STATUS } from '@/admin/features/returns/constants'
import { formatCurrency, formatDateTime, formatLongDate } from '@/admin/lib/format'
import { FulfillmentDialog } from '../components/fulfillment-dialog'
import { PackingSlip } from '../components/packing-slip'
import { FULFILLMENT_STATUS, PAYMENT_METHOD_LABELS, PAYMENT_STATUS, nextStatuses } from '../constants'
import type { orderDetailLoader } from '../loaders'
import type { OrderItem } from '../types'

const ITEM_COLUMNS: Column<OrderItem>[] = [
  { key: 'book', header: 'Book', className: 'max-md:min-w-44', render: (item) => <span className="font-medium">{item.title}</span> },
  { key: 'unit', header: 'Unit price', render: (item) => formatCurrency(item.unitPrice) },
  { key: 'qty', header: 'Quantity', render: (item) => item.quantity },
  { key: 'line', header: 'Line total', render: (item) => formatCurrency(item.lineTotal) },
]

export function OrderDetailPage() {
  const { order } = useLoaderData<typeof orderDetailLoader>()
  const [fulfillmentOpen, setFulfillmentOpen] = useState(false)
  const canUpdate = nextStatuses(order.status).length > 0
  // Đơn chưa trả tiền hoặc đã hủy thì không có gì để giao.
  const canPrint = order.status !== 'pending_payment' && order.status !== 'cancelled'

  const awaitingTransfer = order.status === 'pending_payment'

  return (
    <>
      <PageHeader
        title={`Order ${order.code}`}
        description={[
          formatLongDate(order.placedAt),
          FULFILLMENT_STATUS[order.status].label.toLowerCase(),
          PAYMENT_STATUS[order.paymentStatus].label.toLowerCase(),
        ].join(' · ')}
        actions={
          <>
            {canPrint && (
              <Button variant="secondary" onClick={() => window.print()}>
                <Printer aria-hidden className="size-4" /> Print slip
              </Button>
            )}
            {canUpdate && <Button onClick={() => setFulfillmentOpen(true)}>Update status</Button>}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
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
          {order.returnRequest && (
            <Card>
              <CardHeader
                title="Return request"
                aside={<StatusBadge status={order.returnRequest.status} config={RETURN_STATUS} />}
              />
              <CardBody className="space-y-2.5 text-[13px]">
                <p>Requested {formatDateTime(order.returnRequest.createdAt)}</p>
                {order.returnRequest.refundAmount !== null && (
                  <p>Refund {formatCurrency(order.returnRequest.refundAmount)}</p>
                )}
                <Link
                  to={paths.returnRequest(order.returnRequest.id)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
                >
                  View request <ArrowRight className="size-3" />
                </Link>
              </CardBody>
            </Card>
          )}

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
                {order.payment && (
                  <>
                    <DetailItem label="Amount">{formatCurrency(order.payment.amount)}</DetailItem>
                    {order.payment.transferRef && (
                      <DetailItem label="Transfer reference">{order.payment.transferRef}</DetailItem>
                    )}
                    <DetailItem label="Transaction ID">{order.payment.transactionId ?? '—'}</DetailItem>
                    {order.payment.paidAt && (
                      <DetailItem label="Paid at">{formatDateTime(order.payment.paidAt)}</DetailItem>
                    )}
                    {awaitingTransfer && order.payment.expiresAt && (
                      <DetailItem label="Pay before">{formatDateTime(order.payment.expiresAt)}</DetailItem>
                    )}
                    {awaitingTransfer && order.payment.qrCodeUrl && (
                      <DetailItem label="QR code">
                        <a href={order.payment.qrCodeUrl} target="_blank" rel="noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element -- ảnh QR của cổng thanh toán */}
                          <img
                            src={order.payment.qrCodeUrl}
                            alt="Bank transfer QR code"
                            className="size-32 rounded-md border border-line object-contain"
                          />
                        </a>
                      </DetailItem>
                    )}
                  </>
                )}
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
            <CardHeader title="Key dates" />
            <CardBody>
              <dl className="space-y-2 text-[13px]">
                {order.milestones.map((milestone) => (
                  <div key={milestone.label} className="flex justify-between gap-3">
                    <dt className="text-ink-muted">{milestone.label}</dt>
                    <dd>{formatDateTime(milestone.at)}</dd>
                  </div>
                ))}
              </dl>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="History" />
            <CardBody>
              <ol className="space-y-4 text-[13px]">
                {order.history.map((event) => (
                  <li key={event.id}>
                    <p className="font-medium">
                      {event.from && (
                        <span className="font-normal text-ink-muted">{FULFILLMENT_STATUS[event.from].label} → </span>
                      )}
                      {FULFILLMENT_STATUS[event.status].label}
                    </p>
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
      {canPrint && <PackingSlip order={order} />}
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
