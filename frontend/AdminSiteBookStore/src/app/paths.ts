/**
 * Toàn bộ đường dẫn của app ở một chỗ.
 * Luôn dùng `paths.x` thay vì viết chuỗi "/books/..." rải rác trong code.
 */
export const paths = {
  login: '/login',
  dashboard: '/',

  books: '/books',
  bookNew: '/books/new',
  bookEdit: (id: string) => `/books/${encodeURIComponent(id)}/edit`,
  categories: '/books/categories',
  authors: '/books/authors',

  orders: '/orders',
  order: (id: string) => `/orders/${encodeURIComponent(id)}`,

  customers: '/customers',
  customer: (id: string) => `/customers/${encodeURIComponent(id)}`,

  inventory: '/inventory',
  reviews: '/reviews',
  promotions: '/promotions',
  reports: '/reports',
  settings: '/settings',
} as const
