import { useState } from 'react'
import { costPerBaseUnit, ingredientLineCost, type Unit } from '../core/costing'
import { calcular, nuevaReceta, type Linea, type Receta } from './recetas'
import { useLocalStorage } from './storage'
import type { Ingrediente } from './Ingredientes'

const ETIQ: Record<Unit, string> = { g: 'g', kg: 'kg', ml: 'ml', l: 'litros', unit: 'unidades', dozen: 'docenas' }
const COMPATIBLES = { g: ['g', 'kg'], ml: ['ml', 'l'], unit: ['unit', 'dozen'] } as const
const money = (n: number) => `S/ ${n.toFixed(2)}`

const campo =
  'w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-lg focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200'

/** Input numérico: vacío cuando vale 0, para que se vea el ejemplo. */
function Num(props: { value: number; onChange: (n: number) => void; placeholder?: string }) {
  return (
    <input
      className={campo}
      type="number"
      min="0"
      step="any"
      inputMode="decimal"
      placeholder={props.placeholder}
      value={props.value === 0 ? '' : props.value}
      onChange={(e) => props.onChange(Number(e.target.value) || 0)}
    />
  )
}

export default function Recetas() {
  const [recetas, setRecetas] = useLocalStorage<Receta[]>('pe:recetas', [])
  const [ingredientes] = useLocalStorage<Ingrediente[]>('pe:ingredientes', [])
  const [draft, setDraft] = useState<Receta | null>(null)
  const [error, setError] = useState('')

  const set = (patch: Partial<Receta>) => setDraft((d) => (d ? { ...d, ...patch } : d))
  const cambiarLinea = (id: string, fn: (l: Linea) => Linea) =>
    setDraft((d) => (d ? { ...d, lineas: d.lineas.map((l) => (l.id === id ? fn(l) : l)) } : d))

  function agregarLinea(valor: string) {
    if (!valor || !draft) return
    const [tipo, id] = [valor[0], valor.slice(2)]
    const linea: Linea =
      tipo === 'i'
        ? {
            id: crypto.randomUUID(),
            tipo: 'ingrediente',
            ingredienteId: id,
            qty: 0,
            unit: COMPATIBLES[costPerBaseUnit(ingredientes.find((x) => x.id === id)!).base][0],
            mermaPct: 0,
          }
        : { id: crypto.randomUUID(), tipo: 'receta', recetaId: id, porciones: 0 }
    set({ lineas: [...draft.lineas, linea] })
  }

  function guardar() {
    if (!draft) return
    if (!draft.nombre.trim()) return setError('Ponle un nombre a la receta.')
    if (!(draft.porciones > 0)) return setError('¿Cuántas porciones salen? Debe ser mayor a 0.')
    if (draft.mermaTandaPct >= 100) return setError('Las porciones que se pierden deben ser menos de 100 %.')
    const r = { ...draft, nombre: draft.nombre.trim() }
    setRecetas(recetas.some((x) => x.id === r.id) ? recetas.map((x) => (x.id === r.id ? r : x)) : [...recetas, r])
    setDraft(null)
    setError('')
  }

  // ---------- Vista de lista ----------
  if (!draft) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => setDraft(nuevaReceta())}
          disabled={ingredientes.length === 0}
          className="w-full rounded-xl bg-emerald-600 px-5 py-4 text-lg font-semibold text-white hover:bg-emerald-700 disabled:bg-stone-300"
        >
          + Nueva receta
        </button>
        {ingredientes.length === 0 && (
          <p className="rounded-xl bg-amber-50 px-4 py-3 text-amber-800">
            Primero agrega tus ingredientes en el paso 1.
          </p>
        )}
        <h2 className="text-xl font-bold text-stone-800">Mis recetas ({recetas.length})</h2>
        {recetas.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-stone-300 p-6 text-center text-stone-500">
            Aún no hay recetas.
          </p>
        ) : (
          <ul className="space-y-3">
            {recetas.map((r) => {
              const c = calcular(r, ingredientes, recetas)
              return (
                <li key={r.id} className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
                  <div>
                    <p className="text-lg font-semibold">{r.nombre}</p>
                    <p className="text-stone-500">Salen {r.porciones} porciones</p>
                    {c.costo && (
                      <p className="font-medium text-emerald-700">Cada porción te cuesta {money(c.costo.unitCost)}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col gap-2">
                    <button onClick={() => setDraft(r)} className="rounded-lg border border-stone-300 px-3 py-1.5 hover:bg-stone-100">
                      Editar
                    </button>
                    <button
                      onClick={() => confirm(`¿Borrar "${r.nombre}"?`) && setRecetas(recetas.filter((x) => x.id !== r.id))}
                      className="rounded-lg px-3 py-1.5 text-rose-600 hover:bg-rose-50"
                    >
                      Borrar
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    )
  }

  // ---------- Vista de edición ----------
  const calculo = calcular(draft, ingredientes, recetas)
  const subRecetas = recetas.filter((x) => x.id !== draft.id && !x.lineas.some((l) => l.tipo === 'receta'))

  return (
    <div className="space-y-5">
      <section className="rounded-2xl bg-emerald-50 p-5 ring-1 ring-emerald-200">
        {calculo.costo ? (
          <>
            <p className="text-stone-600">Cada porción te cuesta</p>
            <p className="text-4xl font-bold text-emerald-700">{money(calculo.costo.unitCost)}</p>
            <p className="mt-2 text-stone-600">
              Toda la tanda: {money(calculo.costo.batchTotal)} (ingredientes {money(calculo.costo.ingredients + calculo.costo.subRecipes)}, tu
              trabajo {money(calculo.costo.labor)}, gastos {money(calculo.costo.overhead)})
            </p>
          </>
        ) : (
          <p className="text-stone-600">Completa cuántas porciones salen para ver el costo.</p>
        )}
        {calculo.faltantes > 0 && (
          <p className="mt-2 text-amber-800">⚠ {calculo.faltantes} ingrediente(s) de esta receta ya no existen y no se están contando.</p>
        )}
      </section>

      <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <label className="block">
          <span className="mb-1 block font-medium">Nombre de la receta</span>
          <input className={campo} placeholder="Ej: Torta de chocolate" value={draft.nombre} onChange={(e) => set({ nombre: e.target.value })} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 block font-medium">¿Cuántas porciones salen?</span>
            <Num value={draft.porciones} onChange={(n) => set({ porciones: n })} placeholder="Ej: 12" />
          </label>
          <label className="block">
            <span className="mb-1 block font-medium">% que se pierde</span>
            <Num value={draft.mermaTandaPct} onChange={(n) => set({ mermaTandaPct: n })} placeholder="Ej: 5" />
          </label>
        </div>
        <p className="-mt-2 text-sm text-stone-500">Porciones que se rompen o no se pueden vender.</p>
      </section>

      <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <h3 className="text-lg font-bold">Ingredientes de la receta</h3>
        {draft.lineas.map((l) => {
          if (l.tipo === 'ingrediente') {
            const ing = ingredientes.find((x) => x.id === l.ingredienteId)
            if (!ing) return null
            const base = costPerBaseUnit(ing).base
            let costo = ''
            if (l.qty > 0) {
              try { costo = money(ingredientLineCost({ insumo: ing, qty: l.qty, unit: l.unit, wastePct: l.mermaPct / 100 })) } catch { costo = '' }
            }
            return (
              <div key={l.id} className="rounded-xl bg-stone-50 p-3">
                <div className="flex items-center justify-between">
                  <p className="font-semibold">{ing.name}</p>
                  <p className="font-semibold text-emerald-700">{costo}</p>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  <Num value={l.qty} onChange={(n) => cambiarLinea(l.id, (x) => ({ ...x, qty: n }) as Linea)} placeholder="Cantidad" />
                  <select className={campo} value={l.unit} onChange={(e) => cambiarLinea(l.id, (x) => ({ ...x, unit: e.target.value as Unit }) as Linea)}>
                    {COMPATIBLES[base].map((u) => <option key={u} value={u}>{ETIQ[u]}</option>)}
                  </select>
                  <Num value={l.mermaPct} onChange={(n) => cambiarLinea(l.id, (x) => ({ ...x, mermaPct: Math.min(n, 99) }) as Linea)} placeholder="% pierde" />
                </div>
                <button onClick={() => set({ lineas: draft.lineas.filter((x) => x.id !== l.id) })} className="mt-2 text-sm text-rose-600">Quitar</button>
              </div>
            )
          }
          const sub = recetas.find((x) => x.id === l.recetaId)
          if (!sub) return null
          return (
            <div key={l.id} className="rounded-xl bg-amber-50 p-3">
              <p className="font-semibold">{sub.nombre} <span className="font-normal text-stone-500">(receta)</span></p>
              <div className="mt-2 flex items-center gap-2">
                <div className="w-28"><Num value={l.porciones} onChange={(n) => cambiarLinea(l.id, (x) => ({ ...x, porciones: n }) as Linea)} placeholder="Cuántas" /></div>
                <span className="text-stone-600">porciones</span>
              </div>
              <button onClick={() => set({ lineas: draft.lineas.filter((x) => x.id !== l.id) })} className="mt-2 text-sm text-rose-600">Quitar</button>
            </div>
          )
        })}
        <select className={campo} value="" onChange={(e) => agregarLinea(e.target.value)}>
          <option value="">+ Agregar ingrediente…</option>
          <optgroup label="Ingredientes">
            {ingredientes.map((i) => <option key={i.id} value={`i:${i.id}`}>{i.name}</option>)}
          </optgroup>
          {subRecetas.length > 0 && (
            <optgroup label="Otras recetas (relleno, cobertura…)">
              {subRecetas.map((r) => <option key={r.id} value={`r:${r.id}`}>{r.nombre}</option>)}
            </optgroup>
          )}
        </select>
      </section>

      <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <h3 className="text-lg font-bold">Tu trabajo y gastos (opcional)</h3>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 block font-medium">Minutos de trabajo</span>
            <Num value={draft.minutos} onChange={(n) => set({ minutos: n })} placeholder="Ej: 90" />
          </label>
          <label className="block">
            <span className="mb-1 block font-medium">¿Cuánto vale tu hora? (S/)</span>
            <Num value={draft.valorHora} onChange={(n) => set({ valorHora: n })} placeholder="Ej: 8" />
          </label>
        </div>
        <label className="block">
          <span className="mb-1 block font-medium">Gas, luz, empaque… de toda la tanda (S/)</span>
          <Num value={draft.gastos} onChange={(n) => set({ gastos: n })} placeholder="Ej: 3.50" />
        </label>
      </section>

      {(error || calculo.error) && (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-rose-700">{error || calculo.error}</p>
      )}
      <div className="flex gap-3">
        <button onClick={guardar} className="flex-1 rounded-xl bg-emerald-600 px-5 py-3 text-lg font-semibold text-white hover:bg-emerald-700">Guardar receta</button>
        <button onClick={() => { setDraft(null); setError('') }} className="rounded-xl border border-stone-300 px-5 py-3 text-lg hover:bg-stone-100">Cancelar</button>
      </div>
    </div>
  )
}
