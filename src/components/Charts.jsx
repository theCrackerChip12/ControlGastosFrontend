import { formatCurrency, formatDisplayDate } from "../utils/formatters.js";

const PALETTE = [
  "#0f766e",
  "#0284c7",
  "#d97706",
  "#7c3aed",
  "#e11d48",
  "#16a34a",
  "#475569",
  "#ea580c",
];

/**
 * Gráfico de dona SVG nativo para distribución por categorías.
 */
export function CategoryDonutChart({ data = [] }) {
  if (!data.length) {
    return <p className="field-hint">Sin datos suficientes para graficar.</p>;
  }

  const total = data.reduce((sum, d) => sum + d.total, 0);
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  let accumulated = 0;

  return (
    <div className="row-wrap" style={{ gap: "1.25rem", alignItems: "center" }}>
      <svg
        width="160"
        height="160"
        viewBox="0 0 160 160"
        role="img"
        aria-label="Distribución de gastos por categoría"
      >
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="22"
        />
        {data.map((item, idx) => {
          const share = total > 0 ? item.total / total : 0;
          const segmentLength = share * circumference;
          const offset = circumference - accumulated;
          accumulated += segmentLength;
          return (
            <circle
              key={item.id ?? item.name}
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke={PALETTE[idx % PALETTE.length]}
              strokeWidth="22"
              strokeDasharray={`${segmentLength} ${circumference - segmentLength}`}
              strokeDashoffset={offset}
              transform="rotate(-90 80 80)"
            />
          );
        })}
        <text
          x="80"
          y="77"
          textAnchor="middle"
          fontSize="11"
          fill="#64748b"
          fontWeight="600"
        >
          Total
        </text>
        <text
          x="80"
          y="95"
          textAnchor="middle"
          fontSize="13"
          fill="#0f172a"
          fontWeight="800"
        >
          {formatCurrency(total)}
        </text>
      </svg>

      <div className="stack-sm" style={{ flex: 1, minWidth: "180px" }}>
        {data.slice(0, 6).map((item, idx) => (
          <div
            key={item.id ?? item.name}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.5rem",
              fontSize: "0.85rem",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: "50%",
                  background: PALETTE[idx % PALETTE.length],
                  display: "inline-block",
                  flexShrink: 0,
                }}
              />
              <span>{item.name}</span>
            </span>
            <strong>
              {formatCurrency(item.total)} ({item.percentage}%)
            </strong>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Barras horizontales nativas para Top conceptos / descripciones.
 */
export function HorizontalBarList({ items = [] }) {
  if (!items.length) {
    return <p className="field-hint">Sin gastos registrados en el periodo seleccionado.</p>;
  }

  const maxVal = Math.max(...items.map((i) => i.total), 1);

  return (
    <div className="stack-sm">
      {items.map((item, idx) => (
        <div key={item.key ?? item.name} className="bar-row">
          <div className="bar-row-head">
            <span>
              <strong>{item.name}</strong>{" "}
              <span className="field-hint">({item.count})</span>
            </span>
            <span style={{ fontVariantNumeric: "tabular-nums", fontWeight: 700 }}>
              {formatCurrency(item.total)}
            </span>
          </div>
          <div className="bar-track">
            <div
              className="bar-fill"
              style={{
                width: `${Math.max(4, (item.total / maxVal) * 100)}%`,
                background: PALETTE[idx % PALETTE.length],
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Gráfico de barras verticales SVG nativo para evolución temporal por fecha.
 */
export function TimelineBarChart({ data = [] }) {
  if (!data.length) {
    return <p className="field-hint">Sin datos temporales para el periodo seleccionado.</p>;
  }

  const visible = data.slice(-14);
  const maxVal = Math.max(...visible.map((d) => d.total), 1);
  const chartHeight = 150;
  const barWidth = 28;
  const gap = 14;
  const svgWidth = Math.max(320, visible.length * (barWidth + gap) + 24);

  return (
    <div style={{ overflowX: "auto" }}>
      <svg
        width="100%"
        height={chartHeight + 48}
        viewBox={`0 0 ${svgWidth} ${chartHeight + 48}`}
        role="img"
        aria-label="Evolución de gastos por fecha"
      >
        <line
          x1="12"
          y1={chartHeight}
          x2={svgWidth - 12}
          y2={chartHeight}
          stroke="#cbd5e1"
          strokeWidth="1"
        />
        {visible.map((point, idx) => {
          const h = Math.max(6, (point.total / maxVal) * (chartHeight - 24));
          const x = 16 + idx * (barWidth + gap);
          const y = chartHeight - h;
          const shortDate = point.fecha.slice(5);
          return (
            <g key={point.fecha}>
              <title>
                {`${formatDisplayDate(point.fecha)}: ${formatCurrency(point.total)} (${point.count} gastos)`}
              </title>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={h}
                rx="5"
                fill="#0f766e"
              />
              <text
                x={x + barWidth / 2}
                y={y - 5}
                textAnchor="middle"
                fontSize="9.5"
                fill="#334155"
                fontWeight="600"
              >
                {point.total.toFixed(0)}
              </text>
              <text
                x={x + barWidth / 2}
                y={chartHeight + 18}
                textAnchor="middle"
                fontSize="9.5"
                fill="#64748b"
              >
                {shortDate}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
