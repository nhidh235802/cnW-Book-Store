import { reviewsApi } from './api'

export async function reviewsLoader() {
  return { reviews: await reviewsApi.list() }
}
