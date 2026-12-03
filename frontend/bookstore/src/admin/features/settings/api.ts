import { http, session } from '@/admin/lib/http'
import type { PasswordChange, ProfileInput, StoreSettings } from './types'

interface StoreSettingsDto {
  return_window_days: number
  shipping_fee: number
  low_stock_threshold: number
  banking_qr_ttl_minutes: number
  refused_restock_days: number
}

export const settingsApi = {
  /** Hồ sơ admin lấy từ loader của layout (đã gọi /admin/auth/me), nên ở đây chỉ tải cấu hình cửa hàng. */
  async get() {
    return { store: await settingsApi.getStore() }
  },

  async getStore(): Promise<StoreSettings> {
    const dto = await http.get<StoreSettingsDto>('/admin/settings/store')
    return {
      shippingFee: dto.shipping_fee,
      lowStockThreshold: dto.low_stock_threshold,
      returnWindowDays: dto.return_window_days,
      bankingQrTtlMinutes: dto.banking_qr_ttl_minutes,
      refusedRestockDays: dto.refused_restock_days,
    }
  },

  updateProfile: (input: ProfileInput) => http.patch('/users/me', input),

  /** Backend thu hồi mọi phiên sau khi đổi → phải đăng nhập lại. */
  async changePassword({ currentPassword, newPassword }: PasswordChange) {
    await http.post('/auth/change-password', { oldPassword: currentPassword, newPassword })
    session.clear()
  },

  updateStore: (next: StoreSettings) => http.put('/admin/settings/store', next),
}

export type SettingsData = Awaited<ReturnType<typeof settingsApi.get>>
