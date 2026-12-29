import { useMemo, useState } from "react";
import {
  filterExpenses,
  getPeriodBounds,
  paginateItems,
} from "../../utils/expenseFilters.js";
import {
  formatCurrency,
  formatDisplayDate,
  getTodayISO,
  roundMoney,
} from "../../utils/formatters.js";
import {
  exportExpensesToExcel,
  exportExpensesToPdf,
} from "../../utils/exporters.js";
import { expensesService } from "../../services/expensesService.js";
import { Pagination } from "../../components/Pagination.jsx";
import { ConfirmModal } from "../../components/ConfirmModal.jsx";
import { useToast } from "../../context/ToastContext.jsx";

export function ExpenseHistoryPage({
  expenses = [],
  loading = false,
  categories = [],
  categoriesMap = {},
  unitsMap = {},
  userName = "",
  onExpensesChanged,
}) {
  const { showToast } = useToast();

  const [period, setPeriod] = useState("day");
  const [anchorDate, setAnchorDate] = useState(getTodayISO);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [keyword, setKeyword] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    return filterExpenses(expenses, {
      period,
      anchorDate,
      startDate,
      endDate,
      keyword,
      categoryId,
    });
  }, [expenses, period, anchorDate, startDate, endDate, keyword, categoryId]);

  const totalFiltered = useMemo(
    () => filtered.reduce((acc, item) => roundMoney(acc + roundMoney(item.precio)), 0),
    [filtered],
  );

  const paginated = useMemo(
    () => paginateItems(filtered, page, pageSize),
    [filtered, page, pageSize],
  );

  const activeBounds = useMemo(
    () => getPeriodBounds(period, anchorDate, startDate, endDate),
    [period, anchorDate, startDate, endDate],
  );

  const resetPage = () => setPage(1);

  const handleExportExcel = () => {
    if (!filtered.length) {
      showToast("No hay gastos en el filtro actual para exportar.", "warning");
      return;
    }
    exportExpensesToExcel(filtered, {
      startDate: activeBounds.start,
      endDate: activeBounds.end,
      categoriesMap,
      unitsMap,
    });
    showToast("Reporte Excel (.xlsx) descargado.", "success");
  };

  const handleExportPdf = () => {
    if (!filtered.length) {
      showToast("No hay gastos en el filtro actual para exportar.", "warning");
      return;
    }
    exportExpensesToPdf(filtered, {
      startDate: activeBounds.start,
      endDate: activeBounds.end,
      userName,
      categoriesMap,
      unitsMap,
    });
    showToast("Reporte PDF (.pdf) descargado.", "success");
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await expensesService.deleteExpense(deleteTarget.id);
      showToast("Gasto eliminado correctamente.", "success");
      setDeleteTarget(null);
      if (typeof onExpensesChanged === "function") {
        await onExpensesChanged();
      }
    } catch (err) {
      showToast(err.message || "No se pudo eliminar el gasto.", "warning", 5000);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Historial, búsqueda y exportación</h1>
          <p className="page-subtitle">
            Filtra tus gastos por periodo o palabras clave y exporta reportes en Excel o PDF.
          </p>
        </div>
        <div className="row-wrap">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleExportExcel}
            disabled={!filtered.length}
          >
            Exportar Excel (.xlsx)
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleExportPdf}
            disabled={!filtered.length}
          >
            Exportar PDF (.pdf)
          </button>
        </div>
      </div>

      {/* Filtros */}
      <section className="card stack-md">
        <div className="form-grid form-grid-3">
          <div className="field">
            <label htmlFor="hist-search">Buscar por palabra clave</label>
            <input
              id="hist-search"
              type="search"
              className="input"
              placeholder='Ej. "carne", "pollo", "cine", "pasaje"...'
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                resetPage();
              }}
            />
          </div>

          <div className="field">
            <label htmlFor="hist-period">Agrupación / Periodo</label>
            <select
              id="hist-period"
              className="select"
              value={period}
              onChange={(e) => {
                setPeriod(e.target.value);
                resetPage();
              }}
            >
              <option value="all">Todos los gastos</option>
              <option value="day">Día</option>
              <option value="week">Semana</option>
              <option value="month">Mes</option>
              <option value="year">Año</option>
              <option value="range">Rango de fechas específico</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="hist-cat">Categoría</label>
            <select
              id="hist-cat"
              className="select"
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                resetPage();
              }}
            >
              <option value="">Todas las categorías</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.nombre}
                </option>
              ))}
            </select>
          </div>
        </div>

        {period !== "all" && period !== "range" && (
          <div className="form-grid form-grid-3">
            <div className="field">
              <label htmlFor="hist-anchor">Fecha de referencia</label>
              <input
                id="hist-anchor"
                type="date"
                className="input"
                value={anchorDate}
                onChange={(e) => {
                  setAnchorDate(e.target.value);
                  resetPage();
                }}
              />
            </div>
          </div>
        )}

        {period === "range" && (
          <div className="form-grid form-grid-3">
            <div className="field">
              <label htmlFor="hist-start">Desde</label>
              <input
                id="hist-start"
                type="date"
                className="input"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  resetPage();
                }}
              />
            </div>
            <div className="field">
              <label htmlFor="hist-end">Hasta</label>
              <input
                id="hist-end"
                type="date"
                className="input"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  resetPage();
                }}
              />
            </div>
          </div>
        )}

        <div className="row-wrap" style={{ justifyContent: "space-between" }}>
          <div className="row-wrap">
            <span className="badge badge-primary">
              Total filtrado: {formatCurrency(totalFiltered)}
            </span>
            <span className="badge">{filtered.length} registro(s)</span>
          </div>

          <div className="row-wrap">
            <label htmlFor="hist-pagesize" className="field-hint">
              Por página:
            </label>
            <select
              id="hist-pagesize"
              className="select"
              style={{ width: "auto", padding: "0.3rem 0.55rem" }}
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
            >
              <option value={5}>5</option>
              <option value={8}>8</option>
              <option value={15}>15</option>
              <option value={25}>25</option>
            </select>
          </div>
        </div>
      </section>

      {/* Listado paginado */}
      <section className="card">
        {loading ? (
          <div className="stack-sm">
            <div className="skeleton-line" />
            <div className="skeleton-line" />
            <div className="skeleton-line" />
          </div>
        ) : paginated.items.length === 0 ? (
          <div className="empty-state">
            <h3>No se encontraron gastos</h3>
            <p>Ajusta los filtros de fecha o palabras clave, o registra nuevos gastos.</p>
          </div>
        ) : (
          <>
            {/* Tabla escritorio */}
            <div className="desktop-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Descripción</th>
                    <th>Categoría</th>
                    <th>Desglose unidad</th>
                    <th className="num">Precio</th>
                    <th className="num">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.items.map((item) => (
                    <tr key={item.id}>
                      <td>{formatDisplayDate(item.fecha)}</td>
                      <td>{item.descripcion}</td>
                      <td>
                        <span className="badge">
                          {categoriesMap[item.id_categoria]?.nombre || "General"}
                        </span>
                      </td>
                      <td>
                        {item.cantidad_unidad && item.costo_unidad
                          ? `${item.cantidad_unidad} ${unitsMap[item.unidad]?.abreviatura || "und."} × ${formatCurrency(item.costo_unidad)}`
                          : "—"}
                      </td>
                      <td className="num" style={{ fontWeight: 700 }}>
                        {formatCurrency(item.precio)}
                      </td>
                      <td className="num">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ color: "var(--color-danger)" }}
                          onClick={() => setDeleteTarget(item)}
                        >
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Tarjetas móvil */}
            <div className="mobile-cards-list">
              {paginated.items.map((item) => (
                <article key={item.id} className="expense-card">
                  <div className="expense-card-top">
                    <div>
                      <strong>{item.descripcion}</strong>
                      <div className="field-hint">
                        {formatDisplayDate(item.fecha)} ·{" "}
                        {categoriesMap[item.id_categoria]?.nombre || "General"}
                      </div>
                    </div>
                    <span className="expense-price">{formatCurrency(item.precio)}</span>
                  </div>
                  {item.cantidad_unidad && item.costo_unidad && (
                    <div className="field-hint">
                      {item.cantidad_unidad} {unitsMap[item.unidad]?.abreviatura || "und."} ×{" "}
                      {formatCurrency(item.costo_unidad)}
                    </div>
                  )}
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ color: "var(--color-danger)" }}
                      onClick={() => setDeleteTarget(item)}
                    >
                      Eliminar
                    </button>
                  </div>
                </article>
              ))}
            </div>

            <Pagination
              currentPage={paginated.currentPage}
              totalPages={paginated.totalPages}
              totalItems={paginated.totalItems}
              startIndex={paginated.startIndex}
              endIndex={paginated.endIndex}
              onPageChange={setPage}
            />
          </>
        )}
      </section>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Eliminar gasto"
        message={
          deleteTarget
            ? `¿Deseas eliminar "${deleteTarget.descripcion}" (${formatCurrency(deleteTarget.precio)})?`
            : ""
        }
        confirmLabel="Sí, eliminar"
        danger
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
