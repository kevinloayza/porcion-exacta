import { ingredientLineCost, recipeCost, type RecipeCost, type Unit } from '../core/costing'
import type { Ingrediente } from '../screens/Ingredientes'

export type Linea =
  | { id: string; tipo: 'ingrediente'; ingredienteId: string; qty: number; unit: Unit; mermaPct: number }
  | { id: string; tipo: 'receta'; recetaId: string; porciones: number }

export interface Receta {
  id: string
  nombre: string
  porciones: number // cuántas porciones salen por tanda
  mermaTandaPct: number // % de porciones que se pierden (se rompen, recortes)
  minutos: number // tiempo de trabajo por tanda
  valorHora: number // cuánto vale tu hora
  gastos: number // gas, luz, empaque... por tanda
  lineas: Linea[]
}

export const nuevaReceta = (): Receta => ({
  id: crypto.randomUUID(),
  nombre: '',
  porciones: 0,
  mermaTandaPct: 0,
  minutos: 0,
  valorHora: 0,
  gastos: 0,
  lineas: [],
})

export interface Calculo {
  costo: RecipeCost | null
  /** Ingredientes o sub-recetas que ya no existen (se borraron). */
  faltantes: number
  error?: string
}

export function calcular(
  r: Receta,
  ingredientes: Ingrediente[],
  recetas: Receta[],
  nivel = 0,
): Calculo {
  let faltantes = 0
  const ingLineas = []
  const subCostos: number[] = []

  try {
    for (const l of r.lineas) {
      if (l.tipo === 'ingrediente') {
        const ing = ingredientes.find((i) => i.id === l.ingredienteId)
        if (!ing) {
          faltantes++
          continue
        }
        if (!(l.qty > 0)) continue // línea incompleta: aún no cuenta
        ingLineas.push({ insumo: ing, qty: l.qty, unit: l.unit, wastePct: l.mermaPct / 100 })
      } else {
        const sub = recetas.find((x) => x.id === l.recetaId)
        if (!sub || nivel >= 1) {
          faltantes++
          continue
        }
        if (!(l.porciones > 0)) continue
        const c = calcular(sub, ingredientes, recetas, nivel + 1).costo
        if (c) subCostos.push(c.unitCost * l.porciones)
      }
    }

    const costo = recipeCost({
      name: r.nombre,
      ingredients: ingLineas,
      subRecipeCosts: subCostos,
      laborMinutes: r.minutos,
      hourlyRate: r.valorHora,
      overheadPerBatch: r.gastos,
      portions: r.porciones,
      batchWastePct: r.mermaTandaPct / 100,
    })
    return { costo, faltantes }
  } catch (e) {
    return { costo: null, faltantes, error: e instanceof Error ? e.message : 'Error de cálculo' }
  }
}

// Reexportado para mostrar el costo de cada línea en pantalla.
export { ingredientLineCost }
