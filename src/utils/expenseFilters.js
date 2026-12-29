import {
  getTodayISO,
  normalizeDateISO,
  normalizeText,
  parseLocalDate,
} from "./formatters.js";

/**
 * Obtiene el rango [startISO, endISO] para un periodo dado respecto a una fecha ancla.
 * Periodos soportados: "day", "week", "month", "year", "range", "all".
 */
export function getPeriodBounds(period, anchorDateISO = getTodayISO(), customStart = "", customEnd = "") {
  if (period === "all") {
    return { start: "", end: "" };
  }

  if (period === "range") {
    const start = normalizeDateISO(customStart);
    const end = normalizeDateISO(customEnd);
    if (start && end && start > end) {
      return { start: end, end: start };
    }
    return { start, end };
  }

  const anchor = parseLocalDate(anchorDateISO) || new Date();

  if (period === "day") {
    const iso = getTodayISO(anchor);
    return { start: iso, end: iso };
  }

  if (period === "week") {
    // Semana ISO: lunes a domingo
    const dayOfWeek = anchor.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + diffToMonday);
    const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
    return { start: getTodayISO(monday), end: getTodayISO(sunday) };
  }

  if (period === "month") {
    const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    const last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
    return { start: getTodayISO(first), end: getTodayISO(last) };
  }

  if (period === "year") {
    const first = new Date(anchor.getFullYear(), 0, 1);
    const last = new Date(anchor.getFullYear(), 11, 31);
    return { start: getTodayISO(first), end: getTodayISO(last) };
  }

  return { start: "", end: "" };
}

/**
 * Filtra gastos por periodo/rango de fechas, palabras clave y categoría opcional.
 */
export function filterExpenses(
  expenses = [],
  {
    period = "month",
    anchorDate = getTodayISO(),
    startDate = "",
    endDate = "",
    keyword = "",
    categoryId = "",
  } = {},
) {
  const { start, end } = getPeriodBounds(period, anchorDate, startDate, endDate);
  const terms = normalizeText(keyword)
    .split(/\s+/)
    .filter(Boolean);
  const categoryFilter = categoryId ? Number(categoryId) : null;

  return expenses
    .filter((expense) => {
      const expenseDate = normalizeDateISO(expense.fecha);
      if (start && (!expenseDate || expenseDate < start)) return false;
      if (end && (!expenseDate || expenseDate > end)) return false;

      if (categoryFilter && Number(expense.categoria || expense.id_categoria || 1) !== categoryFilter) {
        return false;
      }

      if (terms.length > 0) {
        const haystack = normalizeText(
          `${expense.descripcion ?? ""} ${expense.categoriaNombre ?? ""} ${expenseDate}`,
        );
        const matchesAll = terms.every((term) => haystack.includes(term));
        if (!matchesAll) return false;
      }

      return true;
    })
    .sort((a, b) => normalizeDateISO(b.fecha).localeCompare(normalizeDateISO(a.fecha)));
}

/**
 * Pagina un arreglo de elementos "pantalla por pantalla".
 */
export function paginateItems(items = [], page = 1, pageSize = 10) {
  const safePageSize = Math.max(1, Number(pageSize) || 10);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const currentPage = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const startIndex = (currentPage - 1) * safePageSize;
  const endIndex = Math.min(startIndex + safePageSize, totalItems);

  return {
    items: items.slice(startIndex, endIndex),
    currentPage,
    pageSize: safePageSize,
    totalItems,
    totalPages,
    startIndex,
    endIndex,
    hasPrevious: currentPage > 1,
    hasNext: currentPage < totalPages,
  };
}
