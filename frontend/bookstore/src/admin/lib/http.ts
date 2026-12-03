/**
 * Lớp gọi API duy nhất của app. Mọi `features/<x>/api.ts` dùng các hàm ở đây.
 *
 * - Access token chỉ nằm trong bộ nhớ (không localStorage); refresh token là cookie HttpOnly.
 * - Token hết hạn → tự refresh một lần rồi gọi lại.
 * - Mất phiên → ném redirect tới trang login (loader và useAction đều xử lý được).
 *
 * Trang login nằm ở storefront (`/login?role=admin`), ngoài basename `/admin` của router.
 */
import { redirect } from 'react-router'

/** Cùng origin: dev server (vite.config.ts) hoặc web server chuyển tiếp tới backend. */
const API_BASE = '/api/v1'

export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export interface PageMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

interface Envelope<T> {
  data: T
  meta?: PageMeta
}

export type Query = Record<string, string | number | boolean | null | undefined>

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  query?: Query
  /** Object → JSON, FormData → multipart. */
  body?: unknown
}

// ---------- Phiên đăng nhập ----------

/** Hồ sơ admin đang đăng nhập (backend: UserProfile). */
export interface AdminProfile {
  id: string
  email: string
  fullName: string
  phone: string | null
  avatarUrl: string | null
}

interface AuthResult {
  accessToken: string
  user: AdminProfile
}

let accessToken: string | null = null
let refreshing: Promise<boolean> | null = null

async function doRefresh(): Promise<boolean> {
  try {
    const { data } = await send<AuthResult>('/admin/auth/refresh', { method: 'POST' })
    accessToken = data.accessToken
    return true
  } catch (error) {
    // Mất mạng hay 5xx không có nghĩa là hết phiên → báo lỗi thay vì bắt đăng nhập lại.
    if (!(error instanceof ApiError) || error.status !== 401) throw error
    accessToken = null
    return false
  }
}

/**
 * Đổi cookie refresh lấy access token mới; false = chưa đăng nhập.
 * Refresh token chỉ dùng được một lần nên các lời gọi đồng thời (kể cả khác tab) phải xếp hàng.
 */
function refreshSession(): Promise<boolean> {
  // Promise.resolve: lib.dom của TypeScript 5 gói thêm một lớp Promise cho kết quả của callback.
  refreshing ??= Promise.resolve(navigator.locks.request('admin-session-refresh', doRefresh)).finally(() => {
    refreshing = null
  })
  return refreshing
}

export const session = {
  /** true nếu đang có phiên (tự refresh khi vừa tải lại trang). */
  async restore(): Promise<boolean> {
    return accessToken !== null || refreshSession()
  },

  async login(email: string, password: string) {
    const { data } = await send<AuthResult>('/admin/auth/login', { method: 'POST', body: { email, password } })
    accessToken = data.accessToken
  },

  /** Thu hồi phiên ở backend. Lỗi thì giữ phiên để người dùng thử lại (cookie refresh vẫn còn hiệu lực). */
  async logout() {
    await http.post('/admin/auth/logout')
    accessToken = null
  },

  /** Quên phiên ở phía trình duyệt (backend đã tự thu hồi, vd. sau khi đổi mật khẩu). */
  clear() {
    accessToken = null
  },
}

/** Trang login dùng chung của Next; `role=admin` mở sẵn tab Admin. */
export const ADMIN_LOGIN_PATH = '/login?role=admin'

/** Đăng xuất / hết phiên → tải lại trang login (xóa luôn state trong bộ nhớ). */
export function leaveToLogin() {
  // Cố ý tải lại cả trang (không dùng router của Next) để xóa access token còn trong bộ nhớ.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(ADMIN_LOGIN_PATH)
}

function redirectToLogin(): Response {
  // `pathname` đã gồm basename /admin nên quay lại đúng trang sau khi đăng nhập.
  const { origin, pathname, search } = window.location
  // URL tuyệt đối nằm ngoài basename → router tự tải lại cả trang thay vì điều hướng nội bộ.
  return redirect(`${origin}${ADMIN_LOGIN_PATH}&next=${encodeURIComponent(pathname + search)}`)
}

// ---------- Gọi API ----------

function buildUrl(path: string, query?: Query): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
  }
  const queryString = params.toString()
  return API_BASE + path + (queryString ? `?${queryString}` : '')
}

async function toApiError(response: Response): Promise<ApiError> {
  try {
    const { error } = (await response.json()) as {
      error: { code: string; message: string; details?: { field: string; message: string }[] }
    }
    // Lỗi validate: hiển thị từng chi tiết thay vì câu chung "Dữ liệu không hợp lệ".
    const details = error.details?.map((detail) => detail.message).join('. ')
    return new ApiError(response.status, error.code, details || error.message)
  } catch {
    return new ApiError(
      response.status,
      'UNKNOWN',
      `The server returned an error (${response.status}). Check that the backend is running.`,
    )
  }
}

/** Gọi một lần; ném ApiError nếu backend từ chối. */
async function call(path: string, { method = 'GET', query, body }: RequestOptions = {}): Promise<Response> {
  const headers = new Headers({ Accept: 'application/json' })
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  const isForm = body instanceof FormData
  if (body !== undefined && !isForm) headers.set('Content-Type', 'application/json')

  let response: Response
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      credentials: 'same-origin',
      body: isForm ? body : body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new Error(
      'Cannot reach the admin server. Check your connection, or that `npm run dev` is still running, then reload.',
    )
  }
  if (!response.ok) throw await toApiError(response)
  return response
}

async function send<T>(path: string, options?: RequestOptions): Promise<Envelope<T>> {
  const response = await call(path, options)
  // DELETE có thể trả 204 / thân rỗng.
  const text = await response.text()
  return (text ? JSON.parse(text) : { data: undefined }) as Envelope<T>
}

/** Chạy một lời gọi cần đăng nhập: tự refresh một lần khi token hết hạn, mất phiên thì ném redirect. */
async function withSession<T>(run: () => Promise<T>): Promise<T> {
  if (!(await session.restore())) throw redirectToLogin()
  const usedToken = accessToken
  try {
    return await run()
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
    // 403 giữa phiên = tài khoản không còn quyền admin (bị hạ quyền/khóa) → coi như hết phiên.
    if (error.status === 403) {
      accessToken = null
      throw redirectToLogin()
    }
    if (error.status !== 401) throw error
    // Request khác vừa refresh xong thì dùng luôn token mới.
    const alreadyRenewed = accessToken !== null && accessToken !== usedToken
    if (!alreadyRenewed && !(await refreshSession())) throw redirectToLogin()
    return run()
  }
}

const request = <T>(path: string, options?: RequestOptions) => withSession(() => send<T>(path, options))

/** Một trang kết quả từ danh sách phân trang của backend. */
export interface Page<T> {
  data: T[]
  meta: PageMeta
}

export const http = {
  get: async <T>(path: string, query?: Query) => (await request<T>(path, { query })).data,

  /** Một trang của danh sách (backend lọc/sắp xếp/phân trang). Dùng cho mọi bảng dữ liệu. */
  async getPage<T>(path: string, query?: Query): Promise<Page<T>> {
    const { data, meta } = await request<T[]>(path, { query })
    return { data, meta: meta ?? { page: 1, limit: data.length, total: data.length, totalPages: 1 } }
  },
  /** Tải một file (vd. CSV), không phải envelope JSON. */
  download: (path: string, query?: Query) => withSession(async () => (await call(path, { query })).blob()),
  delete: async <T = void>(path: string) => (await request<T>(path, { method: 'DELETE' })).data,
  post: async <T>(path: string, body?: unknown) => (await request<T>(path, { method: 'POST', body })).data,
  put: async <T>(path: string, body: unknown) => (await request<T>(path, { method: 'PUT', body })).data,
  patch: async <T>(path: string, body: unknown) => (await request<T>(path, { method: 'PATCH', body })).data,
}
