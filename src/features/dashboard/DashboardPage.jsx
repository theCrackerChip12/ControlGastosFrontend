import { useMemo, useState } from "react";
import { filterExpenses } from "../../utils/expenseFilters.js";
import { computeExpenseStats } from "../../utils/expenseStats.js";
import { formatCurrency, getTodayISO } from "../../utils/formatters.js";
import {
  CategoryDonutChart,
  HorizontalBarList,
  TimelineBarChart,
} from "../../components/Charts.jsx";

const PERIOD_OPTIONS = [
  { id: "day", label: "Hoy / Día" },
  { id: "week", label: "Semana" },
  { id: "month", label: "Mes" },
  { id: "year", label: "Año" },
  { id: "range", label: "Rango personalizado" },
  { id: "all", label: "Todo" },
];

export function DashboardPage({
  expenses = [],
  loading = false,
  categoriesMap = {},
  onNavigate,
  onRefresh,
}) {
  const [period, setPeriod] = useState("day");
  const [anchorDate, setAnchorDate] = useState(getTodayISO);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const filtered = useMemo(
    () => filterExpenses(expenses, { period, anchorDate, startDate, endDate }),
    [expenses, period, anchorDate, startDate, endDate],
  );

  const stats = useMemo(
    () => computeExpenseStats(filtered, categoriesMap),
    [filtered, categoriesMap],
  );

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Resumen y estadísticas</h1>
          <p className="page-subtitle">
            Descubre en qué gastas más y cómo evolucionan tus consumos personales.
          </p>
        </div>
        <div className="row-wrap">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onRefresh} disabled={loading}>
            {loading ? "Actualizando..." : "Actualizar"}
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onNavigate("register")}
          >
            + Registrar gastos
          </button>
        </div>
      </div>

      {/* Selector de periodo */}
      <section className="card">
        <div className="form-grid form-grid-3">
          <div className="field">
            <label htmlFor="dash-period">Periodo de análisis</label>
            <select
              id="dash-period"
              className="select"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            >
              {PERIOD_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {period !== "range" && period !== "all" && (
            <div className="field">
              <label htmlFor="dash-anchor">Fecha de referencia</label>
              <input
                id="dash-anchor"
                type="date"
                className="input"
                value={anchorDate}
                onChange={(e) => setAnchorDate(e.target.value)}
              />
            </div>
          )}

          {period === "range" && (
            <>
              <div className="field">
                <label htmlFor="dash-start">Fecha inicio</label>
                <input
                  id="dash-start"
                  type="date"
                  className="input"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="dash-end">Fecha fin</label>
                <input
                  id="dash-end"
                  type="date"
                  className="input"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </>
          )}
        </div>
      </section>

      {loading ? (
        <section className="card stack-sm">
          <div className="skeleton-line" style={{ width: "40%" }} />
          <div className="skeleton-line" style={{ width: "85%" }} />
          <div className="skeleton-line" style={{ width: "65%" }} />
        </section>
      ) : (
        <>
          {/* KPIs */}
          <section className="kpi-grid">
            <article className="kpi-card">
              <div className="kpi-label">Total gastado</div>
              <div className="kpi-value">{formatCurrency(stats.totalSpent)}</div>
              <div className="kpi-hint">{stats.count} gasto(s) en el periodo</div>
            </article>

            <article className="kpi-card">
              <div className="kpi-label">Promedio por día activo</div>
              <div className="kpi-value">{formatCurrency(stats.averagePerDay)}</div>
              <div className="kpi-hint">{stats.uniqueDays} día(s) con movimiento</div>
            </article>

            <article className="kpi-card">
              <div className="kpi-label">Gasto más alto</div>
              <div className="kpi-value">
                {stats.maxExpense ? formatCurrency(stats.maxExpense.precio) : formatCurrency(0)}
              </div>
              <div className="kpi-hint">
                {stats.maxExpense?.descripcion || "Sin registros"}
              </div>
            </article>
          </section>

          {/* Gráficos */}
          <div className="two-col-grid">
            <section className="card">
              <div className="card-header">
                <h2 className="card-title">Distribución por categoría</h2>
              </div>
              <CategoryDonutChart data={stats.topCategories} />
            </section>

            <section className="card">
              <div className="card-header">
                <h2 className="card-title">¿En qué gastas más? (Top conceptos)</h2>
              </div>
              <HorizontalBarList items={stats.topDescriptions} />
            </section>
          </div>

          <section className="card">
            <div className="card-header">
              <h2 className="card-title">Evolución temporal de gastos</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onNavigate("history")}
              >
                Ver historial y exportar
              </button>
            </div>
            <TimelineBarChart data={stats.timeline} />
          </section>
        </>
      )}
    </div>
  );
}
