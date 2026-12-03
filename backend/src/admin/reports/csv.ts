/**
 * Ký tự làm Excel/LibreOffice/Sheets coi ô là công thức, ở đầu ô hoặc sau một dấu tách mà phần mềm có thể
 * dùng (`;` trên máy cài vùng Việt Nam, tab, xuống dòng). Gồm cả dạng toàn khổ (full-width).
 */
const FORMULA_START = /(^|[;\t\r\n])( *)(?=[=+\-@＝＋－＠])/g;

/** Chèn `'` trước chỗ có thể thành công thức (CSV injection): phần mềm hiển thị đúng chữ, không tính. */
function neutralize(text: string) {
  const guarded = /^[\t\r\n]/.test(text) ? `'${text}` : text;
  return guarded.replace(FORMULA_START, "$1$2'");
}

/** Chữ luôn nằm trong ngoặc kép và được khử công thức; số giữ nguyên để bảng tính cộng được. */
function cell(value: unknown) {
  if (value == null) return '';
  if (typeof value === 'number') return String(value);
  return `"${neutralize(String(value)).replace(/"/g, '""')}"`;
}

/** `headers` khai báo sẵn để file vẫn có dòng tiêu đề khi không có dữ liệu. */
export function toCsv<T extends object>(headers: readonly (keyof T & string)[], rows: readonly T[]) {
  return [headers.join(','), ...rows.map((row) => headers.map((h) => cell(row[h])).join(','))].join('\n');
}
