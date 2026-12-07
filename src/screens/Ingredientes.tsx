import { useState } from 'react'
import { costPerBaseUnit, type Insumo, type Unit } from '../core/costing'
import { useLocalStorage } from './storage'

export type Ingrediente = Insumo & { id: string }

const UNIDADES: { value: Unit; label: string }[] = [
  { value: 'kg', label: 'kilos (kg)' },
  { value: 'g', label: 'gramos (g)' },
  { value: 'l', label: 'litros (l)' },
  { value: 'ml', label: 'mililitros (ml)' },
  { value: 'unit', label: 'unidades' },
  { value: 'dozen', label: 'docenas' },
]

/** Texto fácil de entender: cuánto cuesta el kilo, el litro o la unidad. */
function costoLegible(i: Insumo): string {
  const { cost, base } = costPerBaseUnit(i)
  if (base === 'unit') return `S/ ${cost.toFixed(2)} por unidad`
  return `S/ ${(cost * 1000).toFixed(2)} por ${base === 'g' ? 'kilo' : 'litro'}`
}

const VACIO = { name: '', purchaseQty: '', purchaseUnit: 'kg' as Unit, purchasePrice: '' }

export default function Ingredientes() {
  const [lista, setLista] = useLocalStorage<Ingrediente[]>('pe:ingredientes', [])
  const [form, setForm] = useState(VACIO)
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [error, setError] = useState('')

  function guardar() {
    const qty = Number(form.purchaseQty.replace(',', '.'))
    const price = Number(form.purchasePrice.replace(',', '.'))
    if (!form.name.trim()) return setError('Escribe el nombre del ingrediente.')
    if (!(qty > 0)) return setError('¿Cuánto trae el paquete? Debe ser mayor a 0.')
    if (!(price > 0)) return setError('¿Cuánto pagaste? Debe ser mayor a 0.')

    const item: Ingrediente = {
      id: editandoId ?? crypto.randomUUID(),
      name: form.name.trim(),
      purchaseQty: qty,
      purchaseUnit: form.purchaseUnit,
      purchasePrice: price,
    }
    setLista(editandoId ? lista.map((i) => (i.id === editandoId ? item : i)) : [...lista, item])
    cancelar()
  }

  function editar(i: Ingrediente) {
    setEditandoId(i.id)
    setForm({
      name: i.name,
      purchaseQty: String(i.purchaseQty),
      purchaseUnit: i.purchaseUnit,
      purchasePrice: String(i.purchasePrice),
    })
    setError('')
  }

  function cancelar() {
    setEditandoId(null)
    setForm(VACIO)
    setError('')
  }

  function borrar(i: Ingrediente) {
    if (confirm(`¿Borrar "${i.name}"?`)) setLista(lista.filter((x) => x.id !== i.id))
  }

  const campo =
    'w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-lg focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200'

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <h2 className="text-xl font-bold text-stone-800">
          {editandoId ? 'Editar ingrediente' : 'Agregar ingrediente'}
        </h2>
        <p className="mt-1 text-stone-500">Anota lo que compraste y cuánto pagaste por ello.</p>

        <div className="mt-4 space-y-4">
          <label className="block">
            <span className="mb-1 block font-medium text-stone-700">¿Qué ingrediente es?</span>
            <input
              className={campo}
              placeholder="Ej: Harina"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block font-medium text-stone-700">¿Cuánto trae?</span>
              <input
                className={campo}
                inputMode="decimal"
                placeholder="Ej: 1"
                value={form.purchaseQty}
                onChange={(e) => setForm({ ...form, purchaseQty: e.target.value })}
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-medium text-stone-700">En</span>
              <select
                className={campo}
                value={form.purchaseUnit}
                onChange={(e) => setForm({ ...form, purchaseUnit: e.target.value as Unit })}
              >
                {UNIDADES.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block font-medium text-stone-700">¿Cuánto pagaste? (S/)</span>
            <input
              className={campo}
              inputMode="decimal"
              placeholder="Ej: 4.00"
              value={form.purchasePrice}
              onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
            />
          </label>

          {error && (
            <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-rose-700">
              {error}
            </p>
          )}

          <div className="flex gap-3">
            <button
              onClick={guardar}
              className="flex-1 rounded-xl bg-emerald-600 px-5 py-3 text-lg font-semibold text-white hover:bg-emerald-700"
            >
              {editandoId ? 'Guardar cambios' : 'Agregar'}
            </button>
            {editandoId && (
              <button
                onClick={cancelar}
                className="rounded-xl border border-stone-300 px-5 py-3 text-lg text-stone-700 hover:bg-stone-100"
              >
                Cancelar
              </button>
            )}
          </div>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-bold text-stone-800">Mis ingredientes ({lista.length})</h2>
        {lista.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-stone-300 p-6 text-center text-stone-500">
            Aún no hay ingredientes. Agrega el primero arriba.
          </p>
        ) : (
          <ul className="space-y-3">
            {lista.map((i) => (
              <li
                key={i.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
              >
                <div>
                  <p className="text-lg font-semibold text-stone-800">{i.name}</p>
                  <p className="text-stone-500">
                    {i.purchaseQty} {UNIDADES.find((u) => u.value === i.purchaseUnit)?.label} · S/{' '}
                    {i.purchasePrice.toFixed(2)}
                  </p>
                  <p className="font-medium text-emerald-700">{costoLegible(i)}</p>
                </div>
                <div className="flex shrink-0 flex-col gap-2">
                  <button
                    onClick={() => editar(i)}
                    className="rounded-lg border border-stone-300 px-3 py-1.5 text-stone-700 hover:bg-stone-100"
                  >
                    Editar
                  </button>
                  <button
                    onClick={() => borrar(i)}
                    className="rounded-lg px-3 py-1.5 text-rose-600 hover:bg-rose-50"
                  >
                    Borrar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
