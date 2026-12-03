import { http, type AdminProfile } from '@/admin/lib/http'

/** Id của route layout; trang con đọc hồ sơ admin qua `useRouteLoaderData(ADMIN_ROUTE_ID)` thay vì gọi lại API. */
export const ADMIN_ROUTE_ID = 'admin'

/** Loader của layout: mọi trang quản trị đều cần phiên admin. */
export async function adminLoader() {
  return { admin: await http.get<AdminProfile>('/admin/auth/me') }
}
