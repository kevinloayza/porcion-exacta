import { describe, expect, it } from 'vitest';
import {
  costPerBaseUnit,
  ingredientLineCost,
  profitAt,
  recipeCost,
  round2,
  suggestedPrice,
  toBase,
  type Insumo,
} from './costing';

const harina: Insumo = { name: 'Harina', purchaseQty: 1, purchaseUnit: 'kg', purchasePrice: 4 };
const huevos: Insumo = { name: 'Huevos', purchaseQty: 1, purchaseUnit: 'dozen', purchasePrice: 6 };

describe('conversión de unidades', () => {
  it('convierte kg, l y docena a su base', () => {
    expect(toBase(1, 'kg')).toEqual({ qty: 1000, base: 'g' });
    expect(toBase(0.5, 'l')).toEqual({ qty: 500, base: 'ml' });
    expect(toBase(1, 'dozen')).toEqual({ qty: 12, base: 'unit' });
  });

  it('rechaza cantidades en cero o negativas', () => {
    expect(() => toBase(0, 'g')).toThrow(RangeError);
    expect(() => toBase(-1, 'g')).toThrow(RangeError);
  });

  it('calcula costo por gramo y por unidad', () => {
    expect(costPerBaseUnit(harina).cost).toBeCloseTo(0.004);
    expect(costPerBaseUnit(huevos).cost).toBeCloseTo(0.5);
  });
});

describe('costo de ingredientes', () => {
  it('250 g de harina cuestan 1.00', () => {
    expect(ingredientLineCost({ insumo: harina, qty: 250, unit: 'g' })).toBeCloseTo(1);
  });

  it('la merma encarece el ingrediente (10 % → 1/0.9)', () => {
    const cost = ingredientLineCost({ insumo: harina, qty: 250, unit: 'g', wastePct: 0.1 });
    expect(cost).toBeCloseTo(1 / 0.9);
  });

  it('no mezcla unidades incompatibles', () => {
    expect(() => ingredientLineCost({ insumo: harina, qty: 1, unit: 'ml' })).toThrow(TypeError);
  });

  it('rechaza merma de 100 % (evita división por cero)', () => {
    expect(() =>
      ingredientLineCost({ insumo: harina, qty: 1, unit: 'g', wastePct: 1 }),
    ).toThrow(RangeError);
  });
});

describe('costo de receta', () => {
  it('suma ingredientes, sub-recetas, mano de obra y overhead', () => {
    const r = recipeCost({
      name: 'Torta',
      ingredients: [
        { insumo: harina, qty: 500, unit: 'g' }, // 2.00
        { insumo: huevos, qty: 4, unit: 'unit' }, // 2.00
      ],
      subRecipeCosts: [1.5],
      laborMinutes: 60,
      hourlyRate: 3, // 3.00
      overheadPerBatch: 1.5,
      portions: 10,
      batchWastePct: 0.2,
    });
    expect(r.batchTotal).toBeCloseTo(10);
    expect(r.usablePortions).toBeCloseTo(8);
    expect(r.unitCost).toBeCloseTo(1.25);
  });

  it('exige al menos una porción', () => {
    expect(() => recipeCost({ name: 'x', ingredients: [], portions: 0 })).toThrow(RangeError);
  });
});

describe('precio y margen', () => {
  it('calcula ganancia neta con comisión porcentual y fija', () => {
    const p = profitAt(4, 2, { percent: 0.05, fixed: 0.3 });
    expect(p.commission).toBeCloseTo(0.5);
    expect(p.netProfit).toBeCloseTo(1.5);
    expect(p.margin).toBeCloseTo(0.375);
    expect(p.status).toBe('healthy');
  });

  it('marca pérdida y margen ajustado', () => {
    expect(profitAt(1.5, 2).status).toBe('loss');
    expect(profitAt(2.2, 2).status).toBe('tight');
  });

  it('el precio sugerido logra exactamente el margen objetivo', () => {
    const c = { percent: 0.05, fixed: 0.1 };
    const price = suggestedPrice(2, 0.3, c);
    expect(profitAt(price, 2, c).margin).toBeCloseTo(0.3);
    expect(round2(price)).toBeGreaterThan(2);
  });

  it('falla si comisión + margen ≥ 100 %', () => {
    expect(() => suggestedPrice(2, 0.6, { percent: 0.4 })).toThrow(RangeError);
  });
});
