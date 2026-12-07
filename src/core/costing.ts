/**
 * porción exacta · núcleo de costeo (funciones puras, sin I/O)
 * Todas las tasas se expresan como fracción (0.05 = 5 %).
 * En PostgreSQL usa NUMERIC para precios y cantidades; aquí se redondea solo al final.
 */

export type Unit = 'g' | 'kg' | 'ml' | 'l' | 'unit' | 'dozen';
export type BaseUnit = 'g' | 'ml' | 'unit';

const TO_BASE: Record<Unit, { base: BaseUnit; factor: number }> = {
  g: { base: 'g', factor: 1 },
  kg: { base: 'g', factor: 1000 },
  ml: { base: 'ml', factor: 1 },
  l: { base: 'ml', factor: 1000 },
  unit: { base: 'unit', factor: 1 },
  dozen: { base: 'unit', factor: 12 },
};

export const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

function assertPositive(value: number, label: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${label} debe ser un número mayor a 0`);
  }
}

function assertRate(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0 || value >= 1) {
    throw new RangeError(`${label} debe estar entre 0 y 1 (sin incluir 1)`);
  }
}

/** Convierte una cantidad a su unidad base (g, ml o unidad). */
export function toBase(qty: number, unit: Unit): { qty: number; base: BaseUnit } {
  assertPositive(qty, 'La cantidad');
  const { base, factor } = TO_BASE[unit];
  return { qty: qty * factor, base };
}

export interface Insumo {
  name: string;
  purchaseQty: number; // ej. 1
  purchaseUnit: Unit; // ej. 'kg'
  purchasePrice: number; // ej. 4.0
}

/** Costo por gramo / ml / unidad. */
export function costPerBaseUnit(insumo: Insumo): { cost: number; base: BaseUnit } {
  assertPositive(insumo.purchasePrice, 'El precio de compra');
  const { qty, base } = toBase(insumo.purchaseQty, insumo.purchaseUnit);
  return { cost: insumo.purchasePrice / qty, base };
}

export interface IngredientLine {
  insumo: Insumo;
  qty: number;
  unit: Unit;
  /** Merma del ingrediente (recortes, evaporación). 0.1 = se pierde 10 %. */
  wastePct?: number;
}

/** Costo de una línea. La merma encarece el ingrediente: costo / (1 - merma). */
export function ingredientLineCost(line: IngredientLine): number {
  const waste = line.wastePct ?? 0;
  assertRate(waste, 'La merma');
  const { cost, base } = costPerBaseUnit(line.insumo);
  const used = toBase(line.qty, line.unit);
  if (used.base !== base) {
    throw new TypeError(
      `No se puede usar "${line.insumo.name}" (${base}) en unidades de tipo ${used.base}`,
    );
  }
  return (cost * used.qty) / (1 - waste);
}

export interface Recipe {
  name: string;
  ingredients: IngredientLine[];
  /** Costo ya calculado por sub-recetas (relleno, cobertura...). */
  subRecipeCosts?: number[];
  laborMinutes?: number;
  hourlyRate?: number;
  /** Empaque, gas, electricidad, etiquetas por batch. */
  overheadPerBatch?: number;
  /** Porciones que salen por batch. */
  portions: number;
  /** Pérdida del batch completo (porciones rotas, recortes). */
  batchWastePct?: number;
}

export interface RecipeCost {
  ingredients: number;
  subRecipes: number;
  labor: number;
  overhead: number;
  batchTotal: number;
  usablePortions: number;
  unitCost: number;
}

export function recipeCost(r: Recipe): RecipeCost {
  assertPositive(r.portions, 'Las porciones');
  const batchWaste = r.batchWastePct ?? 0;
  assertRate(batchWaste, 'La merma del batch');

  const ingredients = r.ingredients.reduce((s, l) => s + ingredientLineCost(l), 0);
  const subRecipes = (r.subRecipeCosts ?? []).reduce((s, c) => s + c, 0);
  const labor = ((r.laborMinutes ?? 0) / 60) * (r.hourlyRate ?? 0);
  const overhead = r.overheadPerBatch ?? 0;

  const batchTotal = ingredients + subRecipes + labor + overhead;
  const usablePortions = r.portions * (1 - batchWaste);

  return {
    ingredients,
    subRecipes,
    labor,
    overhead,
    batchTotal,
    usablePortions,
    unitCost: batchTotal / usablePortions,
  };
}

export interface Commission {
  percent?: number; // ej. 0.0399 pasarela
  fixed?: number; // ej. 0.30 por transacción
}

export type MarginStatus = 'loss' | 'tight' | 'healthy';

export interface Profit {
  commission: number;
  netProfit: number;
  margin: number; // sobre el precio de venta
  status: MarginStatus;
}

/** Ganancia neta y margen para un precio dado. */
export function profitAt(price: number, unitCost: number, c: Commission = {}): Profit {
  assertPositive(price, 'El precio de venta');
  const commission = price * (c.percent ?? 0) + (c.fixed ?? 0);
  const netProfit = price - unitCost - commission;
  const margin = netProfit / price;
  const status: MarginStatus = margin < 0 ? 'loss' : margin < 0.15 ? 'tight' : 'healthy';
  return { commission, netProfit, margin, status };
}

/** Precio que deja el margen objetivo después de costo y comisiones. */
export function suggestedPrice(unitCost: number, targetMargin: number, c: Commission = {}): number {
  assertRate(targetMargin, 'El margen objetivo');
  const pct = c.percent ?? 0;
  const denominator = 1 - pct - targetMargin;
  if (denominator <= 0) {
    throw new RangeError('Comisión + margen objetivo suman 100 % o más: no hay precio posible');
  }
  return (unitCost + (c.fixed ?? 0)) / denominator;
}
