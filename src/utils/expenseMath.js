import { normalizeDateISO, roundMoney } from "./formatters.js";

/**
 * Parsea un valor numérico opcional. Retorna null si está vacío.
 */
function parseOptionalNumber(value) {
  if (value === "" || value === null || value === undefined) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : NaN;
}

/**
 * Regla de negocio obligatoria #1 (AGENTS.md):
 * - Si se ingresan costo_unidad y cantidad_unidad válidos (> 0),
 *   se calcula total = costo_unidad * cantidad_unidad.
 * - Si existe contradicción con el precio ingresado, SIEMPRE prevalece
 *   el cálculo por unidades y se devuelve un aviso claro para el usuario.
 */
export function resolveExpensePricing({ precio, costo_unidad, cantidad_unidad }) {
  const parsedPrice = parseOptionalNumber(precio);
  const parsedUnitCost = parseOptionalNumber(costo_unidad);
  const parsedUnitQty = parseOptionalNumber(cantidad_unidad);

  const hasUnitCost = parsedUnitCost !== null && !Number.isNaN(parsedUnitCost) && parsedUnitCost > 0;
  const hasUnitQty = parsedUnitQty !== null && !Number.isNaN(parsedUnitQty) && parsedUnitQty > 0;

  if (hasUnitCost && hasUnitQty) {
    const calculatedTotal = roundMoney(parsedUnitCost * parsedUnitQty);
    const hasExplicitPrice =
      parsedPrice !== null && !Number.isNaN(parsedPrice) && parsedPrice > 0;
    const hasContradiction =
      hasExplicitPrice && Math.abs(roundMoney(parsedPrice) - calculatedTotal) > 0.009;

    return {
      finalPrice: calculatedTotal,
      calculatedTotal,
      usedUnitCalculation: true,
      hasContradiction,
      warningMessage: hasContradiction
        ? `El precio ingresado (${roundMoney(parsedPrice).toFixed(2)}) no coincide con el cálculo por unidades (${parsedUnitQty} × ${roundMoney(parsedUnitCost).toFixed(2)} = ${calculatedTotal.toFixed(2)}). Prevalece el cálculo por unidades.`
        : "",
    };
  }

  const safePrice =
    parsedPrice !== null && !Number.isNaN(parsedPrice) ? roundMoney(parsedPrice) : 0;

  return {
    finalPrice: safePrice,
    calculatedTotal: null,
    usedUnitCalculation: false,
    hasContradiction: false,
    warningMessage: "",
  };
}

/**
 * Valida un gasto individual antes de añadirlo al borrador o enviarlo al backend.
 */
export function validateExpenseInput(input) {
  const errors = {};
  const fecha = normalizeDateISO(input.fecha);
  const descripcion = String(input.descripcion ?? "").trim();

  if (!fecha) {
    errors.fecha = "La fecha es obligatoria (formato YYYY-MM-DD).";
  }

  if (!descripcion) {
    errors.descripcion = "La descripción del gasto es obligatoria.";
  } else if (descripcion.length > 255) {
    errors.descripcion = "La descripción no puede superar los 255 caracteres.";
  }

  const parsedUnitCost = parseOptionalNumber(input.costo_unidad);
  const parsedUnitQty = parseOptionalNumber(input.cantidad_unidad);
  const hasAnyUnitField = parsedUnitCost !== null || parsedUnitQty !== null;

  if (hasAnyUnitField) {
    if (parsedUnitCost === null || Number.isNaN(parsedUnitCost) || parsedUnitCost <= 0) {
      errors.costo_unidad = "Ingresa un costo por unidad mayor a 0.";
    }
    if (parsedUnitQty === null || Number.isNaN(parsedUnitQty) || parsedUnitQty <= 0) {
      errors.cantidad_unidad = "Ingresa una cantidad mayor a 0.";
    }
  }

  const pricing = resolveExpensePricing(input);
  if (!pricing.finalPrice || pricing.finalPrice <= 0) {
    errors.precio = "El precio debe ser mayor a 0.";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    pricing,
  };
}

/**
 * Construye un ítem normalizado para el borrador y listo para enviarse al backend.
 */
export function normalizeDraftExpense(input, id) {
  const pricing = resolveExpensePricing(input);
  const parsedUnitCost = parseOptionalNumber(input.costo_unidad);
  const parsedUnitQty = parseOptionalNumber(input.cantidad_unidad);
  const hasUnits =
    parsedUnitCost !== null &&
    parsedUnitQty !== null &&
    parsedUnitCost > 0 &&
    parsedUnitQty > 0;

  return {
    draftId: id || `draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    fecha: normalizeDateISO(input.fecha),
    descripcion: String(input.descripcion ?? "").trim(),
    precio: pricing.finalPrice,
    id_categoria: Number(input.categoria) || 1,
    id_unidad: hasUnits ? Number(input.unidad) || 1 : null,
    costo_unidad: hasUnits ? roundMoney(parsedUnitCost) : null,
    cantidad_unidad: hasUnits ? parsedUnitQty : null,
    priceAdjustedByUnits: pricing.hasContradiction,
    adjustmentNote: pricing.warningMessage,
  };
}

/**
 * Calcula el total acumulado del lote de borrador y subtotales agrupados por fecha.
 */
export function calculateBatchSummary(items = []) {
  let grandTotal = 0;
  const byDateMap = new Map();

  for (const item of items) {
    const price = roundMoney(item.precio);
    grandTotal = roundMoney(grandTotal + price);
    const fecha = normalizeDateISO(item.fecha) || "Sin fecha";
    const current = byDateMap.get(fecha) || { fecha, subtotal: 0, count: 0 };
    current.subtotal = roundMoney(current.subtotal + price);
    current.count += 1;
    byDateMap.set(fecha, current);
  }

  const subtotalsByDate = Array.from(byDateMap.values()).sort((a, b) =>
    b.fecha.localeCompare(a.fecha),
  );

  return {
    count: items.length,
    grandTotal,
    subtotalsByDate,
  };
}

/**
 * Transforma los ítems del borrador al contrato exacto esperado por POST /gastos.
 */
export function buildBatchPayload(draftItems = []) {
  return {
    registros: draftItems.map((item) => {
      const record = {
        fecha: normalizeDateISO(item.fecha),
        descripcion: String(item.descripcion ?? "").trim(),
        precio: roundMoney(item.precio),
        id_categoria: Number(item.id_categoria) || 1,
      };
      if (item.costo_unidad && item.cantidad_unidad) {
        record.costo_unidad = roundMoney(item.costo_unidad);
        record.cantidad_unidad = Number(item.cantidad_unidad);
        record.id_unidad = Number(item.id_unidad) || 1;
      }
      return record;
    }),
  };
}
