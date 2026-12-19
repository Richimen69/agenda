import React, { useState, useEffect } from "react";
import { ChevronDown, RefreshCcw } from "lucide-react";
import {
  getBadgeColor,
  VENTA_AUTO_LOCK_DEPARTMENTS,
  toInputDate,
  fromInputDate,
  todayInputDate,
} from "../../../utils/leadsHelpers";

// Todas las celdas llaman updateData(leadId, campo, valor): se usa el id, no el índice de fila.

const NAV_KEYS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter"];

/** Navegación tipo hoja de cálculo entre celdas editables */
export const handleCellNavigation = (e) => {
  const { key, target } = e;
  if (!NAV_KEYS.includes(key)) return;

  // En fechas las flechas cambian día/mes/año: solo Enter navega
  if (target.type === "date" && key !== "Enter") return;

  // Con cursor de texto, izquierda/derecha solo salen de la celda en los extremos.
  // En type="number" selectionStart es null: ahí las flechas siempre navegan.
  if (typeof target.selectionStart === "number") {
    if (key === "ArrowLeft" && target.selectionStart > 0) return;
    if (key === "ArrowRight" && target.selectionEnd < target.value.length) return;
  }

  const td = target.closest("td");
  const tr = td?.closest("tr");
  if (!td || !tr) return;
  const cellIndex = Array.from(tr.children).indexOf(td);

  let targetCell = null;
  if (key === "ArrowDown" || key === "Enter") {
    targetCell = tr.nextElementSibling?.children[cellIndex];
  } else if (key === "ArrowUp") {
    targetCell = tr.previousElementSibling?.children[cellIndex];
  } else if (key === "ArrowRight") {
    targetCell = td.nextElementSibling;
  } else if (key === "ArrowLeft") {
    targetCell = td.previousElementSibling;
  }
  e.preventDefault();

  const nextInput = targetCell?.querySelector(
    "input:not([disabled]), select:not([disabled])",
  );
  if (nextInput) {
    nextInput.focus();
    if (nextInput.type === "text" || nextInput.type === "number") nextInput.select();
  } else if (key === "Enter") {
    target.blur(); // Enter en la última fila guarda
  }
};

// ------------------------------------------------------------------ texto / número

export const EditableTextCell = ({
  getValue,
  row,
  column,
  updateData,
  type = "text",
  placeholder = "-",
  required = false,
}) => {
  const initialValue = getValue();
  const [value, setValue] = useState(initialValue ?? "");

  useEffect(() => {
    setValue(initialValue ?? "");
  }, [initialValue]);

  const onBlur = () => {
    const trimmed = typeof value === "string" ? value.trim() : value;

    let next;
    if (type === "number") {
      next = trimmed === "" ? null : Number(trimmed);
      if (Number.isNaN(next)) {
        setValue(initialValue ?? "");
        return;
      }
    } else {
      next = trimmed === "" ? null : trimmed;
    }

    if (required && next === null) {
      setValue(initialValue ?? ""); // campo obligatorio: no se permite vaciar
      return;
    }

    // Vacío vs null no cuenta como cambio (antes cada blur en una celda vacía mandaba un PUT)
    const same =
      type === "number"
        ? next === (initialValue ?? null)
        : String(next ?? "") === String(initialValue ?? "");
    if (same) return;

    updateData(row.original.id, column.id, next);
  };

  return (
    <input
      type={type}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={onBlur}
      onKeyDown={handleCellNavigation}
      placeholder={placeholder}
      className="w-full bg-transparent text-[13px] text-gray-700 py-1 px-1 border-b border-transparent focus:border-blue-500 focus:outline-none transition-colors"
    />
  );
};

// ------------------------------------------------------------------ venta

export const VentaCell = ({ row, column, updateData, updateMultiple, getValue }) => {
  const initialValue = getValue();
  const [value, setValue] = useState(initialValue ?? "");

  useEffect(() => {
    setValue(initialValue ?? "");
  }, [initialValue]);

  const leadId = row.original.id;
  const isVenta = !!initialValue && initialValue > 0;
  const appliesAutoLock = VENTA_AUTO_LOCK_DEPARTMENTS.includes(row.original.department);

  const onBlur = () => {
    const valueToSave = value === "" ? null : Number(value);
    if (Number.isNaN(valueToSave)) {
      setValue(initialValue ?? "");
      return;
    }
    if (valueToSave === (initialValue ?? null)) return;

    const nowIsVenta = !!valueToSave && valueToSave > 0;

    if (appliesAutoLock && nowIsVenta) {
      // Se registró un monto -> marca y bloquea Cita/Show
      updateMultiple(leadId, { amount: valueToSave, hasAppointment: true, showedUp: true });
      return;
    }
    if (appliesAutoLock && !nowIsVenta && isVenta) {
      // Se borró el monto -> desbloquea y regresa Cita/Show a false
      updateMultiple(leadId, { amount: valueToSave, hasAppointment: false, showedUp: false });
      return;
    }
    updateData(leadId, column.id, valueToSave);
  };

  return (
    <div className="flex items-center gap-2">
      <span
        className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
          isVenta ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-400"
        }`}
      >
        {isVenta ? "Venta" : "-"}
      </span>
      <div className="flex items-center w-24">
        <span className="text-gray-400 text-xs mr-0.5">$</span>
        <input
          type="number"
          min="0"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onBlur={onBlur}
          onKeyDown={handleCellNavigation}
          placeholder="0.00"
          className="w-full bg-transparent text-[12px] text-gray-700 py-1 border-b border-transparent focus:border-blue-500 focus:outline-none"
        />
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ selects

/** Si el valor guardado no está en las opciones, se muestra igual (antes salía "Seleccione...") */
const withCurrentValue = (options, value) =>
  value && !options.some((o) => o.value === value)
    ? [...options, { value, label: value }]
    : options;

export const EditableSelectCell = ({ getValue, row, column, updateData, options }) => {
  const value = getValue() || "";
  return (
    <div className="relative w-full group flex items-center">
      <select
        value={value}
        onChange={(e) => updateData(row.original.id, column.id, e.target.value || null)}
        className="w-full bg-transparent text-[13px] text-gray-700 py-1 pl-1 pr-6 border-b border-transparent focus:border-brand focus:outline-none transition-colors cursor-pointer appearance-none z-10"
      >
        <option value="" disabled>
          Seleccione...
        </option>
        {withCurrentValue(options, value).map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <div className="absolute right-0 pointer-events-none flex items-center pr-1">
        <ChevronDown className="w-3.5 h-3.5 text-gray-400 group-hover:text-brand transition-colors" />
      </div>
    </div>
  );
};

export const BadgeSelectCell = ({ getValue, row, column, updateData, options }) => {
  const value = getValue() || "";
  return (
    <div className={`inline-flex cursor-pointer rounded-md px-2 py-1 ${getBadgeColor(value)}`}>
      <select
        value={value}
        onChange={(e) => updateData(row.original.id, column.id, e.target.value || null)}
        className="bg-transparent text-[12px] font-medium focus:outline-none cursor-pointer appearance-none outline-none"
      >
        <option value="" disabled>
          Seleccione...
        </option>
        {withCurrentValue(options, value).map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
};

export const CheckboxCell = ({ getValue, row, column, updateData, disabled = false }) => (
  <div className="flex justify-center">
    <input
      type="checkbox"
      checked={getValue() || false}
      disabled={disabled}
      onKeyDown={handleCellNavigation}
      onChange={(e) => updateData(row.original.id, column.id, e.target.checked)}
      title={disabled ? "Se bloqueó automáticamente al registrar el Monto de venta" : undefined}
      className={`w-4 h-4 rounded focus:ring-brand ${
        disabled
          ? "opacity-50 cursor-not-allowed bg-gray-200 border-gray-300"
          : "text-brand bg-gray-100 border-gray-300 cursor-pointer"
      }`}
    />
  </div>
);

// ------------------------------------------------------------------ fechas

/** Input de fecha que guarda al salir; no permite fechas futuras ni dejarla vacía */
export const DateInput = ({ value, onSave, disabled = false, className = "", title }) => {
  const initial = toInputDate(value);
  const [draft, setDraft] = useState(initial);

  useEffect(() => {
    setDraft(initial);
  }, [initial]);

  const commit = () => {
    if (draft === initial) return;
    if (!draft) {
      setDraft(initial);
      return;
    }
    onSave(fromInputDate(draft));
  };

  return (
    <input
      type="date"
      value={draft}
      max={todayInputDate()}
      disabled={disabled}
      title={title}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={handleCellNavigation}
      className={`bg-transparent text-[13px] text-gray-700 py-1 px-1 border-b border-transparent focus:border-brand focus:outline-none transition-colors cursor-pointer disabled:cursor-not-allowed ${className}`}
    />
  );
};

export const EditableDateCell = ({ getValue, row, column, updateData }) => (
  <DateInput
    value={getValue()}
    onSave={(iso) => updateData(row.original.id, column.id, iso)}
    className="w-[125px]"
    title="Fecha del lead"
  />
);

/**
 * Reingreso: ícono + fecha del último reingreso editable.
 * Al cambiarla, el backend mueve también el registro de reingreso de la bitácora,
 * así el lead aparece en el mes correcto (filtro de mes y KPIs).
 */
export const ReturningCell = ({ row, updateData }) => {
  const { id, isReturning, lastReturnedAt } = row.original;
  if (!isReturning) return null;
  return (
    <div className="flex items-center gap-1.5">
      <RefreshCcw className="w-3.5 h-3.5 text-brand shrink-0" aria-label="Reingreso" />
      <DateInput
        value={lastReturnedAt}
        onSave={(iso) => updateData(id, "lastReturnedAt", iso)}
        className="w-[125px]"
        title="Fecha del último reingreso"
      />
    </div>
  );
};
