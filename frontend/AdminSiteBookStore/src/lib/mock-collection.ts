/**
 * "Database" giả lập trong bộ nhớ, dùng cho tới khi có backend.
 *
 * Mỗi feature tạo một collection từ dữ liệu mẫu và bọc nó trong file `api.ts`.
 * Khi nối backend thật chỉ cần sửa `api.ts` để gọi fetch, các page không đổi.
 * Dữ liệu sẽ reset khi tải lại trang.
 */

const FAKE_LATENCY_MS = 120

function wait(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, FAKE_LATENCY_MS))
}

export class NotFoundError extends Error {
  constructor(resource: string, id: string) {
    super(`${resource} "${id}" not found`)
    this.name = 'NotFoundError'
  }
}

export interface MockCollection<T extends { id: string }> {
  list(): Promise<T[]>
  get(id: string): Promise<T>
  create(item: T): Promise<T>
  update(id: string, patch: Partial<T>): Promise<T>
  /** Đọc đồng bộ – chỉ dùng nội bộ giữa các api (vd. join dữ liệu). */
  snapshot(): T[]
}

export function createMockCollection<T extends { id: string }>(resource: string, seed: T[]): MockCollection<T> {
  let items: T[] = structuredClone(seed)

  function find(id: string): T {
    const item = items.find((entry) => entry.id === id)
    if (!item) throw new NotFoundError(resource, id)
    return item
  }

  return {
    async list() {
      await wait()
      return structuredClone(items)
    },
    async get(id) {
      await wait()
      return structuredClone(find(id))
    },
    async create(item) {
      await wait()
      items = [item, ...items]
      return structuredClone(item)
    },
    async update(id, patch) {
      await wait()
      const updated = { ...find(id), ...patch }
      items = items.map((entry) => (entry.id === id ? updated : entry))
      return structuredClone(updated)
    },
    snapshot() {
      return items
    },
  }
}

/** Sinh id kế tiếp theo tiền tố: nextId("BK-", ["BK-001"]) → "BK-002" */
export function nextId(prefix: string, existingIds: string[]): string {
  const numbers = existingIds
    .filter((id) => id.startsWith(prefix))
    .map((id) => Number.parseInt(id.slice(prefix.length), 10))
    .filter(Number.isFinite)
  const next = (numbers.length ? Math.max(...numbers) : 0) + 1
  return `${prefix}${String(next).padStart(3, '0')}`
}
