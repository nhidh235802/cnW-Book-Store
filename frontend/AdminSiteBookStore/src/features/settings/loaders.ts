import { settingsApi } from './api'

export async function settingsLoader() {
  return settingsApi.get()
}
