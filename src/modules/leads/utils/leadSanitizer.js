const ALLOWED_LEAD_FIELDS = [
  "date",
  "phone",
  "fullName",
  "department",
  "contactMethod",
  "agent",
  "interest",
  "status",
  "contactState",
  "needsRecovery",
  "recoveryStatus",
  "lostReason",
  "firstContactTime",
  "assignment",
  "hasAppointment",
  "showedUp",
  "hasQuote",
  "amount",
  "source",
  "isReturning",
  "lastReturnedAt",
  "branch",
  "captureView",
  "isHighlighted",
  "isTrash",
];

// Campos que en Prisma NO aceptan null (son obligatorios o tienen @default).
// Si llegan vacíos se omiten para que Prisma use el default o conserve el valor actual.
const NON_NULLABLE_FIELDS = new Set([
  "date",
  "fullName",
  "department",
  "contactMethod",
  "status",
  "needsRecovery",
  "hasAppointment",
  "showedUp",
  "hasQuote",
  "source",
  "isReturning",
  "branch",
  "captureView",
  "isHighlighted",
  "isTrash",
]);

const DATE_FIELDS = new Set(["date", "lastReturnedAt"]);
const NUMBER_FIELDS = new Set(["amount", "firstContactTime"]);

/**
 * Deja solo dígitos y conserva los últimos 10 (quita lada 52 / 521).
 * Debe coincidir con normalizePhone del frontend (utils/importHelpers.js).
 */
export function normalizePhone(value) {
  const digits = String(value ?? "").replace(/\D/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
}

/**
 * null/"" -> null, fecha válida -> Date, fecha inválida -> undefined
 */
export function parseDateInput(value) {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/**
 * Filtra y normaliza req.body para que solo pasen campos reales del modelo Lead.
 * Evita mass assignment (id, createdAt, comments, etc. inyectados desde el cliente)
 * y evita mandar null a columnas que no lo aceptan.
 */
export function sanitizeLeadInput(body = {}) {
  const out = {};

  for (const [key, raw] of Object.entries(body ?? {})) {
    if (!ALLOWED_LEAD_FIELDS.includes(key) || raw === undefined) continue;

    let value = typeof raw === "string" ? raw.trim() : raw;
    if (value === "") value = null;

    if (key === "phone") {
      value = value === null ? null : normalizePhone(value) || null;
    } else if (DATE_FIELDS.has(key)) {
      const parsed = parseDateInput(value);
      if (parsed === undefined) continue; // fecha inválida: se ignora
      value = parsed;
    } else if (NUMBER_FIELDS.has(key) && value !== null) {
      const num = Number(value);
      if (Number.isNaN(num)) continue;
      value = num;
    }

    if (value === null && NON_NULLABLE_FIELDS.has(key)) continue;
    out[key] = value;
  }

  return out;
}
