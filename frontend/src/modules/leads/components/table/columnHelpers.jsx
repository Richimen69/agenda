import { ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";

export const SortableHeader =
  (label) =>
  ({ column }) => {
    const sorted = column.getIsSorted();
    const Icon = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ArrowUpDown;
    return (
      <button
        type="button"
        className="flex items-center gap-1 hover:text-gray-700 cursor-pointer uppercase"
        onClick={() => column.toggleSorting(sorted === "asc")}
      >
        {label}
        <Icon className={`w-3 h-3 ${sorted ? "text-brand" : "text-gray-400"}`} />
      </button>
    );
  };

/** Filtro de selección múltiple del TableToolbar */
export const includesFilter = (row, columnId, filterValues) => {
  if (!filterValues?.length) return true;
  return filterValues.includes(row.getValue(columnId));
};

/** Filtro de asesor con opciones especiales "Con asesor" / "Sin asesor" */
export const assignmentFilter = (row, columnId, filterValues) => {
  if (!filterValues?.length) return true;
  const value = row.getValue(columnId);
  const isEmpty = value === null || value === undefined || value === "";
  if (filterValues.includes(value)) return true;
  if (filterValues.includes("NOT_NULL") && !isEmpty) return true;
  if (filterValues.includes("IS_NULL") && isEmpty) return true;
  return false;
};

export const amountFilter = (row, columnId, filterValues) => {
  if (!filterValues?.length) return true;
  const amount = row.getValue(columnId);
  const hasAmount = amount != null && amount > 0;
  return (
    (filterValues.includes("has_amount") && hasAmount) ||
    (filterValues.includes("no_amount") && !hasAmount)
  );
};

const toTime = (value) => (value ? new Date(value).getTime() || 0 : 0);

export const dateSorting = (rowA, rowB, columnId) =>
  toTime(rowA.getValue(columnId)) - toTime(rowB.getValue(columnId));

export const returnDateSorting = (rowA, rowB) =>
  toTime(rowA.original.lastReturnedAt) - toTime(rowB.original.lastReturnedAt);
