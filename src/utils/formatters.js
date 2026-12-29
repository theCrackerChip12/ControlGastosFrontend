const DEFAULT_LOCALE =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_LOCALE) || "es-ES";
const DEFAULT_CURRENCY =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_CURRENCY) || "BOB";

/**
 * Redondea un número financiero a 2 decimales evitando imprecisiones IEEE 754.
 */
export function roundMoney(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

/**
 * Formatea un monto monetario para mostrar en la interfaz.
 */
export function formatCurrency(amount, currency = DEFAULT_CURRENCY, locale = DEFAULT_LOCALE) {
  const safe = roundMoney(amount);
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safe);
  } catch {
    return `$${safe.toFixed(2)}`;
  }
}

/**
 * Devuelve la fecha actual en formato YYYY-MM-DD usando la zona horaria local.
 */
export function getTodayISO(referenceDate = new Date()) {
  const year = referenceDate.getFullYear();
  const month = String(referenceDate.getMonth() + 1).padStart(2, "0");
  const day = String(referenceDate.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Normaliza distintos formatos de fecha (Date, ISO string con hora, YYYY-MM-DD) a YYYY-MM-DD.
 */
export function normalizeDateISO(value) {
  if (!value) return "";
  if (typeof value === "string") {
    const match = value.trim().match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return getTodayISO(date);
}

/**
 * Convierte YYYY-MM-DD a objeto Date en hora local (evita desfase de día por UTC).
 */
export function parseLocalDate(isoDate) {
  const clean = normalizeDateISO(isoDate);
  if (!clean) return null;
  const [year, month, day] = clean.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/**
 * Formatea una fecha YYYY-MM-DD en formato legible localizado (ej. "28 dic 2026").
 */
export function formatDisplayDate(isoDate, locale = DEFAULT_LOCALE) {
  const date = parseLocalDate(isoDate);
  if (!date) return isoDate || "—";
  try {
    return new Intl.DateTimeFormat(locale, {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(date);
  } catch {
    return normalizeDateISO(isoDate);
  }
}

/**
 * Normaliza texto para comparaciones sin distinción de mayúsculas ni tildes.
 */
export function normalizeText(text) {
  return String(text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
