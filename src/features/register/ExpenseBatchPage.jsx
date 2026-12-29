import { useMemo, useState } from "react";
import {
  calculateBatchSummary,
  normalizeDraftExpense,
  resolveExpensePricing,
  validateExpenseInput,
} from "../../utils/expenseMath.js";
import {
  formatCurrency,
  formatDisplayDate,
  getTodayISO,
} from "../../utils/formatters.js";
import { expensesService } from "../../services/expensesService.js";
import { useToast } from "../../context/ToastContext.jsx";

function createEmptyForm() {
  return {
    fecha: getTodayISO(),
    descripcion: "",
    precio: "",
    id_categoria: "1",
    id_unidad: "1",
    cantidad_unidad: "",
    costo_unidad: "",
  };
}

export function ExpenseBatchPage({
  categories = [],
  units = [],
  categoriesMap = {},
  unitsMap = {},
  onBatchSaved,
}) {
  const { showToast } = useToast();
  const [form, setForm] = useState(createEmptyForm);
  const [showDetails, setShowDetails] = useState(false);
  const [errors, setErrors] = useState({});
  const [draftItems, setDraftItems] = useState([]);
  const [editingDraftId, setEditingDraftId] = useState(null);
  const [saving, setSaving] = useState(false);

  // Evaluación en vivo de la regla de prioridad de unidades
  const livePricing = useMemo(() => resolveExpensePricing(form), [form]);
  const summary = useMemo(() => calculateBatchSummary(draftItems), [draftItems]);

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleAddOrUpdateDraft = (e) => {
    e.preventDefault();
    console.log(form);
    const validation = validateExpenseInput(form);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    const normalized = normalizeDraftExpense(form, editingDraftId || undefined);

    if (normalized.priceAdjustedByUnits) {
      showToast(
        "Se aplicó el cálculo por unidades (costo × cantidad) sobre el precio ingresado.",
        "warning",
        5000,
      );
    }

    if (editingDraftId) {
      setDraftItems((prev) =>
        prev.map((item) => (item.draftId === editingDraftId ? normalized : item)),
      );
      setEditingDraftId(null);
      showToast("Gasto actualizado en el borrador.", "info", 2500);
    } else {
      setDraftItems((prev) => [normalized, ...prev]);
    }

    setForm((prev) => ({
      ...createEmptyForm(),
      fecha: prev.fecha || getTodayISO(),
    }));
    setErrors({});
  };

  const handleEditDraft = (item) => {
    setEditingDraftId(item.draftId);
    setForm({
      fecha: item.fecha,
      descripcion: item.descripcion,
      precio: String(item.precio),
      id_categoria: String(item.id_categoria || 1),
      id_unidad: String(item.id_unidad || 1),
      cantidad_unidad: item.cantidad_unidad != null ? String(item.cantidad_unidad) : "",
      costo_unidad: item.costo_unidad != null ? String(item.costo_unidad) : "",
    });
    if (item.cantidad_unidad || item.costo_unidad || (item.id_categoria && item.id_categoria !== 1)) {
      setShowDetails(true);
    }
    setErrors({});
  };

  const handleDeleteDraft = (draftId) => {
    setDraftItems((prev) => prev.filter((item) => item.draftId !== draftId));
    if (editingDraftId === draftId) {
      setEditingDraftId(null);
      setForm(createEmptyForm());
    }
  };

  const handleSaveAll = async (e) => {
    e.preventDefault();
    if (!draftItems.length || saving) return;
    setSaving(true);
    try {
      console.log(draftItems);
      await expensesService.createExpensesBatch(draftItems);
      showToast(
        `Se guardaron ${draftItems.length} gasto(s) por un total de ${formatCurrency(summary.grandTotal)}.`,
        "success",
      );
      setDraftItems([]);
      setEditingDraftId(null);
      setForm(createEmptyForm());
      if (typeof onBatchSaved === "function") {
        await onBatchSaved();
      }
    } catch (err) {
      showToast(err.message || "No se pudieron guardar los gastos.", "error", 5000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Registrar gastos en lote</h1>
          <p className="page-subtitle">
            Añade uno o varios gastos al borrador, edítalos antes de confirmar y guárdalos todos juntos.
          </p>
        </div>
      </div>

      {/* Formulario ágil */}
      <section className="card">
        <div className="card-header">
          <h2 className="card-title">
            {editingDraftId ? "Editando gasto del borrador" : "Nuevo gasto"}
          </h2>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setShowDetails((prev) => !prev)}
            aria-expanded={showDetails}
          >
            {showDetails
              ? "Ocultar detalle por unidad y categoría"
              : "+ Detalle por unidad y categoría"}
          </button>
        </div>

        <form className="stack-md" onSubmit={handleAddOrUpdateDraft} noValidate>
          <div className="form-grid form-grid-3">
            <div className="field">
              <label htmlFor="exp-fecha">Fecha *</label>
              <input
                id="exp-fecha"
                type="date"
                className="input"
                value={form.fecha}
                onChange={(e) => handleFieldChange("fecha", e.target.value)}
                required
              />
              {errors.fecha && <span className="field-error">{errors.fecha}</span>}
            </div>

            <div className="field">
              <label htmlFor="exp-desc">Descripción *</label>
              <input
                id="exp-desc"
                type="text"
                className="input"
                placeholder="Ej. Pechuga de pollo, pasaje, cine..."
                value={form.descripcion}
                onChange={(e) => handleFieldChange("descripcion", e.target.value)}
                required
              />
              {errors.descripcion && <span className="field-error">{errors.descripcion}</span>}
            </div>

            <div className="field">
              <label htmlFor="exp-precio">Precio total *</label>
              <input
                id="exp-precio"
                type="number"
                step="0.01"
                min="0"
                className="input"
                placeholder="0.00"
                value={form.precio}
                onChange={(e) => handleFieldChange("precio", e.target.value)}
              />
              {errors.precio && <span className="field-error">{errors.precio}</span>}
              {livePricing.usedUnitCalculation && (
                <span className="field-hint">
                  Total calculado por unidades:{" "}
                  <strong>{formatCurrency(livePricing.calculatedTotal)}</strong>
                </span>
              )}
            </div>
          </div>

          {showDetails && (
            <div
              className="form-grid form-grid-2"
              style={{
                padding: "0.9rem",
                borderRadius: "var(--radius-md)",
                background: "var(--color-surface-muted)",
              }}
            >
              <div className="field">
                <label htmlFor="exp-cat">Categoría (opcional)</label>
                <select
                  id="exp-cat"
                  className="select"
                  value={form.id_categoria}
                  onChange={(e) => handleFieldChange("id_categoria", e.target.value)}
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="exp-unit">Unidad de medida (opcional)</label>
                <select
                  id="exp-unit"
                  className="select"
                  value={form.unidad}
                  onChange={(e) => handleFieldChange("unidad", e.target.value)}
                >
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nombre} ({u.abreviatura})
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="exp-qty">Cantidad de unidades</label>
                <input
                  id="exp-qty"
                  type="number"
                  step="0.01"
                  min="0"
                  className="input"
                  placeholder="Ej. 2"
                  value={form.cantidad_unidad}
                  onChange={(e) => handleFieldChange("cantidad_unidad", e.target.value)}
                />
                {errors.cantidad_unidad && (
                  <span className="field-error">{errors.cantidad_unidad}</span>
                )}
              </div>

              <div className="field">
                <label htmlFor="exp-unit-cost">Costo por unidad</label>
                <input
                  id="exp-unit-cost"
                  type="number"
                  step="0.01"
                  min="0"
                  className="input"
                  placeholder="Ej. 5.50"
                  value={form.costo_unidad}
                  onChange={(e) => handleFieldChange("costo_unidad", e.target.value)}
                />
                {errors.costo_unidad && (
                  <span className="field-error">{errors.costo_unidad}</span>
                )}
              </div>
            </div>
          )}

          {livePricing.hasContradiction && (
            <div className="alert alert-warning" role="alert">
              <strong>Prioridad de cálculo por unidades:</strong> {livePricing.warningMessage}
            </div>
          )}

          <div className="row-wrap" style={{ justifyContent: "flex-end" }}>
            {editingDraftId && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setEditingDraftId(null);
                  setForm(createEmptyForm());
                  setErrors({});
                }}
              >
                Cancelar edición
              </button>
            )}
            <button type="submit" className="btn btn-primary">
              {editingDraftId ? "Actualizar en borrador" : "+ Añadir al borrador"}
            </button>
          </div>
        </form>
      </section>

      {/* Bandeja / borrador temporal */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Borrador pendiente ({summary.count})</h2>
            <p className="field-hint">
              Revisa, modifica o elimina tus gastos antes de enviarlos al servidor.
            </p>
          </div>
          <div className="row-wrap">
            <span className="badge badge-primary" style={{ fontSize: "0.9rem", padding: "0.35rem 0.75rem" }}>
              Total borrador: {formatCurrency(summary.grandTotal)}
            </span>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!draftItems.length || saving}
              onClick={handleSaveAll}
            >
              {saving ? "Guardando..." : "Guardar todos los gastos"}
            </button>
          </div>
        </div>

        {summary.subtotalsByDate.length > 1 && (
          <div className="row-wrap" style={{ marginBottom: "0.9rem" }}>
            {summary.subtotalsByDate.map((entry) => (
              <span key={entry.fecha} className="badge">
                {formatDisplayDate(entry.fecha)}: {formatCurrency(entry.subtotal)} ({entry.count})
              </span>
            ))}
          </div>
        )}

        {draftItems.length === 0 ? (
          <div className="empty-state">
            <h3>Tu borrador está vacío</h3>
            <p>Agrega uno o más gastos con el formulario superior para preparar tu lote.</p>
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
                    <th>Detalle unidad</th>
                    <th className="num">Precio final</th>
                    <th className="num">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {draftItems.map((item) => (
                    <tr key={item.draftId}>
                      <td>{formatDisplayDate(item.fecha)}</td>
                      <td>
                        <div>{item.descripcion}</div>
                        {item.priceAdjustedByUnits && (
                          <span className="badge badge-warning">Ajustado por unidades</span>
                        )}
                      </td>
                      <td>{categoriesMap[item.id_categoria]?.nombre || "General"}</td>
                      <td>
                        {item.cantidad_unidad && item.costo_unidad
                          ? `${item.cantidad_unidad} ${unitsMap[item.unidad]?.abreviatura || "und."} × ${formatCurrency(item.costo_unidad)}`
                          : "—"}
                      </td>
                      <td className="num" style={{ fontWeight: 700 }}>
                        {formatCurrency(item.precio)}
                      </td>
                      <td className="num">
                        <div className="row-wrap" style={{ justifyContent: "flex-end" }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleEditDraft(item)}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ color: "var(--color-danger)" }}
                            onClick={() => handleDeleteDraft(item.draftId)}
                          >
                            Eliminar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Tarjetas móvil */}
            <div className="mobile-cards-list">
              {draftItems.map((item) => (
                <article key={item.draftId} className="expense-card">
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
                  {item.priceAdjustedByUnits && (
                    <span className="badge badge-warning">Precio ajustado por unidades</span>
                  )}
                  <div className="row-wrap" style={{ justifyContent: "flex-end", marginTop: "0.25rem" }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleEditDraft(item)}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ color: "var(--color-danger)" }}
                      onClick={() => handleDeleteDraft(item.draftId)}
                    >
                      Eliminar
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
