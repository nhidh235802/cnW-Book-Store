// Cart module, called from client components. Guests are identified by the X-Cart-Token the
// server returns when it creates their cart; signed-in users by their Bearer token.
import type { Cart } from "@/types/order";
import { api, setCartToken } from "./browser";
import type { CartDto } from "./dto";
import { toCart } from "./mappers";

function receive(dto: CartDto): Cart {
  if (dto.cartToken) setCartToken(dto.cartToken);
  return toCart(dto);
}

/** GET /cart */
export async function fetchCart() {
  return receive(await api.get<CartDto>("/cart"));
}

/** POST /cart/items */
export async function addCartItem(bookId: string, quantity = 1) {
  return receive(await api.post<CartDto>("/cart/items", { bookId, quantity }));
}

/** PATCH /cart/items/{itemId} */
export async function updateCartItem(itemId: string, quantity: number) {
  return receive(await api.patch<CartDto>(`/cart/items/${itemId}`, { quantity }));
}

/** DELETE /cart/items/{itemId} */
export async function removeCartItem(itemId: string) {
  return receive(await api.delete<CartDto>(`/cart/items/${itemId}`));
}

/** DELETE /cart */
export async function clearCart() {
  return receive(await api.delete<CartDto>("/cart"));
}

/** POST /cart/promo */
export async function applyPromo(code: string) {
  return receive(await api.post<CartDto>("/cart/promo", { code }));
}

/** DELETE /cart/promo */
export async function removePromo() {
  return receive(await api.delete<CartDto>("/cart/promo"));
}
