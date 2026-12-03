/** Lưu một file đã tải về (qua `http.download`) xuống máy người dùng. */
export function saveFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  // Chờ trình duyệt nhận lệnh tải rồi mới thu hồi URL.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
