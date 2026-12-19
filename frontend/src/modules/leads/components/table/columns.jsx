// Columnas de AllTable (LEADS_ADMIN)
import {
  EditableTextCell,
  EditableSelectCell,
  BadgeSelectCell,
  CheckboxCell,
  VentaCell,
  EditableDateCell,
  ReturningCell,
} from "./cells/EditableCells";
import { formatCurrency, VENTA_AUTO_LOCK_DEPARTMENTS } from "../../utils/leadsHelpers";
import {
  DEPARTMENT_OPTIONS,
  STATUS_OPTIONS,
  PHASE_OPTIONS,
  BRANCH_OPTIONS,
} from "../../utils/filterConfigs";
import {
  SortableHeader,
  includesFilter,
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

export function buildLeadsColumns(
  updateData,
  asesoresOptions,
  responsablesOptions,
  updateMultiple,
) {
  const isVentaLocked = (lead) =>
    VENTA_AUTO_LOCK_DEPARTMENTS.includes(lead.department) && lead.amount > 0;

  return [
    {
      header: SortableHeader("Fecha"),
      accessorKey: "date",
      sortingFn: dateSorting,
      cell: (props) => <EditableDateCell {...props} updateData={updateData} />,
    },
    {
      header: SortableHeader("Nombre"),
      accessorKey: "fullName",
      cell: (props) => <EditableTextCell {...props} updateData={updateData} required />,
    },
    {
      header: SortableHeader("Teléfono"),
      accessorKey: "phone",
      cell: (props) => <EditableTextCell {...props} updateData={updateData} />,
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
        <BadgeSelectCell {...props} updateData={updateData} options={DEPARTMENT_OPTIONS} />
      ),
    },
    {
      header: SortableHeader("Responsable"),
      accessorKey: "agent",
      filterFn: includesFilter,
      cell: (props) => (
        <BadgeSelectCell {...props} updateData={updateData} options={responsablesOptions} />
      ),
    },
    {
      header: SortableHeader("Interés"),
      accessorKey: "interest",
      cell: (props) => <EditableTextCell {...props} updateData={updateData} />,
    },
    {
      header: SortableHeader("Asignación"),
      accessorKey: "assignment",
      filterFn: includesFilter,
      cell: (props) => (
        <BadgeSelectCell {...props} updateData={updateData} options={asesoresOptions} />
      ),
    },
    {
      header: SortableHeader("T. Contacto"),
      accessorKey: "firstContactTime",
      cell: (props) => (
        <div className="w-16">
          <EditableTextCell {...props} updateData={updateData} type="number" />
        </div>
      ),
    },
    {
      header: SortableHeader("Estado"),
      accessorKey: "status",
      filterFn: includesFilter,
      cell: (props) => (
        <BadgeSelectCell {...props} updateData={updateData} options={STATUS_OPTIONS} />
      ),
    },
    {
      header: SortableHeader("Fase"),
      accessorKey: "contactState",
      filterFn: includesFilter,
      cell: (props) => (
        <EditableSelectCell {...props} updateData={updateData} options={PHASE_OPTIONS} />
      ),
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
    checkboxColumn("hasQuote", "Cotiz.", updateData),
    {
      header: SortableHeader("Monto Generado"),
      accessorKey: "amount",
      filterFn: amountFilter,
      cell: (props) => (
        <VentaCell {...props} updateData={updateData} updateMultiple={updateMultiple} />
      ),
    },
    {
      header: SortableHeader("Sucursal"),
      accessorKey: "branch",
      cell: (props) => (
        <BadgeSelectCell {...props} updateData={updateData} options={BRANCH_OPTIONS} />
      ),
    },
  ];
}

export { formatCurrency };
