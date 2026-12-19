// Columnas de AuxTable (usuarios que no son LEADS_ADMIN)
import { Star } from "lucide-react";
import {
  EditableTextCell,
  BadgeSelectCell,
  CheckboxCell,
  EditableSelectCell,
  VentaCell,
  EditableDateCell,
  ReturningCell,
} from "./cells/EditableCells";
import { EstadoBadge } from "./cells/EstadoBadge";
import { VENTA_AUTO_LOCK_DEPARTMENTS } from "../../utils/leadsHelpers";
import {
  CONTACT_METHOD_OPTIONS,
  BRANCH_OPTIONS,
  PHASE_OPTIONS,
  getAsesoresOptions,
  filterDepartmentOptions,
} from "../../utils/filterConfigs";
import {
  SortableHeader,
  includesFilter,
  assignmentFilter,
  amountFilter,
  dateSorting,
  returnDateSorting,
} from "./columnHelpers";

const checkboxColumn = (accessorKey, label, updateData, getDisabled) => ({
  header: SortableHeader(label),
  accessorKey,
  cell: (props) => (
    <CheckboxCell
      {...props}
      updateData={updateData}
      disabled={getDisabled ? getDisabled(props.row.original) : false}
    />
  ),
});

export function buildAuxColumns(updateData, users, updateMultiple, allowedDepartments) {
  const asesoresOptions = getAsesoresOptions(users);
  const departmentOptions = filterDepartmentOptions(allowedDepartments);

  const isVentaLocked = (lead) =>
    VENTA_AUTO_LOCK_DEPARTMENTS.includes(lead.department) && lead.amount > 0;

  return [
    {
      id: "highlight",
      header: () => <span></span>,
      cell: ({ row }) => {
        const { id, isHighlighted } = row.original;
        return (
          <button
            type="button"
            className="flex items-center justify-center px-1 outline-none"
            onClick={() => updateData(id, "isHighlighted", !isHighlighted)}
            title={isHighlighted ? "Quitar de seguimiento" : "Marcar en seguimiento"}
          >
            <Star
              className={`w-4 h-4 cursor-pointer transition-colors ${
                isHighlighted
                  ? "text-purple-400 fill-purple-400"
                  : "text-gray-300 hover:text-purple-400"
              }`}
            />
          </button>
        );
      },
    },
    {
      header: SortableHeader("Fecha"),
      accessorKey: "date",
      sortingFn: dateSorting,
      cell: (props) => <EditableDateCell {...props} updateData={updateData} />,
    },
    {
      header: SortableHeader("Número"),
      accessorKey: "phone",
      cell: (props) => <EditableTextCell {...props} updateData={updateData} />,
    },
    {
      header: SortableHeader("Cliente"),
      accessorKey: "fullName",
      cell: (props) => <EditableTextCell {...props} updateData={updateData} required />,
    },
    {
      header: SortableHeader("Interés"),
      accessorKey: "interest",
      cell: (props) => <EditableTextCell {...props} updateData={updateData} />,
    },
    {
      header: SortableHeader("Medio de Contacto"),
      accessorKey: "contactMethod",
      filterFn: includesFilter,
      cell: (props) => (
        <BadgeSelectCell {...props} updateData={updateData} options={CONTACT_METHOD_OPTIONS} />
      ),
    },
    {
      header: SortableHeader("Asesor"),
      accessorKey: "assignment",
      filterFn: assignmentFilter,
      cell: (props) => (
        <BadgeSelectCell {...props} updateData={updateData} options={asesoresOptions} />
      ),
    },
    {
      header: SortableHeader("Sucursal"),
      accessorKey: "branch",
      filterFn: includesFilter,
      cell: (props) => (
        <BadgeSelectCell {...props} updateData={updateData} options={BRANCH_OPTIONS} />
      ),
    },
    {
      header: SortableHeader("Origen"),
      accessorKey: "source",
      cell: (props) => <EditableTextCell {...props} updateData={updateData} required />,
    },
    {
      header: SortableHeader("Área"),
      accessorKey: "department",
      filterFn: includesFilter,
      cell: (props) => (
        <BadgeSelectCell {...props} updateData={updateData} options={departmentOptions} />
      ),
    },
    {
      header: SortableHeader("Estado"),
      id: "estadoDerivado",
      accessorFn: (lead) => (lead.assignment ? "ASIGNADO" : "NO_ASIGNADO"),
      cell: (props) => <EstadoBadge {...props} />,
    },
    {
      header: SortableHeader("Reingreso"),
      accessorKey: "isReturning",
      filterFn: includesFilter,
      sortingFn: returnDateSorting,
      cell: (props) => <ReturningCell {...props} updateData={updateData} />,
    },
    checkboxColumn("hasAppointment", "Cita", updateData, isVentaLocked),
    checkboxColumn("showedUp", "Show", updateData, isVentaLocked),
    {
      header: SortableHeader("Fase"),
      accessorKey: "contactState",
      filterFn: includesFilter,
      cell: (props) => (
        <EditableSelectCell {...props} updateData={updateData} options={PHASE_OPTIONS} />
      ),
    },
    {
      header: SortableHeader("Monto Generado"),
      accessorKey: "amount",
      filterFn: amountFilter,
      cell: (props) => (
        <VentaCell {...props} updateData={updateData} updateMultiple={updateMultiple} />
      ),
    },
  ];
}
