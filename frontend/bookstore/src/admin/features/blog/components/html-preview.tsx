/** Kiểu chữ gần với trang bài viết của storefront. */
const PREVIEW_STYLE = `
  body { margin: 16px; font: 16px/1.7 Georgia, serif; color: #1d1d1b; overflow-wrap: break-word; }
  h2 { font-size: 22px; margin: 28px 0 12px; }
  h3 { font-size: 19px; margin: 24px 0 10px; }
  img { max-width: 100%; height: auto; }
  a { color: inherit; }
`

/**
 * Xem trước HTML trong iframe `sandbox=""`: không chạy script, không đọc được trang admin,
 * nên an toàn cả với nội dung chưa được backend làm sạch.
 */
export function HtmlPreview({ html }: { html: string }) {
  return (
    <iframe
      title="Article preview"
      sandbox=""
      className="h-96 w-full rounded-md border border-line bg-white"
      srcDoc={`<!doctype html><meta charset="utf-8"><style>${PREVIEW_STYLE}</style>${html}`}
    />
  )
}
