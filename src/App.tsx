import { useState } from 'react'
import Ingredientes from './screens/Ingredientes'
import Recetas from './screens/Recetas.tsx'

const PESTANAS = [
  { id: 'ingredientes', label: '1. Ingredientes', lista: true },
  { id: 'recetas', label: '2. Recetas', lista: true },
  { id: 'precio', label: '3. Precio', lista: false },
] as const

type PestanaId = (typeof PESTANAS)[number]['id']

export default function App() {
  const [activa, setActiva] = useState<PestanaId>('ingredientes')

  return (
    <div className="min-h-screen bg-stone-50 text-stone-800">
      <header className="mx-auto max-w-2xl px-5 pt-6">
        <h1 className="text-3xl font-bold text-emerald-700">porción exacta</h1>
        <p className="text-lg text-stone-600">Sabe cuánto ganas en cada postre.</p>

        <nav className="mt-5 grid grid-cols-3 gap-2" aria-label="Pasos">
          {PESTANAS.map((p) => (
            <button
              key={p.id}
              disabled={!p.lista}
              onClick={() => setActiva(p.id)}
              className={`rounded-xl px-2 py-3 text-base font-semibold ${
                activa === p.id
                  ? 'bg-emerald-600 text-white'
                  : p.lista
                    ? 'bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-100'
                    : 'cursor-not-allowed bg-stone-100 text-stone-400'
              }`}
            >
              {p.label}
              {!p.lista && <span className="block text-xs font-normal">pronto</span>}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-2xl px-5 py-6">
        {activa === 'ingredientes' && <Ingredientes />}
        {activa === 'recetas' && <Recetas />}
      </main>
    </div>
  )
}
