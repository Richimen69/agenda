export const getAsesoresOptions = (users = []) =>
  (users || [])
    .filter((user) => user?.area?.name === "Asesores de ventas")
    .map((user) => ({ value: user.name, label: user.name }));

export const getResponsablesOptions = (users = []) =>
  (users || [])
    .filter((user) => user?.moduleRoles?.includes("LEADS_RESPONSABLE"))
    .map((user) => ({ value: user.name, label: user.name }));

// Catálogos compartidos (valores = enums de Prisma)
export const DEPARTMENT_OPTIONS = [
  { value: "NUEVOS", label: "Nuevos" },
  { value: "SEMINUEVOS", label: "Seminuevos" },
  { value: "SERVICIO", label: "Citas de Servicio" },
  { value: "DIGITAL", label: "Digital" },
  { value: "OPERADOR", label: "Operador" },
  { value: "REFACCIONES", label: "Refacciones" },
];

export const STATUS_OPTIONS = [
  { value: "NUEVO", label: "Nuevo" },
  { value: "ASIGNADO", label: "Asignado" },
  { value: "ATENDIDO", label: "Atendido" },
  { value: "AGENDADO", label: "Agendado" },
  { value: "PERDIDO", label: "Perdido" },
];

export const PHASE_OPTIONS = [
  { value: "R1_POR_CONTACTAR", label: "R1 · Por contactar" },
  { value: "R2_CONTACTADO", label: "R2 · Contactado" },
  { value: "R3_ASIGNADO", label: "R3 · Asignado" },
];

export const CONTACT_METHOD_OPTIONS = [
  { value: "WHATSAPP", label: "WhatsApp" },
  { value: "LLAMADA", label: "Llamada" },
  { value: "FACEBOOK_MESSENGER", label: "Messenger" },
  { value: "INSTAGRAM", label: "Instagram" },
  { value: "FORMULARIO_WEB", label: "Formulario Web" },
];

export const BRANCH_OPTIONS = [
  { value: "GUERRERO", label: "Guerrero" },
  { value: "CHILPANCINGO", label: "Chilpancingo" },
  { value: "DIGITAL", label: "Digital" },
];

const RETURNING_OPTIONS = [{ label: "Reingreso (Sí)", value: true }];
const SALE_OPTIONS = [
  { label: "Con Venta", value: "has_amount" },
  { label: "Sin Venta", value: "no_amount" },
];

export const filterDepartmentOptions = (allowed) =>
  allowed
    ? DEPARTMENT_OPTIONS.filter((o) => allowed.includes(o.value))
    : DEPARTMENT_OPTIONS;

// Configuración de filtros para AllTable
export const getAllTableFilters = (users = []) => [
  { id: "department", label: "Área", options: DEPARTMENT_OPTIONS },
  { id: "status", label: "Estado", options: STATUS_OPTIONS },
  { id: "isReturning", label: "Tipo de Lead", options: RETURNING_OPTIONS },
  { id: "assignment", label: "Asignación", options: getAsesoresOptions(users) },
  { id: "agent", label: "Responsable", options: getResponsablesOptions(users) },
  { id: "contactState", label: "Fase", options: PHASE_OPTIONS },
  { id: "amount", label: "Ventas", options: SALE_OPTIONS },
];

// Configuración de filtros para AuxTable
export const getAuxTableFilters = (users = [], allowedDepartments) => [
  {
    id: "department",
    label: "Área",
    options: filterDepartmentOptions(allowedDepartments),
  },
  {
    id: "assignment",
    label: "Asesor / Estado",
    options: [
      { label: "Con asesor asignado", value: "NOT_NULL" },
      { label: "Sin asesor", value: "IS_NULL" },
      ...getAsesoresOptions(users),
    ],
  },
  { id: "contactMethod", label: "Medio Contacto", options: CONTACT_METHOD_OPTIONS },
  { id: "branch", label: "Sucursal", options: BRANCH_OPTIONS },
  { id: "isReturning", label: "Tipo de Lead", options: RETURNING_OPTIONS },
  { id: "contactState", label: "Fase", options: PHASE_OPTIONS },
  { id: "amount", label: "Ventas", options: SALE_OPTIONS },
];
