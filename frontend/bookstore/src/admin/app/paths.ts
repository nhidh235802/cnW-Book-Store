/**
 * Toàn bộ đường dẫn của app ở một chỗ.
 * Luôn dùng `paths.x` thay vì viết chuỗi "/books/..." rải rác trong code.
 */
export const paths = {
  dashboard: '/',

  books: '/books',
  bookNew: '/books/new',
  bookEdit: (id: string) => `/books/${encodeURIComponent(id)}/edit`,
  categories: '/books/categories',
  authors: '/books/authors',
  publishers: '/books/publishers',

  orders: '/orders',
  order: (id: string) => `/orders/${encodeURIComponent(id)}`,

  returns: '/return-requests',
  returnRequest: (id: string) => `/return-requests/${encodeURIComponent(id)}`,

  complaints: '/complaints',
  complaint: (id: string) => `/complaints/${encodeURIComponent(id)}`,

  messages: '/messages',
  message: (id: string) => `/messages/${encodeURIComponent(id)}`,

  blog: '/blog',
  blogNew: '/blog/new',
  blogEdit: (id: string) => `/blog/${encodeURIComponent(id)}/edit`,

  customers: '/customers',
  customer: (id: string) => `/customers/${encodeURIComponent(id)}`,

  inventory: '/inventory',
  inventoryImports: '/inventory/imports',
  inventoryImportNew: '/inventory/imports/new',
  inventoryImport: (id: string) => `/inventory/imports/${encodeURIComponent(id)}`,
  inventoryHistory: (bookId: string) => `/inventory/books/${encodeURIComponent(bookId)}`,
  reviews: '/reviews',
  promotions: '/promotions',
  reports: '/reports',
  auditLogs: '/audit-logs',
  settings: '/settings',
} as const
