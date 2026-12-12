/** Chữ thường, bỏ dấu tiếng Việt (kể cả đ), chỉ giữ a-z0-9 và một khoảng trắng giữa các từ. */
export function normalize(text: string) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Từ đơn (đã chuẩn hóa) có xuất hiện nguyên từ trong văn bản đã chuẩn hóa không. */
export function hasWord(normalizedText: string, word: string) {
  return ` ${normalizedText} `.includes(` ${word} `);
}
