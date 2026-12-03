import { useState } from 'react'

/**
 * Trạng thái của một dialog "editor" dùng chung cho tạo mới và chỉnh sửa
 * (Figma: "Each list opens its shared editor").
 *
 *   const editor = useEditorDialog<Category>()
 *   <Button onClick={editor.openCreate}>+ Add</Button>
 *   <Button onClick={() => editor.openEdit(row)}>Edit</Button>
 *   <CategoryEditor open={editor.isOpen} item={editor.item} onClose={editor.close} />
 */
export function useEditorDialog<T>() {
  const [state, setState] = useState<{ open: boolean; item: T | null }>({ open: false, item: null })

  return {
    isOpen: state.open,
    /** null = đang tạo mới */
    item: state.item,
    openCreate: () => setState({ open: true, item: null }),
    openEdit: (item: T) => setState({ open: true, item }),
    close: () => setState((current) => ({ ...current, open: false })),
  }
}
