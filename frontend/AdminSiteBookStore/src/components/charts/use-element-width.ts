import { useLayoutEffect, useRef, useState } from 'react'

/** Theo dõi chiều rộng thực tế của một phần tử (cập nhật khi resize). */
export function useElementWidth<T extends HTMLElement>(initialWidth: number) {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(initialWidth)

  // useLayoutEffect: đo ngay trước khi trình duyệt vẽ để không bị "nháy" kích thước.
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    setWidth(element.clientWidth)
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return [ref, width] as const
}
