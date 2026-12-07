import { useEffect, useState } from 'react'

/** Como useState, pero guarda el valor en el navegador (sobrevive al cerrar la página). */
export function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      return raw ? (JSON.parse(raw) as T) : initial
    } catch {
      return initial
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Si el navegador bloquea el guardado, la app sigue funcionando sin persistir.
    }
  }, [key, value])

  return [value, setValue] as const
}
