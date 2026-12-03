/**
 * Bảng route của toàn bộ trang quản trị.
 *
 * Mỗi route khai báo:
 *  - loader:    tải dữ liệu trước khi render (gọi api.ts của feature)
 *  - Component: trang hiển thị
 *  - handle:    metadata cho layout (breadcrumb, có hỗ trợ tìm kiếm ?q= hay không)
 *
 * Thêm trang mới = thêm một object vào mảng `children` bên dưới.
 */
import { createBrowserRouter, data, type RouteObject } from 'react-router'
import { AdminLayout } from '@/admin/layouts/admin-layout/admin-layout'
import type { RouteHandle } from './route-handle'
import { AppLoading } from './app-loading'
import { RouteError } from './route-error'

import { ADMIN_ROUTE_ID, adminLoader } from '@/admin/features/auth/loaders'

import { DashboardPage } from '@/admin/features/dashboard/pages/dashboard-page'
import { dashboardLoader } from '@/admin/features/dashboard/loaders'

import { BooksListPage } from '@/admin/features/books/pages/books-list-page'
import { BookCreatePage } from '@/admin/features/books/pages/book-create-page'
import { BookEditPage } from '@/admin/features/books/pages/book-edit-page'
import { bookCreateLoader, bookEditLoader, booksListLoader } from '@/admin/features/books/loaders'
import { CategoriesPage } from '@/admin/features/categories/pages/categories-page'
import { categoriesLoader } from '@/admin/features/categories/loaders'
import { AuthorsPage } from '@/admin/features/authors/pages/authors-page'
import { authorsLoader } from '@/admin/features/authors/loaders'
import { PublishersPage } from '@/admin/features/publishers/pages/publishers-page'
import { publishersLoader } from '@/admin/features/publishers/loaders'

import { OrdersListPage } from '@/admin/features/orders/pages/orders-list-page'
import { OrderDetailPage } from '@/admin/features/orders/pages/order-detail-page'
import { orderDetailLoader, ordersListLoader } from '@/admin/features/orders/loaders'

import { ReturnsListPage } from '@/admin/features/returns/pages/returns-list-page'
import { ReturnDetailPage } from '@/admin/features/returns/pages/return-detail-page'
import { returnDetailLoader, returnsListLoader } from '@/admin/features/returns/loaders'
import { ComplaintsListPage } from '@/admin/features/complaints/pages/complaints-list-page'
import { ComplaintDetailPage } from '@/admin/features/complaints/pages/complaint-detail-page'
import { complaintDetailLoader, complaintsListLoader } from '@/admin/features/complaints/loaders'

import { MessagesListPage } from '@/admin/features/messages/pages/messages-list-page'
import { MessageDetailPage } from '@/admin/features/messages/pages/message-detail-page'
import { messageDetailLoader, messagesLoader } from '@/admin/features/messages/loaders'
import { PostsListPage } from '@/admin/features/blog/pages/posts-list-page'
import { PostCreatePage } from '@/admin/features/blog/pages/post-create-page'
import { PostEditPage } from '@/admin/features/blog/pages/post-edit-page'
import { postEditLoader, postsLoader } from '@/admin/features/blog/loaders'

import { CustomersListPage } from '@/admin/features/customers/pages/customers-list-page'
import { CustomerDetailPage } from '@/admin/features/customers/pages/customer-detail-page'
import { customerDetailLoader, customersListLoader } from '@/admin/features/customers/loaders'

import { InventoryPage } from '@/admin/features/inventory/pages/inventory-page'
import { ImportsListPage } from '@/admin/features/inventory/pages/imports-list-page'
import { ImportCreatePage } from '@/admin/features/inventory/pages/import-create-page'
import { ImportDetailPage } from '@/admin/features/inventory/pages/import-detail-page'
import { MovementHistoryPage } from '@/admin/features/inventory/pages/movement-history-page'
import {
  importCreateLoader,
  importDetailLoader,
  importsLoader,
  inventoryLoader,
  movementsLoader,
} from '@/admin/features/inventory/loaders'
import { ReviewsPage } from '@/admin/features/reviews/pages/reviews-page'
import { reviewsLoader } from '@/admin/features/reviews/loaders'
import { PromotionsPage } from '@/admin/features/promotions/pages/promotions-page'
import { promotionsLoader } from '@/admin/features/promotions/loaders'
import { AuditLogPage } from '@/admin/features/audit/pages/audit-log-page'
import { auditLoader } from '@/admin/features/audit/loaders'
import { ReportsPage } from '@/admin/features/reports/pages/reports-page'
import { reportsLoader } from '@/admin/features/reports/loaders'
import { SettingsPage } from '@/admin/features/settings/pages/settings-page'
import { settingsLoader } from '@/admin/features/settings/loaders'

/** Giúp TypeScript kiểm tra kiểu của `handle`. */
const handle = (value: RouteHandle) => value

const routes: RouteObject[] = [
  {
    id: ADMIN_ROUTE_ID,
    path: '/',
    loader: adminLoader,
    // Lỗi của chính layout (vd. backend không chạy) – lúc này chưa có sidebar.
    errorElement: <RouteError />,
    Component: AdminLayout,
    HydrateFallback: AppLoading,
    // Lỗi trong trang con vẫn hiển thị bên trong layout (giữ sidebar/topbar).
    children: [
      {
        errorElement: <RouteError />,
        children: [
          { index: true, loader: dashboardLoader, Component: DashboardPage, handle: handle({ crumb: 'Dashboard' }) },

          {
            path: 'books',
            handle: handle({ crumb: 'Books' }),
            children: [
              { index: true, loader: booksListLoader, Component: BooksListPage, handle: handle({ searchable: true }) },
              {
                path: 'new',
                loader: bookCreateLoader,
                Component: BookCreatePage,
                handle: handle({ crumb: 'Add book' }),
              },
              {
                path: ':id/edit',
                loader: bookEditLoader,
                Component: BookEditPage,
                handle: handle({ crumb: 'Edit book' }),
              },
              {
                path: 'categories',
                loader: categoriesLoader,
                Component: CategoriesPage,
                handle: handle({ crumb: 'Categories', searchable: true }),
              },
              {
                path: 'authors',
                loader: authorsLoader,
                Component: AuthorsPage,
                handle: handle({ crumb: 'Authors', searchable: true }),
              },
              {
                path: 'publishers',
                loader: publishersLoader,
                Component: PublishersPage,
                handle: handle({ crumb: 'Publishers', searchable: true }),
              },
            ],
          },

          {
            path: 'orders',
            handle: handle({ crumb: 'Orders' }),
            children: [
              {
                index: true,
                loader: ordersListLoader,
                Component: OrdersListPage,
                handle: handle({ searchable: true }),
              },
              {
                path: ':id',
                loader: orderDetailLoader,
                Component: OrderDetailPage,
                handle: handle({
                  crumb: (match) =>
                    (match.loaderData as Awaited<ReturnType<typeof orderDetailLoader>> | undefined)?.order.code ??
                    'Order',
                }),
              },
            ],
          },

          {
            path: 'return-requests',
            handle: handle({ crumb: 'Returns' }),
            children: [
              {
                index: true,
                loader: returnsListLoader,
                Component: ReturnsListPage,
                handle: handle({ searchable: true }),
              },
              {
                path: ':id',
                loader: returnDetailLoader,
                Component: ReturnDetailPage,
                handle: handle({
                  crumb: (match) =>
                    (match.loaderData as Awaited<ReturnType<typeof returnDetailLoader>> | undefined)?.request
                      .orderCode ?? 'Return',
                }),
              },
            ],
          },

          {
            path: 'complaints',
            handle: handle({ crumb: 'Complaints' }),
            children: [
              {
                index: true,
                loader: complaintsListLoader,
                Component: ComplaintsListPage,
                handle: handle({ searchable: true }),
              },
              {
                path: ':id',
                loader: complaintDetailLoader,
                Component: ComplaintDetailPage,
                handle: handle({
                  crumb: (match) =>
                    (match.loaderData as Awaited<ReturnType<typeof complaintDetailLoader>> | undefined)?.complaint
                      .code ?? 'Complaint',
                }),
              },
            ],
          },

          {
            path: 'messages',
            handle: handle({ crumb: 'Messages' }),
            children: [
              {
                index: true,
                loader: messagesLoader,
                Component: MessagesListPage,
                handle: handle({ searchable: true }),
              },
              {
                path: ':id',
                loader: messageDetailLoader,
                Component: MessageDetailPage,
                handle: handle({
                  crumb: (match) =>
                    (match.loaderData as Awaited<ReturnType<typeof messageDetailLoader>> | undefined)?.message.name ??
                    'Message',
                }),
              },
            ],
          },

          {
            path: 'blog',
            handle: handle({ crumb: 'Blog' }),
            children: [
              { index: true, loader: postsLoader, Component: PostsListPage, handle: handle({ searchable: true }) },
              { path: 'new', Component: PostCreatePage, handle: handle({ crumb: 'Add post' }) },
              {
                path: ':id/edit',
                loader: postEditLoader,
                Component: PostEditPage,
                handle: handle({ crumb: 'Edit post' }),
              },
            ],
          },

          {
            path: 'customers',
            handle: handle({ crumb: 'Customers' }),
            children: [
              {
                index: true,
                loader: customersListLoader,
                Component: CustomersListPage,
                handle: handle({ searchable: true }),
              },
              {
                path: ':id',
                loader: customerDetailLoader,
                Component: CustomerDetailPage,
                handle: handle({
                  crumb: (match) =>
                    (match.loaderData as Awaited<ReturnType<typeof customerDetailLoader>> | undefined)?.customer.name ??
                    'Customer',
                }),
              },
            ],
          },

          {
            path: 'inventory',
            handle: handle({ crumb: 'Inventory' }),
            children: [
              {
                index: true,
                loader: inventoryLoader,
                Component: InventoryPage,
                handle: handle({ searchable: true }),
              },
              {
                path: 'imports',
                handle: handle({ crumb: 'Imports' }),
                children: [
                  {
                    index: true,
                    loader: importsLoader,
                    Component: ImportsListPage,
                    handle: handle({ searchable: true }),
                  },
                  {
                    path: 'new',
                    loader: importCreateLoader,
                    Component: ImportCreatePage,
                    handle: handle({ crumb: 'New import' }),
                  },
                  {
                    path: ':id',
                    loader: importDetailLoader,
                    Component: ImportDetailPage,
                    handle: handle({
                      crumb: (match) =>
                        (match.loaderData as Awaited<ReturnType<typeof importDetailLoader>> | undefined)?.stockImport
                          .supplierName ?? 'Import',
                    }),
                  },
                ],
              },
              {
                path: 'books/:id',
                loader: movementsLoader,
                Component: MovementHistoryPage,
                handle: handle({
                  crumb: (match) =>
                    (match.loaderData as Awaited<ReturnType<typeof movementsLoader>> | undefined)?.book.title ??
                    'History',
                }),
              },
            ],
          },
          {
            path: 'reviews',
            loader: reviewsLoader,
            Component: ReviewsPage,
            handle: handle({ crumb: 'Reviews', searchable: true }),
          },
          {
            path: 'promotions',
            loader: promotionsLoader,
            Component: PromotionsPage,
            handle: handle({ crumb: 'Promotions', searchable: true }),
          },
          { path: 'reports', loader: reportsLoader, Component: ReportsPage, handle: handle({ crumb: 'Reports' }) },
          {
            path: 'audit-logs',
            loader: auditLoader,
            Component: AuditLogPage,
            handle: handle({ crumb: 'Audit log', searchable: true }),
          },
          { path: 'settings', loader: settingsLoader, Component: SettingsPage, handle: handle({ crumb: 'Settings' }) },

          // URL không khớp route nào → 404
          {
            path: '*',
            loader: () => {
              throw data('Not found', { status: 404 })
            },
          },
        ],
      },
    ],
  },
]

/** Admin chạy dưới /admin của app Next; trang login là `/login?role=admin` (xem lib/http.ts). */
export const router = createBrowserRouter(routes, { basename: '/admin' })
