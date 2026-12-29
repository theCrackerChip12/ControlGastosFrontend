import { apiRequest, ApiError, MOCKS_ENABLED } from "./httpClient.js";
import {
  formatCurrency,
  formatDisplayDate,
  normalizeDateISO,
  normalizeText,
  roundMoney,
} from "../utils/formatters.js";
import { computeExpenseStats } from "../utils/expenseStats.js";

const MONTHS_ES = {
  enero: "01",
  febrero: "02",
  marzo: "03",
  abril: "04",
  mayo: "05",
  junio: "06",
  julio: "07",
  agosto: "08",
  septiembre: "09",
  setiembre: "09",
  octubre: "10",
  noviembre: "11",
  diciembre: "12",
};

const STOP_WORDS = new Set([
  "cuanto",
  "gaste",
  "gasto",
  "gastos",
  "en",
  "el",
  "la",
  "los",
  "las",
  "de",
  "del",
  "un",
  "una",
  "mi",
  "mis",
  "que",
  "cual",
  "cuales",
  "mas",
  "total",
  "este",
  "esta",
  "mes",
  "ano",
  "hoy",
  "ayer",
  "por",
  "para",
  "con",
  "sobre",
  "dime",
  "muestrame",
  "fue",
  "fueron",
]);

/**
 * Motor local de respaldo para responder preguntas en lenguaje natural
 * estrictamente sobre los gastos del usuario autenticado.
 */
function buildLocalFinancialAnswer(question, userExpenses = [], categoriesMap = {}) {
  if (!userExpenses.length) {
    return "Aún no tienes gastos registrados en tu cuenta para consultar. Agrega tus primeros gastos y vuelve a preguntarme.";
  }

  const normalized = normalizeText(question);
  let filtered = [...userExpenses];
  let scopeDescription = "todos tus gastos registrados";

  // Detectar fecha exacta YYYY-MM-DD
  const isoMatch = normalized.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    filtered = filtered.filter((e) => normalizeDateISO(e.fecha) === isoMatch[1]);
    scopeDescription = `el ${formatDisplayDate(isoMatch[1])}`;
  } else {
    // Detectar "25 de diciembre"
    const dayMonthMatch = normalized.match(
      /\b(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\b/,
    );
    if (dayMonthMatch) {
      const dd = String(dayMonthMatch[1]).padStart(2, "0");
      const mm = MONTHS_ES[dayMonthMatch[2]];
      filtered = filtered.filter((e) => {
        const iso = normalizeDateISO(e.fecha);
        return iso.endsWith(`-${mm}-${dd}`);
      });
      scopeDescription = `el ${Number(dd)} de ${dayMonthMatch[2]}`;
    } else {
      // Detectar solo nombre de mes
      for (const [monthName, mm] of Object.entries(MONTHS_ES)) {
        if (normalized.includes(monthName)) {
          filtered = filtered.filter((e) => normalizeDateISO(e.fecha).slice(5, 7) === mm);
          scopeDescription = `el mes de ${monthName}`;
          break;
        }
      }
    }
  }

  // Pregunta por mayor gasto / en qué gasto más
  if (
    normalized.includes("en que gasto mas") ||
    normalized.includes("mayor gasto") ||
    normalized.includes("categoria") ||
    normalized.includes("top")
  ) {
    const stats = computeExpenseStats(filtered, categoriesMap);
    if (!stats.count) {
      return `No encontré gastos en tu cuenta para ${scopeDescription}.`;
    }
    const topCat = stats.topCategories[0];
    const topDesc = stats.topDescriptions[0];
    return `En ${scopeDescription} acumulaste ${formatCurrency(stats.totalSpent)} en ${stats.count} registros. Tu categoría con mayor gasto es "${topCat?.name}" (${formatCurrency(topCat?.total)} · ${topCat?.percentage}%), y el concepto principal es "${topDesc?.name}" (${formatCurrency(topDesc?.total)}).`;
  }

  // Extraer palabras clave significativas de la pregunta
  const keywords = normalized
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w) && !MONTHS_ES[w] && !/^\d+$/.test(w));

  if (keywords.length > 0) {
    const matched = filtered.filter((item) => {
      const text = normalizeText(
        `${item.descripcion} ${categoriesMap[item.categoria]?.nombre || ""}`,
      );
      return keywords.some((kw) => text.includes(kw));
    });

    const total = matched.reduce((acc, item) => roundMoney(acc + roundMoney(item.precio)), 0);
    if (matched.length === 0) {
      return `No encontré gastos relacionados con "${keywords.join(", ")}" en ${scopeDescription} dentro de tu cuenta.`;
    }
    const examples = matched
      .slice(0, 3)
      .map((e) => `${e.descripcion} (${formatDisplayDate(e.fecha)}: ${formatCurrency(e.precio)})`)
      .join(", ");
    return `En ${scopeDescription} gastaste ${formatCurrency(total)} en ${matched.length} registro(s) relacionados con "${keywords.join(", ")}": ${examples}.`;
  }

  const total = filtered.reduce((acc, item) => roundMoney(acc + roundMoney(item.precio)), 0);
  return `El total registrado en tu cuenta para ${scopeDescription} es de ${formatCurrency(total)} distribuidos en ${filtered.length} gasto(s).`;
}

export const chatbotService = {
  /**
   * Envía una consulta al chatbot financiero personal respetando el rate limit (2 req/min).
   */
  async sendQuestion({ question, rateLimiter, userExpenses = [], categoriesMap = {} }) {
    const cleanQuestion = String(question ?? "").trim();
    if (!cleanQuestion) {
      throw new ApiError("Escribe una pregunta sobre tus gastos.", { status: 400 });
    }

    if (rateLimiter && !rateLimiter.canSend()) {
      const secs = Math.ceil(rateLimiter.getRemainingCooldownMs() / 1000);
      throw new ApiError(
        `Límite alcanzado (máx. 2 consultas por minuto). Espera ${secs}s para volver a preguntar.`,
        { status: 429, code: "RATE_LIMITED" },
      );
    }

    if (rateLimiter) {
      rateLimiter.recordRequest();
    }

    if (MOCKS_ENABLED) {
      await new Promise((r) => setTimeout(r, 350));
      return {
        respuesta: buildLocalFinancialAnswer(cleanQuestion, userExpenses, categoriesMap),
        source: "local-mock",
      };
    }

    try {
      const data = await apiRequest("/chatbot", {
        method: "POST",
        body: { pregunta: cleanQuestion },
      });
      return {
        respuesta: data?.respuesta || data?.mensaje || "Sin respuesta del asistente.",
        source: "backend",
      };
    } catch (error) {
      if (error.status === 429 && rateLimiter) {
        rateLimiter.forceCooldown();
        throw error;
      }
      if (error.status === 404 || error.status === 501) {
        return {
          respuesta: `${buildLocalFinancialAnswer(cleanQuestion, userExpenses, categoriesMap)}\n\n(Modo análisis local: el endpoint /chatbot aún no está activo en el servidor.)`,
          source: "local-fallback",
        };
      }
      throw error;
    }
  },
};
