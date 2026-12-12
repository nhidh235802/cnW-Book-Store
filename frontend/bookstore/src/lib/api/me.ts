// Account, wishlist and recommendation calls made from client components.
import type { Address, BankAccount, Order } from "@/types/order";
import type { Book } from "@/types/book";
import { api, browserRequest } from "./browser";
import type {
  AddressDto,
  BankAccountDto,
  BookSummaryDto,
  ComplaintTypeDto,
  FavoriteDto,
  MemberComplaintDetailDto,
  MemberOrderDetailDto,
  MemberOrderDto,
  MemberReturnDto,
  MemberReviewDto,
  UserProfileDto,
} from "./dto";
import { toAddress, toBook, toOrder } from "./mappers";

/** PATCH /users/me. Send `avatarUrl` only when it changes: a new one must be your own upload, null removes it. */
export function updateProfile(input: {
  fullName: string;
  phone: string | null;
  birthDate: string | null;
  avatarUrl?: string | null;
}) {
  return api.patch<UserProfileDto>("/users/me", input);
}

/** POST /uploads/avatar — returns the public URL to save on the profile. */
export async function uploadAvatar(file: File): Promise<string> {
  const form = new FormData();
  form.set("file", file);
  return (await api.post<{ url: string }>("/uploads/avatar", form)).url;
}

// ---- Recommendations -------------------------------------------------------

/** GET /recommendations: personal when signed in, popular books for guests. */
export async function fetchRecommendations(limit: number): Promise<Book[]> {
  return (await api.get<BookSummaryDto[]>("/recommendations", { limit })).map(toBook);
}

// ---- Blog ------------------------------------------------------------------

/** GET /me/saved-articles/{postId} */
export async function fetchArticleSaved(postId: string): Promise<boolean> {
  return (await api.get<{ saved: boolean }>(`/me/saved-articles/${postId}`)).saved;
}

/** POST /me/saved-articles/{postId} (saving twice is fine). */
export function saveArticle(postId: string) {
  return api.post<unknown>(`/me/saved-articles/${postId}`);
}

/** DELETE /me/saved-articles/{postId} */
export function unsaveArticle(postId: string) {
  return api.delete<unknown>(`/me/saved-articles/${postId}`);
}

/** POST /blog/posts/{slug}/view — counts one read. */
export function recordPostView(slug: string) {
  return api.post<unknown>(`/blog/posts/${encodeURIComponent(slug)}/view`);
}

// ---- Addresses -------------------------------------------------------------

export interface AddressInput {
  label: string | null;
  recipientName: string;
  phone: string;
  addressLine: string;
  isDefault: boolean;
}

/** POST /users/me/addresses */
export async function createAddress(input: AddressInput): Promise<Address> {
  return toAddress(await api.post<AddressDto>("/users/me/addresses", input));
}

/** PATCH /users/me/addresses/{id}/default */
export function setDefaultAddress(id: string) {
  return api.patch<AddressDto>(`/users/me/addresses/${id}/default`);
}

/** DELETE /users/me/addresses/{id} */
export function deleteAddress(id: string) {
  return api.delete<unknown>(`/users/me/addresses/${id}`);
}

// ---- Bank accounts (refunds) -----------------------------------------------

export type BankAccountInput = Omit<BankAccount, "id">;

/** POST /users/me/bank-accounts */
export function createBankAccount(input: BankAccountInput) {
  return api.post<BankAccountDto>("/users/me/bank-accounts", input);
}

/** PATCH /users/me/bank-accounts/{id}/default */
export function setDefaultBankAccount(id: string) {
  return api.patch<BankAccountDto>(`/users/me/bank-accounts/${id}/default`);
}

/** DELETE /users/me/bank-accounts/{id} */
export function deleteBankAccount(id: string) {
  return api.delete<unknown>(`/users/me/bank-accounts/${id}`);
}

// ---- Orders ----------------------------------------------------------------

/** GET /users/me/orders (newest first); `limit` may exceed the API's maximum of 100 per page. */
export async function fetchOrders(page: number, limit: number): Promise<{ orders: Order[]; total: number }> {
  const load = (p: number, size: number) =>
    browserRequest<MemberOrderDto[]>("/users/me/orders", { query: { page: p, limit: size } });
  if (limit <= 100) {
    const { data, meta } = await load(page, limit);
    return { orders: data.map(toOrder), total: meta?.total ?? data.length };
  }
  const pages = await Promise.all(Array.from({ length: Math.ceil(limit / 100) }, (_, i) => load(i + 1, 100)));
  return {
    orders: pages.flatMap((result) => result.data.map(toOrder)).slice(0, limit),
    total: pages[0].meta?.total ?? 0,
  };
}

/** POST /users/me/orders/{orderNumber}/complete — "I received it"; ends the right to return. */
export function completeOrder(orderNumber: string) {
  return api.post<MemberOrderDetailDto>(`/users/me/orders/${encodeURIComponent(orderNumber)}/complete`);
}

// ---- Returns and refunds ---------------------------------------------------

/** POST /uploads/support-evidence — returns the private path to send with the request. */
export async function uploadEvidence(file: File): Promise<string> {
  const form = new FormData();
  form.set("file", file);
  return (await api.post<{ url: string }>("/uploads/support-evidence", form)).url;
}

/** POST /users/me/return-requests — returns the whole order. */
export function createReturnRequest(input: { orderId: string; reason: string; imageUrls: string[] }) {
  return api.post<MemberReturnDto>("/users/me/return-requests", { ...input, sealConfirmed: true });
}

/** POST /users/me/return-requests/{id}/refund — the (simulated) refund happens at once. */
export function submitRefund(
  returnId: string,
  input: { bankName: string; bankAccountNumber: string; bankAccountName: string; saveAsDefault: boolean },
) {
  return api.post<MemberReturnDto>(`/users/me/return-requests/${encodeURIComponent(returnId)}/refund`, input);
}

// ---- Complaints ------------------------------------------------------------

/** POST /users/me/complaints; `imageUrls` are the paths returned by `uploadEvidence`. */
export function createComplaint(input: {
  type: ComplaintTypeDto;
  orderId?: string;
  subject: string;
  content: string;
  imageUrls: string[];
}) {
  return api.post<MemberComplaintDetailDto>("/users/me/complaints", input);
}

// ---- Reviews ---------------------------------------------------------------

/** The member's one review of this book, or null. */
export async function fetchMyReview(bookId: string): Promise<MemberReviewDto | null> {
  const { data } = await browserRequest<MemberReviewDto[]>("/users/me/reviews", { query: { bookId, limit: 1 } });
  return data[0] ?? null;
}

/** POST /uploads/reviews — returns the public URL to send with the review. */
export async function uploadReviewPhoto(file: File): Promise<string> {
  const form = new FormData();
  form.set("file", file);
  return (await api.post<{ url: string }>("/uploads/reviews", form)).url;
}

/** POST /books/{bookId}/reviews; it stays hidden until an admin approves it. */
export function createReview(
  bookId: string,
  input: { rating: number; title?: string; content?: string; imageUrls: string[] },
) {
  return api.post<MemberReviewDto>(`/books/${encodeURIComponent(bookId)}/reviews`, input);
}

// ---- Wishlist --------------------------------------------------------------

/** GET /users/me/favorites (every page, newest first). */
export async function fetchWishlist(): Promise<Book[]> {
  const load = (page: number) =>
    browserRequest<FavoriteDto[]>("/users/me/favorites", { query: { page, limit: 100 } });
  const first = await load(1);
  const pages = [first];
  for (let page = 2; page <= (first.meta?.totalPages ?? 1); page++) pages.push(await load(page));
  return pages.flatMap((page) => page.data.map((favorite) => toBook(favorite.book)));
}

/** PUT /users/me/favorites/{bookId} — answers with the book's new favorite count. */
export function addToWishlist(bookId: string) {
  return api.put<{ favoriteCount: number }>(`/users/me/favorites/${bookId}`);
}

/** DELETE /users/me/favorites/{bookId} — answers with the book's new favorite count. */
export function removeFromWishlist(bookId: string) {
  return api.delete<{ favoriteCount: number }>(`/users/me/favorites/${bookId}`);
}
