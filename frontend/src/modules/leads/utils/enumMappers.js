// Normaliza texto libre de Excel: mayúsculas, sin acentos, espacios simples, "_" como espacio
const normalizeKey = (value) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();

const DEPARTMENT_MAP = {
  NUEVOS: "NUEVOS",
  SEMINUEVOS: "SEMINUEVOS",
  SERVICIO: "SERVICIO",
  "CITAS DE SERVICIO": "SERVICIO",
  "CITAS SERVICIO": "SERVICIO",
  OPERADOR: "OPERADOR",
  REFACCIONES: "REFACCIONES",
  DIGITAL: "DIGITAL",
};

const CONTACT_METHOD_MAP = {
  WHATSAPP: "WHATSAPP",
  LLAMADA: "LLAMADA",
  TELEFONO: "LLAMADA",
  "FACEBOOK MESSENGER": "FACEBOOK_MESSENGER",
  MESSENGER: "FACEBOOK_MESSENGER",
  FACEBOOK: "FACEBOOK_MESSENGER",
  INSTAGRAM: "INSTAGRAM",
  "FORMULARIO WEB": "FORMULARIO_WEB",
  FORMULARIO: "FORMULARIO_WEB",
  WEB: "FORMULARIO_WEB",
};

const BRANCH_MAP = {
  GUERRERO: "GUERRERO",
  ACAPULCO: "GUERRERO",
  CHILPANCINGO: "CHILPANCINGO",
  "TOYOTA DIGITAL": "DIGITAL",
  DIGITAL: "DIGITAL",
};

const STATUS_MAP = {
  NUEVO: "NUEVO",
  ASIGNADO: "ASIGNADO", // existe en el enum LeadStatus; antes se convertía a NUEVO
  ATENDIDO: "ATENDIDO",
  AGENDADO: "AGENDADO",
  PERDIDO: "PERDIDO",
};

const FASE_MAP = {
  "R1 POR CONTACTAR": "R1_POR_CONTACTAR",
  R1: "R1_POR_CONTACTAR",
  "R2 CONTACTADO": "R2_CONTACTADO",
  R2: "R2_CONTACTADO",
  "R3 ASIGNADO": "R3_ASIGNADO",
  R3: "R3_ASIGNADO",
};

/**
 * Normaliza un valor libre contra un diccionario de enum.
 * - Vacío -> value undefined (no se manda; la BD usa su default) y sin advertencia.
 * - No reconocido -> fallback + wasUnmapped (genera advertencia en la revisión).
 */
function mapToEnum(rawValue, map, fallback) {
  const key = normalizeKey(rawValue);
  if (!key) return { value: undefined, wasUnmapped: false, original: rawValue };
  if (map[key]) return { value: map[key], wasUnmapped: false, original: rawValue };
  return { value: fallback, wasUnmapped: true, original: rawValue };
}

export const normalizeDepartment = (v) => mapToEnum(v, DEPARTMENT_MAP, "NUEVOS");
export const normalizeBranch = (v) => mapToEnum(v, BRANCH_MAP, "GUERRERO");
export const normalizeStatus = (v) => mapToEnum(v, STATUS_MAP, "NUEVO");
export const normalizeContactMethod = (v) =>
  mapToEnum(v, CONTACT_METHOD_MAP, "WHATSAPP");
// Fase desconocida se deja vacía en lugar de inventar una
export const normalizeFase = (v) => mapToEnum(v, FASE_MAP, undefined);

/**
 * "NA" en ASIGNACIÓN significa "sin asignar": se convierte a null.
 */
export function normalizeAssignment(value) {
  const v = String(value ?? "").trim();
  return v === "" || v.toUpperCase() === "NA" ? null : v;
}

/**
 * "$1,500.00" -> 1500 ; vacío -> null
 */
export function normalizeFloat(value) {
  if (value === "" || value === null || value === undefined) return null;
  const cleaned = String(value).replace(/[$,\s]/g, "");
  if (cleaned === "") return null;
  const num = Number(cleaned);
  return Number.isNaN(num) ? null : num;
}

/**
 * source es obligatorio en el schema. Si viene vacío se marca explícitamente.
 */
export function normalizeSource(value) {
  const v = String(value ?? "").trim();
  return v === "" ? "SIN ORIGEN" : v;
}
