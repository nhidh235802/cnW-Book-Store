import type { AdminAccount, PasswordChange, StoreSettings } from './types'

const wait = () => new Promise((resolve) => setTimeout(resolve, 120))

// Mock – sẽ thay bằng API thật (GET/PUT /admin/me, /admin/store-settings).
let account: AdminAccount = { fullName: 'Ngô Thanh Ngân', email: 'admin@bookstore.com' }
let store: StoreSettings = {
  storeName: 'Bookstore',
  supportEmail: 'support@bookstore.com',
  supportPhone: '+1 555 010 2000',
  currency: 'USD',
  defaultLowStockThreshold: 10,
}

export const MIN_PASSWORD_LENGTH = 8

export const settingsApi = {
  async get() {
    await wait()
    return { account: { ...account }, store: { ...store } }
  },

  async updateAccount(next: AdminAccount, password: PasswordChange | null) {
    await wait()
    if (password && password.currentPassword.length === 0) {
      throw new Error('Enter your current password to set a new one.')
    }
    account = { ...next }
    return account
  },

  async updateStore(next: StoreSettings) {
    await wait()
    store = { ...next }
    return store
  },
}

export type SettingsData = Awaited<ReturnType<typeof settingsApi.get>>
