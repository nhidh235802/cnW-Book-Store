// Cart module, called from client components. Guests are identified by the X-Cart-Token the
// server returns when it creates their cart; signed-in users by their Bearer token.
import { isSignedIn } from "@/lib/auth/session";
import type { Cart } from "@/types/order";
import { api, getCartToken, setCartToken } from "./browser";
import { ApiError } from "./client";
import type { CartDto } from "./dto";
import { toCart } from "./mappers";

/** Runs a cart request and keeps the guest token. An expired guest cart (410) is dropped and started over. */
async function call(request: () => Promise<CartDto>): Promise<Cart> {
  let dto: CartDto;
  try {
    dto = await request();
  } catch (error) {
    const expired = error instanceof ApiError && error.status === 410 && !isSignedIn() && getCartToken();
    if (!expired) throw error;
    setCartToken(undefined);
    dto = await request();
  }
  if (dto.cartToken) setCartToken(dto.cartToken);
  return toCart(dto);
}

/** GET /cart */
export function fetchCart() {
  return call(() => api.get<CartDto>("/cart"));
}

/** POST /cart/items — adds to the quantity already in the cart. */
export function addCartItem(bookId: string, quantity = 1, selected?: boolean) {
  return call(() => api.post<CartDto>("/cart/items", { bookId, quantity, selected }));
}

/** PATCH /cart/items/{itemId} */
export function updateCartItem(itemId: string, change: { quantity?: number; selected?: boolean }) {
  return call(() => api.patch<CartDto>(`/cart/items/${itemId}`, change));
}

/** DELETE /cart/items/{itemId} */
export function removeCartItem(itemId: string) {
  return call(() => api.delete<CartDto>(`/cart/items/${itemId}`));
}

/** DELETE /cart */
export function clearCart() {
  return call(() => api.delete<CartDto>("/cart"));
}
