/** Ảnh minh chứng khách gửi (trả hàng, khiếu nại); bấm để mở bản đầy đủ ở tab mới. */
export function EvidencePhotos({ urls, missing }: { urls: readonly string[]; missing: number }) {
  return (
    <>
      {urls.length > 0 && (
        <ul aria-label="Evidence photos" className="flex flex-wrap gap-2">
          {urls.map((url, index) => (
            <li key={url}>
              <a href={url} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element -- signed URL ngắn hạn, kích thước không biết trước */}
                <img
                  src={url}
                  alt={`Evidence photo ${index + 1}`}
                  className="size-28 rounded-md border border-line object-cover"
                />
              </a>
            </li>
          ))}
        </ul>
      )}
      {missing > 0 && <p className="text-xs text-danger-fg">{missing} photo(s) could not be loaded from storage.</p>}
    </>
  )
}
