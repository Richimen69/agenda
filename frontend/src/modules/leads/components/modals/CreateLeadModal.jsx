import React, { useEffect, useRef, useState } from "react";
import { X, ArrowRightCircle, Loader2, RefreshCcw } from "lucide-react";
import { checkDuplicatePhones } from "../../services/leads.api";
import { normalizePhone } from "../../utils/importHelpers";
import {
  todayInputDate,
  fromInputDate,
  formatDate,
} from "../../utils/leadsHelpers";
import { filterDepartmentOptions } from "../../utils/filterConfigs";

const emptyForm = () => ({
  fullName: "",
  phone: "",
  source: "",
  department: "NUEVOS",
  interest: "",
  date: todayInputDate(),
});

const inputClass =
  "w-full border border-gray-200 rounded-md px-3 py-2 text-sm mt-1 focus:outline-none focus:border-brand disabled:bg-gray-50 disabled:text-gray-500";

const Field = ({ label, required, children, hint }) => (
  <div>
    <label className="text-xs font-medium text-gray-500">
      {label} {required && <span className="text-red-500">*</span>}
    </label>
    {children}
    {hint && <p className="text-[11px] text-gray-400 mt-1">{hint}</p>}
  </div>
);

/**
 * Alta de lead. Si el teléfono ya existe, el mismo formulario se convierte en
 * "Registrar reingreso" con fecha editable (puede ser de un mes anterior).
 *
 * onCreate(form) -> { ok, duplicate? }   onReactivate(id, payload) -> boolean
 */
export const CreateLeadModal = ({
  isOpen,
  onClose,
  onCreate,
  onReactivate,
  creating,
  allowedDepartments,
}) => {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [duplicate, setDuplicate] = useState(null);
  const [checkedPhone, setCheckedPhone] = useState(null);
  const [checking, setChecking] = useState(false);
  const latestPhoneRef = useRef("");

  const departmentOptions = filterDepartmentOptions(allowedDepartments);

  // Formulario limpio (y fecha de hoy) cada vez que se abre
  useEffect(() => {
    if (isOpen) {
      setForm(emptyForm());
      setError("");
      setDuplicate(null);
      setCheckedPhone(null);
      setChecking(false);
      latestPhoneRef.current = "";
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  /**
   * Verifica el teléfono. Ignora respuestas viejas si el usuario ya cambió el número.
   * Devuelve el match, null si no existe, o undefined si falló / quedó obsoleta.
   */
  const runDuplicateCheck = async (phone) => {
    latestPhoneRef.current = phone;
    setChecking(true);
    try {
      const response = await checkDuplicatePhones([phone]);
      if (latestPhoneRef.current !== phone) return undefined;
      const match = response?.data?.[phone] || null;
      setDuplicate(match);
      setCheckedPhone(phone);
      return match;
    } catch (err) {
      console.error("No se pudo verificar duplicados:", err);
      return undefined;
    } finally {
      if (latestPhoneRef.current === phone) setChecking(false);
    }
  };

  const handlePhoneChange = (e) => {
    setForm((f) => ({ ...f, phone: e.target.value }));
    setDuplicate(null);
    setCheckedPhone(null);
    setChecking(false);
    latestPhoneRef.current = "";
  };

  const handlePhoneBlur = () => {
    const phone = normalizePhone(form.phone);
    if (phone.length === 10 && phone !== checkedPhone) runDuplicateCheck(phone);
  };

  const handleClose = () => {
    if (creating) return;
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (creating || checking) return;

    const phone = normalizePhone(form.phone);
    if (phone.length !== 10) {
      setError("El teléfono debe tener 10 dígitos");
      return;
    }

    // Si el número no se ha verificado (ej. clic directo en el botón), se verifica primero.
    let match = duplicate;
    if (checkedPhone !== phone) {
      match = await runDuplicateCheck(phone);
      if (match === undefined) {
        setError("No se pudo verificar si el teléfono ya existe. Intenta de nuevo.");
        return;
      }
      if (match) {
        setError(""); // el modal cambia a modo reingreso para que el usuario confirme
        return;
      }
    }

    if (!form.date) {
      setError(match ? "Indica la fecha del reingreso" : "Indica la fecha del lead");
      return;
    }

    if (match) {
      setError("");
      const ok = await onReactivate(match.id, {
        newInterest: form.interest.trim() || undefined,
        newSource: form.source.trim() || undefined,
        returnDate: fromInputDate(form.date),
        note: `Reingreso: ${form.interest.trim() || "sin interés especificado"} vía ${
          form.source.trim() || "sin origen"
        }`,
      });
      if (ok) onClose();
      return;
    }

    if (!form.fullName.trim()) {
      setError("El nombre es obligatorio");
      return;
    }
    if (!form.source.trim()) {
      setError("El origen es obligatorio");
      return;
    }
    setError("");

    const result = await onCreate({
      fullName: form.fullName.trim(),
      phone,
      source: form.source.trim(),
      department: form.department,
      interest: form.interest.trim() || undefined,
      date: fromInputDate(form.date),
    });

    if (result?.ok) {
      onClose();
    } else if (result?.duplicate) {
      // El servidor detectó el duplicado (carrera con otro usuario): pasa a modo reingreso
      setDuplicate(result.duplicate);
      setCheckedPhone(phone);
    }
  };

  const isReturn = !!duplicate;

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold text-gray-900">
            {isReturn ? "Registrar reingreso" : "Nuevo Lead"}
          </h3>
          <button type="button" onClick={handleClose} aria-label="Cerrar">
            <X className="w-5 h-5 text-gray-400 hover:text-gray-600 cursor-pointer" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <Field label="Teléfono" required>
            <div className="relative">
              <input
                autoFocus
                inputMode="tel"
                value={form.phone}
                onBlur={handlePhoneBlur}
                onChange={handlePhoneChange}
                className={inputClass}
                placeholder="Ej. 744 123 4567"
              />
              {checking && (
                <Loader2 className="w-4 h-4 text-gray-400 animate-spin absolute right-3 top-1/2 -translate-y-1/2 mt-0.5" />
              )}
            </div>
          </Field>

          {isReturn && (
            <div className="bg-orange-50 border border-orange-200 rounded-md p-3 text-sm">
              <p className="flex items-center gap-1.5 text-orange-800 font-medium">
                <RefreshCcw className="w-4 h-4" /> Este teléfono ya está registrado
              </p>
              <p className="text-orange-700 text-xs mt-1">
                {duplicate.fullName} · {duplicate.department} · {duplicate.status} · último
                contacto {formatDate(duplicate.lastContactAt || duplicate.date)} (hace{" "}
                {duplicate.daysSince} días)
              </p>
              {duplicate.isTrash && (
                <p className="text-orange-700 text-xs mt-1">
                  Estaba marcado como basura: al registrar el reingreso se restaura.
                </p>
              )}
              <p className="text-orange-600 text-xs mt-1">
                No se crea un lead nuevo: se registra el reingreso en su historial.
              </p>
            </div>
          )}

          <Field label="Nombre completo" required={!isReturn}>
            <input
              value={isReturn ? duplicate.fullName : form.fullName}
              onChange={set("fullName")}
              className={inputClass}
              placeholder="Ej. Juan Pérez"
              disabled={isReturn}
            />
          </Field>

          <Field
            label={isReturn ? "Fecha del reingreso" : "Fecha del lead"}
            required
            hint={isReturn ? "Si el contacto fue el mes pasado, pon esa fecha." : undefined}
          >
            <input
              type="date"
              value={form.date}
              max={todayInputDate()}
              onChange={set("date")}
              className={inputClass}
              required
            />
          </Field>

          <Field label={isReturn ? "Origen de este contacto" : "Origen"} required={!isReturn}>
            <input
              value={form.source}
              onChange={set("source")}
              className={inputClass}
              placeholder="Facebook, referido, walk-in..."
            />
          </Field>

          <Field label={isReturn ? "Nuevo interés / motivo" : "Interés"}>
            <input
              value={form.interest}
              onChange={set("interest")}
              className={inputClass}
              placeholder="Ej. Corolla, servicio de mantenimiento"
            />
          </Field>

          {!isReturn && (
            <Field label="Área">
              <select value={form.department} onChange={set("department")} className={inputClass}>
                {departmentOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
          )}

          {error && <p className="text-xs text-red-500">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-md cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={creating || checking}
              className="flex items-center gap-2 px-4 py-2 text-sm bg-brand text-white rounded-md hover:bg-[#e8543b] disabled:opacity-50 cursor-pointer"
            >
              {isReturn && <ArrowRightCircle className="w-4 h-4" />}
              {creating
                ? "Guardando..."
                : checking
                  ? "Verificando..."
                  : isReturn
                    ? "Registrar reingreso"
                    : "Crear Lead"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
