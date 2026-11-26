export interface AdminAccount {
  fullName: string
  email: string
}

export interface PasswordChange {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

export interface StoreSettings {
  storeName: string
  supportEmail: string
  supportPhone: string
  currency: string
  defaultLowStockThreshold: number
}
