export interface AdminAccount {
  fullName: string
  email: string
  phone: string | null
  avatarUrl: string | null
}

export interface ProfileInput {
  fullName: string
  /** null = xóa số điện thoại */
  phone: string | null
  /** Chỉ gửi khi đổi ảnh: backend kiểm tra ảnh do chính tài khoản upload. null = gỡ ảnh. */
  avatarUrl?: string | null
}

export interface PasswordChange {
  currentPassword: string
  newPassword: string
}

/** Cấu hình cửa hàng (backend: system_settings). */
export interface StoreSettings {
  shippingFee: number
  lowStockThreshold: number
  returnWindowDays: number
  bankingQrTtlMinutes: number
  refusedRestockDays: number
}
