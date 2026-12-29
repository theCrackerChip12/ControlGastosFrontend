import { apiRequest, ApiError, MOCKS_ENABLED } from "./httpClient.js";
import { mockStore } from "./mockStore.js";
import { normalizeDateISO, roundMoney } from "../utils/formatters.js";
import { buildBatchPayload } from "../utils/expenseMath.js";

/**
 * Normaliza un registro proveniente del backend (GET /gastos) o del mock store.
 */
export function normalizeServerExpense(raw, index = 0) {
  return {
    id: raw.id_gasto ?? raw.id ?? `srv-${index}-${normalizeDateISO(raw.fecha)}`,
    fecha: normalizeDateISO(raw.fecha),
    descripcion: String(raw.descripcion ?? "").trim(),
    precio: roundMoney(raw.precio),
    id_categoria: Number(raw.id_categoria ?? raw.categoria ?? 1),
    id_unidad: raw.id_unidad ?? raw.unidad ?? (raw.cantidad_unidad ? 1 : null),
    costo_unidad:
      raw.costo_unidad !== null && raw.costo_unidad !== undefined
        ? roundMoney(raw.costo_unidad)
        : null,
    cantidad_unidad:
      raw.cantidad_unidad !== null && raw.cantidad_unidad !== undefined
        ? Number(raw.cantidad_unidad)
        : null,
    totalDia: raw.total !== undefined ? roundMoney(raw.total) : null,
  };
}

/**
 * Servicio de gastos personales.
 * Contrato backend actual:
 * - GET  /gastos
 * - POST /gastos  { registros: [...] }
 * Preparado para:
 * - PUT    /gastos/:id
 * - DELETE /gastos/:id
 */
export const expensesService = {
  async listExpenses() {
    if (MOCKS_ENABLED) {
      const db = mockStore.getDb();
      if (!db.activeUserId) {
        throw new ApiError("No autenticado.", { status: 401 });
      }
      const list = db.expensesByUser[db.activeUserId] || [];
      return list.map(normalizeServerExpense);
    }

    const response = await apiRequest("/gastos", { method: "GET" });
    const rows = Array.isArray(response?.datos) ? response.datos : [];
    return rows
      .filter((row) => row && (row.descripcion !== null || row.precio !== null))
      .map(normalizeServerExpense);
  },

  async createExpensesBatch(draftItems) {
    const payload = buildBatchPayload(draftItems);

    if (MOCKS_ENABLED) {
      const db = mockStore.getDb();
      if (!db.activeUserId) {
        throw new ApiError("No autenticado.", { status: 401 });
      }
      const list = db.expensesByUser[db.activeUserId] || [];
      const created = payload.registros.map((rec, idx) => ({
        ...rec,
        id: `mock-${Date.now()}-${idx}`,
      }));
      db.expensesByUser[db.activeUserId] = [...created, ...list];
      mockStore.saveDb(db);
      return { mensaje: "Datos almacenados correctamente" };
    }

    return apiRequest("/gastos", {
      method: "POST",
      body: payload,
    });
  },

  async updateExpense(id, updatedData) {
    if (MOCKS_ENABLED) {
      const db = mockStore.getDb();
      if (!db.activeUserId) {
        throw new ApiError("No autenticado.", { status: 401 });
      }
      const list = db.expensesByUser[db.activeUserId] || [];
      db.expensesByUser[db.activeUserId] = list.map((item) =>
        String(item.id) === String(id) ? { ...item, ...updatedData } : item,
      );
      mockStore.saveDb(db);
      return { mensaje: "Gasto actualizado correctamente" };
    }

    try {
      return await apiRequest(`/gastos/${encodeURIComponent(id)}`, {
        method: "PUT",
        body: updatedData,
      });
    } catch (error) {
      if (error.status === 404) {
        throw new ApiError(
          "La edición de gastos guardados aún no está habilitada en el servidor (PUT /gastos/:id pendiente).",
          { status: 404, code: "NOT_IMPLEMENTED" },
        );
      }
      throw error;
    }
  },

  async deleteExpense(id) {
    if (MOCKS_ENABLED) {
      const db = mockStore.getDb();
      if (!db.activeUserId) {
        throw new ApiError("No autenticado.", { status: 401 });
      }
      const list = db.expensesByUser[db.activeUserId] || [];
      db.expensesByUser[db.activeUserId] = list.filter(
        (item) => String(item.id) !== String(id),
      );
      mockStore.saveDb(db);
      return { mensaje: "Gasto eliminado correctamente" };
    }

    try {
      return await apiRequest(`/gastos/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
    } catch (error) {
      if (error.status === 404) {
        throw new ApiError(
          "La eliminación de gastos guardados aún no está habilitada en el servidor (DELETE /gastos/:id pendiente).",
          { status: 404, code: "NOT_IMPLEMENTED" },
        );
      }
      throw error;
    }
  },
};
