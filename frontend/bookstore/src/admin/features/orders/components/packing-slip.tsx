import { createPortal } from 'react-dom'
import { formatCurrency, formatLongDate } from '@/admin/lib/format'
import { PAYMENT_METHOD_LABELS, PAYMENT_STATUS } from '../constants'
import type { OrderDetail } from '../types'

/**
 * Phiếu giao hàng để in bằng trình duyệt. Gắn vào <body> để CSS in (admin.css, `.print-slip`)
 * ẩn được toàn bộ phần còn lại của trang.
 */
export function PackingSlip({ order }: { order: OrderDetail }) {
  // COD chưa thu thì shipper thu đủ tổng đơn; chuyển khoản không thu gì khi giao.
  const toCollect = order.paymentMethod === 'cod' && order.paymentStatus !== 'success' ? order.total : 0

  return createPortal(
    <div className="print-slip p-6 font-sans text-[13px] leading-5 text-black">
      <header className="flex items-baseline justify-between border-b border-black pb-3">
        <p className="text-lg font-bold tracking-wide">BOOKSTORE</p>
        <p>
          <span className="font-bold">{order.code}</span> · {formatLongDate(order.placedAt)}
        </p>
      </header>

      <section className="py-4">
        <p className="font-bold">Deliver to</p>
        <p>{order.recipient.name}</p>
        <p>{order.recipient.phone}</p>
        <p>{order.recipient.address}</p>
      </section>

      <table className="w-full border-collapse">
        <thead>
          <tr className="border-y border-black text-left">
            <th className="py-1.5">Book</th>
            <th className="py-1.5 text-right">Quantity</th>
            <th className="py-1.5 text-right">Line total</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.bookId} className="border-b border-black/30">
              <td className="py-1.5">{item.title}</td>
              <td className="py-1.5 text-right">{item.quantity}</td>
              <td className="py-1.5 text-right">{formatCurrency(item.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="mt-3 ml-auto w-64 space-y-1">
        <Row label="Subtotal" value={formatCurrency(order.subtotal)} />
        <Row label="Shipping" value={formatCurrency(order.shippingFee)} />
        {order.discount > 0 && <Row label="Discount" value={`−${formatCurrency(order.discount)}`} />}
        <Row label="Total" value={formatCurrency(order.total)} strong />
      </dl>

      <section className="mt-6 border-t border-black pt-3">
        <p>
          Payment: {PAYMENT_METHOD_LABELS[order.paymentMethod]} ·{' '}
          {PAYMENT_STATUS[order.paymentStatus].label.toLowerCase()}
        </p>
        <p className="mt-1 text-base font-bold">Collect on delivery: {formatCurrency(toCollect)}</p>
      </section>
    </div>,
    document.body,
  )
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={strong ? 'flex justify-between font-bold' : 'flex justify-between'}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}
