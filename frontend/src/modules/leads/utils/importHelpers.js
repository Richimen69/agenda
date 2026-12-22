import Papa from "papaparse";
import * as XLSX from "xlsx";
import {
  normalizeDepartment,
  normalizeBranch,
  normalizeStatus,
  normalizeAssignment,
  normalizeFloat,
  normalizeSource,
  normalizeContactMethod,
  normalizeFase,
} from "./enumMappers";
import { toInputDate, todayInputDate } from "./leadsHelpers";

// ------------------------------------------------------------------ normalizadores

/**
 * Solo dígitos, últimos 10 (quita lada 52 / 521). Igual que en el backend.
 */
export function normalizePhone(value) {
  const digits = String(value ?? "").replace(/\D/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
}

/** Fecha local a mediodía; null si el día no existe (ej. 31/02) */
const localNoonISO = (y, m, d) => {
  const date = new Date(y, m - 1, d, 12, 0, 0);
  if (
    date.getFullYear() !== y ||
    date.getMonth() !== m - 1 ||
    date.getDate() !== d
  ) {
    return null;
  }
  return date.toISOString();
};

const SLASH_DATE = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?:[\sT]|$)/;

/**
 * Decide si una columna de fechas en texto viene como DD/MM o MM/DD revisando todos sus valores:
 * si algún primer número es > 12 es DD/MM; si algún segundo número es > 12 es MM/DD.
 * Si nada lo distingue se asume DD/MM (formato México).
 */
export function detectDateOrder(values) {
  let dmy = false;
  let mdy = false;
  for (const value of values) {
    if (value instanceof Date) continue;
    const match = String(value ?? "").trim().match(SLASH_DATE);
    if (!match) continue;
    if (+match[1] > 12) dmy = true;
    if (+match[2] > 12) mdy = true;
  }
  return mdy && !dmy ? "MDY" : "DMY";
}

/**
 * Acepta: Date, número de serie de Excel, YYYY-MM-DD, DD/MM/YYYY, DD/MM/YY (con o sin hora).
 * order = "DMY" | "MDY" para fechas con diagonales (ver detectDateOrder).
 * Siempre devuelve el día a mediodía local para que la zona horaria no lo recorra.
 */
export function normalizeDate(value, order = "DMY") {
  if (value === null || value === undefined || value === "") return null;

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return localNoonISO(value.getFullYear(), value.getMonth() + 1, value.getDate());
  }

  const str = String(value).trim();
  if (!str) return null;

  // Número de serie de Excel (ej. 46206)
  if (/^\d+(\.\d+)?$/.test(str)) {
    const serial = Number(str);
    if (serial > 20000 && serial < 80000) {
      const utc = new Date(Date.UTC(1899, 11, 30) + Math.floor(serial) * 86400000);
      return localNoonISO(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate());
    }
    return null;
  }

  // YYYY-MM-DD (lo que entrega XLSX con dateNF) o YYYY/MM/DD
  let match = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (match) return localNoonISO(+match[1], +match[2], +match[3]);

  // DD/MM/YYYY (México) o MM/DD/YYYY (Excel en inglés), con año de 2 o 4 dígitos
  match = str.match(SLASH_DATE);
  if (match) {
    let year = +match[3];
    if (year < 100) year += 2000;
    const [day, month] = order === "MDY" ? [+match[2], +match[1]] : [+match[1], +match[2]];
    return localNoonISO(year, month, day);
  }

  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return localNoonISO(parsed.getFullYear(), parsed.getMonth() + 1, parsed.getDate());
  }
  return null;
}

/** SI / SÍ / S / TRUE / 1 / REINGRESO -> true */
export function normalizeBoolean(value) {
  const v = String(value ?? "").trim().toUpperCase();
  return ["SI", "SÍ", "S", "TRUE", "1", "X", "REINGRESO"].includes(v);
}

// ------------------------------------------------------------------ campos

/**
 * Campos que el sistema entiende.
 * - aliases: nombres de columna comunes para el auto-mapeo (sin importar acentos/mayúsculas)
 * - warnIfUnparsed: si la celda trae algo y el resultado es null, se marca advertencia
 */
export const LEAD_FIELDS = [
  {
    key: "fullName",
    label: "Nombre completo",
    required: true,
    aliases: ["nombre", "cliente", "nombre del cliente", "prospecto"],
  },
  {
    key: "phone",
    label: "Teléfono",
    required: true,
    transform: normalizePhone,
    aliases: ["telefono", "tel", "celular", "numero", "whatsapp", "movil"],
  },
  {
    key: "date",
    label: "Fecha",
    transform: normalizeDate,
    warnIfUnparsed: true,
    aliases: ["fecha del lead", "fecha de ingreso", "fecha contacto"],
  },
  {
    key: "source",
    label: "Origen",
    required: true,
    transform: normalizeSource,
    aliases: ["campana", "fuente", "origen del lead"],
  },
  { key: "department", label: "Área", enumMap: normalizeDepartment, aliases: ["area", "departamento"] },
  { key: "agent", label: "Responsable", aliases: ["agente"] },
  { key: "interest", label: "Interés", aliases: ["interes", "vehiculo", "modelo", "unidad"] },
  { key: "status", label: "Estado", enumMap: normalizeStatus, aliases: ["estatus"] },
  {
    key: "contactMethod",
    label: "Medio de contacto",
    enumMap: normalizeContactMethod,
    aliases: ["medio", "canal", "medio contacto"],
  },
  {
    key: "firstContactTime",
    label: "Tiempo de contacto",
    transform: normalizeFloat,
    warnIfUnparsed: true,
    aliases: ["t. contacto", "t contacto", "tiempo", "tiempo de primer contacto"],
  },
  {
    key: "assignment",
    label: "Asignación",
    transform: normalizeAssignment,
    aliases: ["asignacion", "asesor", "asignado a"],
  },
  { key: "contactState", label: "Fase", enumMap: normalizeFase, aliases: ["fase contacto"] },
  { key: "branch", label: "Sucursal", enumMap: normalizeBranch, aliases: ["agencia"] },
  { key: "hasAppointment", label: "Cita", transform: normalizeBoolean },
  { key: "showedUp", label: "Show", transform: normalizeBoolean, aliases: ["asistio"] },
  {
    key: "hasQuote",
    label: "Cotización",
    transform: normalizeBoolean,
    aliases: ["cotizacion", "cotiz.", "cotiz"],
  },
  {
    key: "amount",
    label: "Monto Generado",
    transform: normalizeFloat,
    warnIfUnparsed: true,
    aliases: ["monto", "importe", "venta $", "$"],
  },
  { key: "isReturning", label: "Reingreso", transform: normalizeBoolean },

  // Campos especiales: no son columnas de Lead, generan un LeadComment al importar
  {
    key: "initialComment",
    label: "Comentarios (CRM)",
    isComment: true,
    aliases: ["comentarios", "comentario", "notas", "observaciones"],
    buildComment: (raw) => {
      const text = String(raw ?? "").trim();
      return text ? { text, type: "USER_NOTE" } : null;
    },
  },
  {
    key: "followUpNote",
    label: "Motivo",
    isComment: true,
    buildComment: (raw) => {
      const text = String(raw ?? "").trim();
      return text ? { text: `Motivo: ${text}`, type: "USER_NOTE" } : null;
    },
  },
  {
    key: "ventaFlag",
    label: "Venta (marcador)",
    isComment: true,
    aliases: ["venta"],
    buildComment: (raw) => {
      if (!normalizeBoolean(raw)) return null;
      return {
        text: "Marcado como VENTA en el archivo de origen — captura el Monto Generado manualmente para que se refleje en los KPIs.",
        type: "USER_NOTE",
      };
    },
  },
];

const LEAD_DATA_KEYS = LEAD_FIELDS.filter((f) => !f.isComment).map((f) => f.key);

// ------------------------------------------------------------------ mapeo de columnas

const normalizeHeader = (value) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** Sugiere { campo: columna } comparando key, etiqueta y alias. Cada columna se usa una sola vez. */
export function autoMapColumns(headers) {
  const mapping = {};
  const used = new Set();
  LEAD_FIELDS.forEach((field) => {
    const candidates = [field.key, field.label, ...(field.aliases || [])].map(
      normalizeHeader,
    );
    const match = headers.find(
      (h) => !used.has(h) && candidates.includes(normalizeHeader(h)),
    );
    if (match) {
      mapping[field.key] = match;
      used.add(match);
    }
  });
  return mapping;
}

const cellToText = (value) =>
  value instanceof Date
    ? value.toLocaleDateString("es-MX", { day: "2-digit", month: "2-digit", year: "numeric" })
    : String(value ?? "").trim();

/** Primeros valores no vacíos de una columna, para mostrar ejemplos en el mapeo */
export function getSampleValues(rows, header, count = 2) {
  if (!header) return [];
  const samples = [];
  for (const row of rows) {
    const v = cellToText(row[header]);
    if (v) samples.push(v.length > 28 ? `${v.slice(0, 28)}…` : v);
    if (samples.length >= count) break;
  }
  return samples;
}

/**
 * Aplica { campoDestino: columnaOrigen } a las filas crudas.
 * Devuelve [{ data, warnings, rowNumber }] sin filas fantasma.
 */
export function applyColumnMapping(rows, mapping) {
  // El orden día/mes se decide una vez para toda la columna de fecha
  const dateOrder = mapping.date
    ? detectDateOrder(rows.map((r) => r[mapping.date]))
    : "DMY";

  return rows
    .map((row) => {
      const data = {};
      const warnings = [];
      const comments = [];

      LEAD_FIELDS.forEach((field) => {
        const sourceColumn = mapping[field.key];
        if (!sourceColumn) return;
        const raw = row[sourceColumn];
        const hasRaw = raw instanceof Date || String(raw ?? "").trim() !== "";

        if (field.isComment) {
          const comment = field.buildComment(raw);
          if (comment) comments.push(comment);
          return;
        }

        if (field.enumMap) {
          const result = field.enumMap(raw);
          if (result.value !== undefined) data[field.key] = result.value;
          if (result.wasUnmapped) {
            warnings.push(
              result.value === undefined
                ? `${field.label}: "${result.original}" no se reconoció, se deja vacío`
                : `${field.label}: "${result.original}" no se reconoció, se usó "${result.value}"`,
            );
          }
          return;
        }

        let value;
        if (field.key === "date") value = normalizeDate(raw, dateOrder);
        else if (field.transform) value = field.transform(raw);
        else value = cellToText(raw);
        data[field.key] = value;

        if (field.warnIfUnparsed && hasRaw && (value === null || value === undefined)) {
          warnings.push(`${field.label}: "${raw}" no se reconoció, se deja vacío`);
        }
      });

      data.comments = comments;
      return { data, warnings, rowNumber: row.__row };
    })
    .filter((entry) => !isGhostRow(entry.data));
}

/** Filas sin nombre Y sin teléfono (columnas rellenadas de más) */
export function isGhostRow(data) {
  return !String(data.fullName ?? "").trim() && !String(data.phone ?? "").trim();
}

// ------------------------------------------------------------------ revisión

/**
 * Clasifica cada fila para el paso de revisión.
 * kind: "new" | "returning" | "recent" | "fileDuplicate" | "error"
 */
export function buildReviewRows(mappedRows, matchMap = {}, { allowedDepartments } = {}) {
  const seenPhones = new Map();

  return mappedRows.map(({ data, warnings, rowNumber }, index) => {
    const errors = [];
    LEAD_FIELDS.forEach((field) => {
      if (field.required && !data[field.key]) errors.push(`${field.label} vacío`);
    });
    if (data.phone && data.phone.length < 10) {
      errors.push("Teléfono con menos de 10 dígitos");
    }
    if (
      allowedDepartments &&
      data.department &&
      !allowedDepartments.includes(data.department)
    ) {
      errors.push(`Área ${data.department} no permitida para tu usuario`);
    }

    let kind;
    let match = null;
    let duplicateOfRow = null;

    if (errors.length) {
      kind = "error";
    } else if (seenPhones.has(data.phone)) {
      kind = "fileDuplicate";
      duplicateOfRow = seenPhones.get(data.phone);
    } else {
      seenPhones.set(data.phone, rowNumber);
      match = matchMap[data.phone] || null;
      kind = match ? (match.isRecent ? "recent" : "returning") : "new";
    }

    return {
      id: index,
      rowNumber,
      data,
      warnings,
      errors,
      kind,
      match,
      duplicateOfRow,
      include: kind !== "error" && kind !== "fileDuplicate",
      // Para nuevos: fecha del lead. Para reingresos: fecha del reingreso.
      // Si el archivo trae fecha se usa; si no, hoy.
      dateInput: toInputDate(data.date) || todayInputDate(),
      dateFromFile: !!data.date,
    };
  });
}

/** Solo campos reales de Lead y sin valores vacíos (la BD aplica sus defaults) */
export function sanitizeForPrisma(data) {
  return Object.fromEntries(
    Object.entries(data).filter(
      ([key, value]) =>
        LEAD_DATA_KEYS.includes(key) &&
        value !== undefined &&
        value !== null &&
        value !== "",
    ),
  );
}

// ------------------------------------------------------------------ plantilla

const TEMPLATE_EXAMPLE = {
  fullName: "Juan Pérez",
  phone: "7441234567",
  date: "21/11/2026",
  source: "Campaña Corolla",
  department: "NUEVOS",
  agent: "",
  interest: "Corolla",
  status: "NUEVO",
  contactMethod: "WHATSAPP",
  firstContactTime: "5",
  assignment: "",
  contactState: "R1_POR_CONTACTAR",
  branch: "GUERRERO",
  hasAppointment: "NO",
  showedUp: "NO",
  hasQuote: "NO",
  amount: "",
  isReturning: "NO",
  initialComment: "Pidió cotización",
  followUpNote: "",
  ventaFlag: "",
};

/** Plantilla con encabezados en español y fila de ejemplo alineada */
export function downloadImportTemplate() {
  const csv = Papa.unparse({
    fields: LEAD_FIELDS.map((f) => f.label),
    data: [LEAD_FIELDS.map((f) => TEMPLATE_EXAMPLE[f.key] ?? "")],
  });
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "plantilla_leads.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ------------------------------------------------------------------ lectura de archivos

const HEADER_KEYWORDS = ["NOMBRE", "TELEFONO", "FECHA", "CLIENTE", "NUMERO", "ORIGEN"];

function detectHeaderRowIndex(rows2D) {
  const maxScan = Math.min(rows2D.length, 15);
  for (let i = 0; i < maxScan; i++) {
    const cells = rows2D[i].map((c) =>
      String(c ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toUpperCase()
        .trim(),
    );
    const hits = HEADER_KEYWORDS.filter((kw) => cells.some((c) => c.startsWith(kw)));
    if (hits.length >= 2) return i;
  }
  return 0;
}

/** Encabezados vacíos -> "Columna N"; repetidos -> "Nombre (2)" */
function uniqueHeaders(rawHeaders) {
  const counts = {};
  return rawHeaders.map((h, i) => {
    const base = String(h ?? "").trim() || `Columna ${i + 1}`;
    counts[base] = (counts[base] || 0) + 1;
    return counts[base] > 1 ? `${base} (${counts[base]})` : base;
  });
}

export function rowsToParsed(rows2D) {
  if (!rows2D.length) return { headers: [], rows: [], headerRowNumber: 1 };
  const headerIndex = detectHeaderRowIndex(rows2D);
  const headers = uniqueHeaders(rows2D[headerIndex]);

  const rows = [];
  rows2D.slice(headerIndex + 1).forEach((r, i) => {
    if (!r.some((c) => String(c ?? "").trim() !== "")) return;
    const obj = { __row: headerIndex + 2 + i }; // número de fila como lo ve Excel
    headers.forEach((h, col) => {
      obj[h] = r[col] ?? "";
    });
    rows.push(obj);
  });

  return { headers, rows, headerRowNumber: headerIndex + 1 };
}

export function parseImportFile(file) {
  return new Promise((resolve, reject) => {
    const ext = file.name.split(".").pop().toLowerCase();

    if (ext === "csv") {
      Papa.parse(file, {
        header: false,
        skipEmptyLines: false, // se filtran después para conservar el número de fila real
        complete: (results) => resolve(rowsToParsed(results.data)),
        error: reject,
      });
      return;
    }

    if (ext === "xlsx" || ext === "xls") {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const workbook = XLSX.read(e.target.result, { type: "array", cellDates: true });
          const sheet = workbook.Sheets[workbook.SheetNames[0]];
          // raw: true para recibir las fechas como Date reales. Con raw: false SheetJS las
          // convierte a texto en formato de EE.UU. ("12/11/26" = 11 de diciembre) y se
          // leían como 12 de noviembre o, si el día pasaba de 12, se perdían.
          const rows2D = XLSX.utils
            .sheet_to_json(sheet, { header: 1, defval: "", raw: true, blankrows: true })
            .map((r) =>
              r.map((cell) =>
                cell instanceof Date ? cell : cell === null || cell === undefined ? "" : String(cell),
              ),
            );
          resolve(rowsToParsed(rows2D));
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
      return;
    }

    reject(new Error("Formato no soportado. Usa .csv, .xlsx o .xls"));
  });
}