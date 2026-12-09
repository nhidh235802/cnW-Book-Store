// Checkout reads the session cookie at request time; this is its Suspense fallback.
export default function CheckoutLoading() {
  return <p className="container-page py-12 text-sm text-muted">Đang chuẩn bị thanh toán…</p>;
}
