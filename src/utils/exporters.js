import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  formatCurrency,
  formatDisplayDate,
  getTodayISO,
  normalizeDateISO,
  roundMoney,
} from "./formatters.js";

function buildPeriodLabel(startDate, endDate) {
  if (startDate && endDate) {
    return `${formatDisplayDate(startDate)} al ${formatDisplayDate(endDate)}`;
  }
  if (startDate) return `Desde ${formatDisplayDate(startDate)}`;
  if (endDate) return `Hasta ${formatDisplayDate(endDate)}`;
  return "Todos los registros";
}

function buildFileSlug(startDate, endDate) {
  const from = normalizeDateISO(startDate) || "inicio";
  const to = normalizeDateISO(endDate) || getTodayISO();
  return `controlGastos_${from}_a_${to}`;
}

/**
 * Exporta los gastos filtrados a un archivo Excel (.xlsx).
 */
export function exportExpensesToExcel(
  expenses = [],
  { startDate = "", endDate = "", categoriesMap = {}, unitsMap = {} } = {},
) {
  const total = expenses.reduce((acc, item) => roundMoney(acc + roundMoney(item.precio)), 0);

  const rows = expenses.map((item) => {
    const catId = Number(item.categoria || item.id_categoria || 1);
    const unitId = Number(item.unidad || item.id_unidad || 1);
    return {
      Fecha: normalizeDateISO(item.fecha),
      Descripción: item.descripcion || "",
      Categoría: item.categoriaNombre || categoriesMap[catId]?.nombre || "General",
      Cantidad: item.cantidad_unidad ?? "",
      Unidad: item.cantidad_unidad ? item.unidadNombre || unitsMap[unitId]?.nombre || "Unidad" : "",
      "Costo Unitario": item.costo_unidad != null ? roundMoney(item.costo_unidad) : "",
      "Precio Total": roundMoney(item.precio),
    };
  });

  rows.push({
    Fecha: "",
    Descripción: "TOTAL GENERAL",
    Categoría: buildPeriodLabel(startDate, endDate),
    Cantidad: "",
    Unidad: "",
    "Costo Unitario": "",
    "Precio Total": total,
  });

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet["!cols"] = [
    { wch: 14 },
    { wch: 36 },
    { wch: 18 },
    { wch: 12 },
    { wch: 14 },
    { wch: 16 },
    { wch: 16 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Gastos");
  XLSX.writeFile(workbook, `${buildFileSlug(startDate, endDate)}.xlsx`);
}

/**
 * Exporta los gastos filtrados a un archivo PDF (.pdf) con tabla formateada, rango y total.
 */
export function exportExpensesToPdf(
  expenses = [],
  { startDate = "", endDate = "", userName = "", categoriesMap = {}, unitsMap = {} } = {},
) {
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const total = expenses.reduce((acc, item) => roundMoney(acc + roundMoney(item.precio)), 0);
  const periodLabel = buildPeriodLabel(startDate, endDate);

  // Encabezado
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text("Reporte de Gastos Personales — controlGastos", 40, 48);

  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`Periodo: ${periodLabel}`, 40, 68);
  if (userName) {
    doc.text(`Usuario: ${userName}`, 40, 82);
  }
  doc.text(`Generado el: ${formatDisplayDate(getTodayISO())} | Registros: ${expenses.length}`, 40, userName ? 96 : 82);

  const tableRows = expenses.map((item) => {
    const catId = Number(item.categoria || item.id_categoria || 1);
    const unitId = Number(item.unidad || item.id_unidad || 1);
    const unitDetail =
      item.cantidad_unidad && item.costo_unidad
        ? `${item.cantidad_unidad} ${unitsMap[unitId]?.nombre || "und."} × ${formatCurrency(item.costo_unidad)}`
        : "—";

    return [
      normalizeDateISO(item.fecha),
      item.descripcion || "",
      item.categoriaNombre || categoriesMap[catId]?.nombre || "General",
      unitDetail,
      formatCurrency(item.precio),
    ];
  });

  autoTable(doc, {
    startY: userName ? 112 : 98,
    head: [["Fecha", "Descripción", "Categoría", "Detalle por unidad", "Precio"]],
    body: tableRows,
    foot: [["", "", "", "TOTAL GENERAL", formatCurrency(total)]],
    styles: {
      fontSize: 9,
      cellPadding: 6,
      textColor: [15, 23, 42],
    },
    headStyles: {
      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: "bold",
    },
    columnStyles: {
      0: { cellWidth: 72 },
      4: { halign: "right", cellWidth: 82 },
    },
  });

  doc.save(`${buildFileSlug(startDate, endDate)}.pdf`);
}
