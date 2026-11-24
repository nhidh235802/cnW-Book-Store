import { useState } from 'react'

/**
 * State cho form dạng object, kèm hàm `field(name)` trả về
 * { value, onChange } để gắn thẳng vào <Input>/<Select>/<Textarea>.
 *
 *   const form = useFormState({ name: '', status: 'active' })
 *   <Input {...form.field('name')} />
 */
export function useFormState<T extends Record<string, string>>(initial: T) {
  const [values, setValues] = useState<T>(initial)

  function setValue<K extends keyof T>(name: K, value: T[K]) {
    setValues((current) => ({ ...current, [name]: value }))
  }

  function field<K extends keyof T>(name: K) {
    return {
      name: String(name),
      value: values[name],
      onChange: (event: { target: { value: string } }) => setValue(name, event.target.value as T[K]),
    }
  }

  return { values, setValue, setValues, field, reset: () => setValues(initial) }
}
