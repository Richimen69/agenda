/**
 * Debounce genérico para inputs de búsqueda
 */
export function debounce(fn, delay = 300) {
  let timeoutId;
  return (...args) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
}

// Departamentos visibles para quien no es LEADS_ADMIN (debe coincidir con el backend)
export const AUX_DEPARTMENTS = ["NUEVOS", "SEMINUEVOS", "DIGITAL"];

export const VENTA_AUTO_LOCK_DEPARTMENTS = [
  "SERVICIO",
  "REFACCIONES",
  "DIGITAL",
];

// ------------------------------------------------------------------ fechas

const pad = (n) => String(n).padStart(2, "0");

/** ISO/Date -> "YYYY-MM-DD" en hora local (para <input type="date">) */
export function toInputDate(value) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "YYYY-MM-DD" -> ISO a mediodía local (evita que la zona horaria mueva el día) */
export function fromInputDate(str) {
  if (!str) return null;
  const [y, m, d] = String(str).split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d, 12, 0, 0).toISOString();
}

export const todayInputDate = () => toInputDate(new Date());

export function formatDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function formatCurrency(value) {
  const num = Number(value);
  if (Number.isNaN(num)) return "$0.00";
  return num.toLocaleString("es-MX", { style: "currency", currency: "MXN" });
}

// ------------------------------------------------------------------ CSV

/** Evita inyección de fórmulas al abrir el CSV en Excel (=, +, -, @) */
const csvCell = (value) => {
  let str = String(value ?? "");
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(str)) str = `'${str}`;
  return `"${str.replace(/"/g, '""')}"`;
};

export function downloadCSV(headers, rows, filename) {
  const csv = [headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const yesNo = (v) => (v ? "SÍ" : "NO");

const EXPORT_COLUMNS = [
  ["date", "Fecha", formatDate],
  ["fullName", "Nombre"],
  ["phone", "Teléfono"],
  ["source", "Origen"],
  ["department", "Área"],
  ["agent", "Responsable"],
  ["interest", "Interés"],
  ["assignment", "Asignación"],
  ["contactMethod", "Medio de contacto"],
  ["status", "Estado"],
  ["contactState", "Fase"],
  ["branch", "Sucursal"],
  ["firstContactTime", "Tiempo de contacto"],
  ["hasAppointment", "Cita", yesNo],
  ["showedUp", "Show", yesNo],
  ["hasQuote", "Cotización", yesNo],
  ["amount", "Monto Generado"],
  ["isReturning", "Reingreso", yesNo],
  ["lastReturnedAt", "Fecha reingreso", (v) => (v ? formatDate(v) : "")],
  ["isHighlighted", "Destacado", yesNo],
  ["isTrash", "Basura", yesNo],
];

/** Exporta leads con columnas fijas y encabezados en español (sin comentarios ni objetos anidados) */
export function exportLeadsToCSV(leads, filename = "leads.csv") {
  if (!leads?.length) return;
  const headers = EXPORT_COLUMNS.map(([, label]) => label);
  const rows = leads.map((lead) =>
    EXPORT_COLUMNS.map(([key, , format]) =>
      format ? format(lead[key]) : lead[key],
    ),
  );
  downloadCSV(headers, rows, filename);
}

// ------------------------------------------------------------------ UI

export function globalLeadFilter(row, columnId, filterValue) {
  const search = String(filterValue ?? "").toLowerCase();
  const { fullName, phone, source, agent } = row.original;
  return [fullName, phone, source, agent]
    .filter(Boolean)
    .some((field) => String(field).toLowerCase().includes(search));
}

export const BADGE_COLOR_MAP = {
  // Áreas
  NUEVOS: "bg-purple-50 text-purple-600",
  SEMINUEVOS: "bg-indigo-50 text-indigo-600",
  SERVICIO: "bg-green-50 text-green-600",
  OPERADOR: "bg-orange-50 text-orange-600",
  REFACCIONES: "bg-amber-50 text-amber-700",
  DIGITAL: "bg-blue-50 text-blue-600",
  // Estados
  NUEVO: "bg-purple-50 text-purple-600",
  ASIGNADO: "bg-teal-50 text-teal-600",
  ATENDIDO: "bg-green-50 text-green-600",
  AGENDADO: "bg-blue-50 text-blue-600",
  PERDIDO: "bg-orange-50 text-orange-600",
};

export function getBadgeColor(value) {
  return BADGE_COLOR_MAP[value] || "bg-gray-100 text-gray-600";
}

/** Color de fila por prioridad: venta > basura > destacado > cita > reingreso */
export function getRowClass(lead) {
  if (lead.amount > 0) return "bg-green-50 hover:bg-green-100";
  if (lead.isTrash) return "bg-red-100 hover:bg-red-200 text-gray-500";
  if (lead.isHighlighted) return "bg-purple-50 hover:bg-purple-100";
  if (lead.hasAppointment) return "bg-yellow-50 hover:bg-yellow-100";
  if (lead.isReturning) return "bg-orange-50/60 hover:bg-orange-50";
  return "bg-white hover:bg-gray-50/80";
}
