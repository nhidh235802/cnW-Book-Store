export interface AdminAccount {
  fullName: string
  email: string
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
