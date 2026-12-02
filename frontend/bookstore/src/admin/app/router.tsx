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

import { OrdersListPage } from '@/admin/features/orders/pages/orders-list-page'
import { OrderDetailPage } from '@/admin/features/orders/pages/order-detail-page'
import { orderDetailLoader, ordersListLoader } from '@/admin/features/orders/loaders'

import { CustomersListPage } from '@/admin/features/customers/pages/customers-list-page'
import { CustomerDetailPage } from '@/admin/features/customers/pages/customer-detail-page'
import { customerDetailLoader, customersListLoader } from '@/admin/features/customers/loaders'

import { InventoryPage } from '@/admin/features/inventory/pages/inventory-page'
import { inventoryLoader } from '@/admin/features/inventory/loaders'
import { ReviewsPage } from '@/admin/features/reviews/pages/reviews-page'
import { reviewsLoader } from '@/admin/features/reviews/loaders'
import { PromotionsPage } from '@/admin/features/promotions/pages/promotions-page'
import { promotionsLoader } from '@/admin/features/promotions/loaders'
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
            loader: inventoryLoader,
            Component: InventoryPage,
            handle: handle({ crumb: 'Inventory', searchable: true }),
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
