/**
 * Reglas de acceso y utilidades compartidas del módulo de leads.
 */

// Departamentos que puede ver/editar quien NO es LEADS_ADMIN (AuxTable)
export const AUX_DEPARTMENTS = ["NUEVOS", "SEMINUEVOS", "DIGITAL"];

const FULL_ACCESS_ROLES = ["LEADS_ADMIN", "LEADS_AUX"];

export function hasFullLeadAccess(user) {
  return (user?.moduleRoles || []).some((role) =>
    FULL_ACCESS_ROLES.includes(role),
  );
}

/** null = sin restricción; array = departamentos permitidos */
export function allowedDepartmentsFor(user) {
  return hasFullLeadAccess(user) ? null : AUX_DEPARTMENTS;
}

export function canAccessDepartment(user, department) {
  const allowed = allowedDepartmentsFor(user);
  return !allowed || allowed.includes(department);
}

/**
 * Nombre del autor tomado de la sesión, nunca del body.
 * El fallback solo se usa si el middleware de auth no trae nombre.
 */
export function authorName(user, fallback = "Usuario") {
  return user?.name?.trim() || user?.email || fallback;
}

// México no tiene horario de verano desde 2022: UTC-06:00 todo el año
export const BUSINESS_TZ_OFFSET = "-06:00";

/**
 * "2026-11" -> { start: 2026-11-01 00:00 (CDMX), end: 2026-12-01 00:00 (CDMX) }
 * Devuelve null si el formato no es válido.
 */
export function monthRange(month) {
  if (typeof month !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return null;
  }
  const [year, mon] = month.split("-").map(Number);
  const nextYear = mon === 12 ? year + 1 : year;
  const nextMonth = mon === 12 ? 1 : mon + 1;
  const pad = (n) => String(n).padStart(2, "0");

  return {
    start: new Date(`${year}-${pad(mon)}-01T00:00:00.000${BUSINESS_TZ_OFFSET}`),
    end: new Date(
      `${nextYear}-${pad(nextMonth)}-01T00:00:00.000${BUSINESS_TZ_OFFSET}`,
    ),
  };
}

export function formatBusinessDate(date) {
  return new Date(date).toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Mexico_City",
  });
}

export const isNotFoundError = (error) => error?.code === "P2025";
