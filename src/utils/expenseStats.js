import { normalizeDateISO, normalizeText, roundMoney } from "./formatters.js";

/**
 * Calcula estadísticas agregadas para el Dashboard ("¿en qué gasta más el usuario?").
 */
export function computeExpenseStats(expenses = [], categoriesMap = {}) {
  let totalSpent = 0;
  let maxExpense = null;
  const byCategory = new Map();
  const byDescription = new Map();
  const byDate = new Map();

  for (const item of expenses) {
    const price = roundMoney(item.precio);
    totalSpent = roundMoney(totalSpent + price);

    if (!maxExpense || price > roundMoney(maxExpense.precio)) {
      maxExpense = item;
    }

    // Por categoría
    const catId = Number(item.categoria || item.id_categoria || 1);
    const catName = item.categoriaNombre || categoriesMap[catId]?.nombre || `Categoría #${catId}`;
    const catEntry = byCategory.get(catId) || { id: catId, name: catName, total: 0, count: 0 };
    catEntry.total = roundMoney(catEntry.total + price);
    catEntry.count += 1;
    byCategory.set(catId, catEntry);

    // Por descripción / concepto (agrupando equivalentes sin tildes/mayúsculas)
    const rawDesc = String(item.descripcion || "Sin descripción").trim();
    const descKey = normalizeText(rawDesc) || "sin descripcion";
    const descEntry = byDescription.get(descKey) || {
      key: descKey,
      name: rawDesc,
      total: 0,
      count: 0,
    };
    descEntry.total = roundMoney(descEntry.total + price);
    descEntry.count += 1;
    byDescription.set(descKey, descEntry);

    // Serie temporal por fecha
    const dateKey = normalizeDateISO(item.fecha) || "Sin fecha";
    const dateEntry = byDate.get(dateKey) || { fecha: dateKey, total: 0, count: 0 };
    dateEntry.total = roundMoney(dateEntry.total + price);
    dateEntry.count += 1;
    byDate.set(dateKey, dateEntry);
  }

  const withShare = (list) =>
    list
      .sort((a, b) => b.total - a.total)
      .map((entry) => ({
        ...entry,
        percentage: totalSpent > 0 ? roundMoney((entry.total / totalSpent) * 100) : 0,
      }));

  const topCategories = withShare(Array.from(byCategory.values()));
  const topDescriptions = withShare(Array.from(byDescription.values())).slice(0, 8);
  const timeline = Array.from(byDate.values()).sort((a, b) => a.fecha.localeCompare(b.fecha));

  const uniqueDays = byDate.size;
  const averagePerExpense = expenses.length > 0 ? roundMoney(totalSpent / expenses.length) : 0;
  const averagePerDay = uniqueDays > 0 ? roundMoney(totalSpent / uniqueDays) : 0;

  return {
    totalSpent,
    count: expenses.length,
    uniqueDays,
    averagePerExpense,
    averagePerDay,
    maxExpense,
    topCategories,
    topDescriptions,
    timeline,
  };
}
