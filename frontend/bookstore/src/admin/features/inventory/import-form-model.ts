import { STOCK_LIMITS } from './constants'
import type { StockBook } from './types'

/** Một dòng đang nhập; số giữ dạng chữ như người dùng gõ. */
export interface ImportDraftLine {
  book: StockBook
  quantity: string
  unitCost: string
}

export function newLine(book: StockBook): ImportDraftLine {
  return { book, quantity: '1', unitCost: '' }
}

function isWhole(input: string, min: number, max: number) {
  const value = Number(input)
  return input.trim() !== '' && Number.isInteger(value) && value >= min && value <= max
}

export function lineErrors(line: ImportDraftLine) {
  return {
    quantity: isWhole(line.quantity, 1, STOCK_LIMITS.quantity)
      ? undefined
      : `1 to ${STOCK_LIMITS.quantity.toLocaleString('en-US')}.`,
    unitCost: isWhole(line.unitCost, 0, STOCK_LIMITS.unitCost)
      ? undefined
      : `0 to ${STOCK_LIMITS.unitCost.toLocaleString('en-US')}.`,
  }
}

export const isValidLine = (line: ImportDraftLine) => Object.values(lineErrors(line)).every((error) => !error)

/** Thành tiền; 0 khi dòng chưa hợp lệ. */
export const lineTotal = (line: ImportDraftLine) =>
  isValidLine(line) ? Number(line.quantity) * Number(line.unitCost) : 0

export const toImportItem = (line: ImportDraftLine) => ({
  bookId: line.book.id,
  quantity: Number(line.quantity),
  unitCost: Number(line.unitCost),
})
