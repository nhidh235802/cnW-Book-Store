import { http, type AdminProfile } from '@/admin/lib/http'

/** Loader của layout: mọi trang quản trị đều cần phiên admin. */
export async function adminLoader() {
  return { admin: await http.get<AdminProfile>('/admin/auth/me') }
}
