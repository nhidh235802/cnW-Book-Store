"use client";

import { useEffect, useRef, useState } from "react";
import { Button, ButtonLink } from "@/components/common/button";
import { Icon } from "@/components/common/icon";
import { useCart } from "@/lib/hooks/use-cart";
import { formatPrice } from "@/lib/utils/format-price";
import { CartItemRow } from "./cart-item-row";

export function OrderSummaryRows({
  subtotal,
  shipping,
  total,
  discount = 0,
}: {
  subtotal: number;
  shipping: number;
  total: number;
  discount?: number;
}) {
  return (
    <dl className="space-y-3 text-sm">
      <div className="flex justify-between">
        <dt className="text-muted">Tạm tính</dt>
        <dd>{formatPrice(subtotal)}</dd>
      </div>
      <div className="flex justify-between">
        <dt className="text-muted">Phí giao hàng</dt>
        <dd>{shipping === 0 ? "Miễn phí" : formatPrice(shipping)}</dd>
      </div>
      {discount > 0 && (
        <div className="flex justify-between">
          <dt className="text-muted">Giảm giá</dt>
          <dd>−{formatPrice(discount)}</dd>
        </div>
      )}
      <div className="flex justify-between border-t border-line pt-3 text-base font-semibold">
        <dt>Tổng cộng</dt>
        <dd>{formatPrice(total)}</dd>
      </div>
    </dl>
  );
}

export function CartView() {
  const cart = useCart();
  const [selectingAll, setSelectingAll] = useState(false);
  const selectingAllRef = useRef(false);
  const selectAllRef = useRef<HTMLInputElement>(null);
  const selected = cart.items.filter((item) => item.selected);
  const isAllSelected = cart.items.length > 0 && selected.length === cart.items.length;
  const interactionPending = cart.pending || selectingAll;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = selected.length > 0 && !isAllSelected;
    }
  }, [cart.items.length, selected.length, isAllSelected]);

  async function handleToggleAll() {
    if (selectingAllRef.current) return;

    selectingAllRef.current = true;
    setSelectingAll(true);
    const nextSelected = !isAllSelected;
    try {
      for (const item of cart.items) {
        if (item.selected !== nextSelected && !(await cart.setSelected(item.id, nextSelected))) {
          return;
        }
      }
    } finally {
      selectingAllRef.current = false;
      setSelectingAll(false);
    }
  }

  if (cart.loading) {
    return <p className="text-sm text-muted">Đang tải giỏ hàng…</p>;
  }

  if (cart.items.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-sm border border-dashed border-line bg-surface px-6 py-16 text-center">
        <Icon name="bag" size={32} className="text-muted" />
        <h2 className="mt-4 font-serif text-2xl">Giỏ hàng đang trống</h2>
        <p className="mt-2 max-w-sm text-sm text-muted">
          Khám phá các kệ sách — mỗi cuốn đều được kiểm tra thủ công và đóng gói cẩn thận.
        </p>
        {cart.error && <p className="mt-2 text-xs text-[#9a3a2a]">{cart.error}</p>}
        <ButtonLink href="/books" className="mt-6">
          Xem sách <Icon name="arrow-right" size={14} />
        </ButtonLink>
      </div>
    );
  }

  // A changed price only needs to be seen; the other warnings would make the order fail.
  const blocked = selected.some((item) => item.warning && item.warning !== "price_changed");

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_340px]">
      <section aria-label="Sản phẩm trong giỏ" className="min-w-0">
        <div className="mb-3 flex items-center rounded-xl border border-line bg-[#FCFBF7] px-4 py-3 text-xs font-semibold tracking-wider text-foreground uppercase shadow-[0_2px_8px_-3px_rgba(28,25,23,0.04)]">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <input
              ref={selectAllRef}
              type="checkbox"
              checked={isAllSelected}
              onChange={() => void handleToggleAll()}
              disabled={interactionPending}
              aria-label={isAllSelected ? "Bỏ chọn tất cả sản phẩm" : "Chọn tất cả sản phẩm"}
              className="size-4 shrink-0 cursor-pointer accent-[#C85A28]"
            />
            <span className="hidden w-20 shrink-0 sm:block" aria-hidden="true" />
            <span className="text-foreground">Sản phẩm ({cart.items.length})</span>
          </div>
          <div className="hidden shrink-0 items-center gap-4 sm:flex">
            <span className="w-24 text-center">Số lượng</span>
            <span className="w-24 text-right">Số tiền</span>
            <span className="w-4" aria-hidden="true" />
          </div>
        </div>
        <ul className="divide-y divide-line border-y border-line">
          {cart.items.map((item) => (
            <CartItemRow
              key={item.id}
              item={item}
              disabled={interactionPending}
              onQuantityChange={(quantity) => cart.updateQuantity(item.id, quantity)}
              onSelectedChange={(value) => cart.setSelected(item.id, value)}
              onRemove={() => cart.removeItem(item.id)}
            />
          ))}
        </ul>
        <button
          type="button"
          onClick={cart.clear}
          disabled={interactionPending}
          className="mt-4 text-xs text-muted underline-offset-4 hover:text-foreground hover:underline"
        >
          Xóa giỏ hàng
        </button>
      </section>

      <aside className="h-fit rounded-sm border border-line bg-surface p-6">
        <h2 className="font-serif text-xl">Tóm tắt đơn hàng</h2>
        <dl className="mt-5 flex justify-between text-base font-semibold">
          <dt>
            Tạm tính <span className="text-xs font-normal text-muted">({selected.length}/{cart.items.length} cuốn sách)</span>
          </dt>
          <dd>{formatPrice(cart.selectedSubtotal)}</dd>
        </dl>
        <p className="mt-2 text-xs text-muted">Phí giao hàng và mã giảm giá được áp dụng khi thanh toán.</p>
        {cart.error && <p className="mt-3 text-xs text-[#9a3a2a]">{cart.error}</p>}
        {selected.length === 0 || blocked || interactionPending ? (
          <>
            <Button size="lg" className="mt-6 w-full" disabled>
              Tiến hành thanh toán
            </Button>
            <p className="mt-2 text-center text-xs text-muted">
              {interactionPending
                ? "Đang cập nhật lựa chọn…"
                : blocked
                  ? "Vui lòng xử lý các sản phẩm được đánh dấu đỏ trước."
                  : "Chọn ít nhất một cuốn sách để thanh toán."}
            </p>
          </>
        ) : (
          <ButtonLink href="/checkout" size="lg" className="mt-6 w-full">
            Tiến hành thanh toán
          </ButtonLink>
        )}
        <ButtonLink href="/books" variant="ghost" size="sm" className="mt-2 w-full">
          Tiếp tục mua sắm
        </ButtonLink>
      </aside>
    </div>
  );
}
