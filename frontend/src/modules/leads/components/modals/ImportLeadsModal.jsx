import React, { useEffect, useMemo, useState } from "react";
import {
  X,
  Upload,
  Download,
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  RefreshCcw,
  UserPlus,
  Copy,
  Check,
} from "lucide-react";
import {
  LEAD_FIELDS,
  parseImportFile,
  autoMapColumns,
  getSampleValues,
  applyColumnMapping,
  buildReviewRows,
  downloadImportTemplate,
} from "../../utils/importHelpers";
import { checkDuplicatePhones } from "../../services/leads.api";
import {
  fromInputDate,
  todayInputDate,
  formatDate,
  downloadCSV,
} from "../../utils/leadsHelpers";
import { DEPARTMENT_OPTIONS } from "../../utils/filterConfigs";

const STEPS = [
  { id: "upload", label: "Archivo" },
  { id: "mapping", label: "Columnas" },
  { id: "review", label: "Revisión" },
  { id: "done", label: "Resultado" },
];

const KIND_META = {
  new: { label: "Nuevo", className: "bg-green-50 text-green-700", Icon: UserPlus },
  returning: { label: "Reingreso", className: "bg-blue-50 text-blue-700", Icon: RefreshCcw },
  recent: {
    label: "Reingreso reciente",
    className: "bg-orange-50 text-orange-700",
    Icon: RefreshCcw,
  },
  fileDuplicate: { label: "Repetido", className: "bg-gray-100 text-gray-600", Icon: Copy },
  error: { label: "Error", className: "bg-red-50 text-red-600", Icon: AlertTriangle },
};

const isReturnKind = (kind) => kind === "returning" || kind === "recent";
const isImportable = (kind) => kind !== "error" && kind !== "fileDuplicate";

const FILTERS = [
  { id: "all", label: "Todos", match: () => true },
  { id: "new", label: "Nuevos", match: (r) => r.kind === "new" },
  { id: "return", label: "Reingresos", match: (r) => isReturnKind(r.kind) },
  { id: "warnings", label: "Con advertencias", match: (r) => r.warnings.length > 0 },
  { id: "skipped", label: "No se importan", match: (r) => !isImportable(r.kind) },
];

const PAGE_SIZE = 100;
const REQUIRED_FIELDS = LEAD_FIELDS.filter((f) => f.required);
const OPTIONAL_FIELDS = LEAD_FIELDS.filter((f) => !f.required);

// ------------------------------------------------------------------ piezas de UI

const Stepper = ({ current }) => {
  const currentIndex = STEPS.findIndex((s) => s.id === current);
  return (
    <ol className="flex items-center gap-2 mb-5">
      {STEPS.map((step, i) => {
        const done = i < currentIndex;
        const active = i === currentIndex;
        return (
          <li key={step.id} className="flex items-center gap-2 flex-1 last:flex-none">
            <span
              className={`flex items-center justify-center w-6 h-6 rounded-full text-[11px] font-semibold shrink-0 ${
                done
                  ? "bg-brand text-white"
                  : active
                    ? "bg-brand/10 text-brand ring-1 ring-brand"
                    : "bg-gray-100 text-gray-400"
              }`}
            >
              {done ? <Check className="w-3.5 h-3.5" /> : i + 1}
            </span>
            <span className={`text-xs font-medium ${active ? "text-gray-900" : "text-gray-400"}`}>
              {step.label}
            </span>
            {i < STEPS.length - 1 && <span className="flex-1 h-px bg-gray-200" />}
          </li>
        );
      })}
    </ol>
  );
};

const StatCard = ({ label, value, tone, active, onClick, hint }) => (
  <button
    type="button"
    onClick={onClick}
    className={`text-left rounded-lg border px-3 py-2 transition-colors cursor-pointer ${
      active ? "border-brand ring-1 ring-brand bg-white" : "border-gray-100 bg-gray-50 hover:bg-white"
    }`}
  >
    <p className={`text-xl font-semibold ${tone}`}>{value}</p>
    <p className="text-[11px] text-gray-500">{label}</p>
    {hint && <p className="text-[10px] text-gray-400">{hint}</p>}
  </button>
);

const MappingRow = ({ field, headers, value, onChange, samples }) => (
  <div className="grid grid-cols-[150px_1fr] items-center gap-3">
    <label className="text-sm text-gray-700">
      {field.label} {field.required && <span className="text-red-500">*</span>}
    </label>
    <div>
      <select
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full border rounded-md px-2 py-1.5 text-sm ${
          value ? "border-green-200 bg-green-50/40" : "border-gray-200"
        }`}
      >
        <option value="">— No importar —</option>
        {headers.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
      {value && (
        <p className="text-[11px] text-gray-400 mt-0.5 truncate">
          {samples.length ? `Ej: ${samples.join(" · ")}` : "Columna vacía en las primeras filas"}
        </p>
      )}
    </div>
  </div>
);

// ------------------------------------------------------------------ modal

/**
 * Importación en 4 pasos: Archivo → Columnas → Revisión → Resultado.
 *
 * onImport(items) recibe [{ kind: "new"|"returning", rowNumber, data, matchId?, returnDate? }]
 * y devuelve { created, reactivated, failed }.
 * allowedDepartments (opcional) marca como error las filas de otras áreas (AuxTable).
 */
export const ImportLeadsModal = ({
  isOpen,
  onClose,
  onImport,
  importProgress,
  allowedDepartments,
}) => {
  const [step, setStep] = useState("upload");
  const [fileName, setFileName] = useState("");
  const [fileData, setFileData] = useState(null); // { headers, rows, headerRowNumber }
  const [mapping, setMapping] = useState({});
  const [rows, setRows] = useState([]);
  const [filter, setFilter] = useState("all");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [bulkDate, setBulkDate] = useState(todayInputDate());
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(null); // texto mientras se procesa
  const [dragging, setDragging] = useState(false);

  const importing = !!importProgress;

  const reset = () => {
    setStep("upload");
    setFileName("");
    setFileData(null);
    setMapping({});
    setRows([]);
    setFilter("all");
    setVisibleCount(PAGE_SIZE);
    setBulkDate(todayInputDate());
    setResult(null);
    setError("");
    setBusy(null);
    setDragging(false);
  };

  useEffect(() => {
    if (isOpen) reset();
  }, [isOpen]);

  const counts = useMemo(() => {
    const c = { new: 0, return: 0, skipped: 0, warnings: 0, selNew: 0, selReturn: 0 };
    rows.forEach((r) => {
      if (r.kind === "new") c.new += 1;
      if (isReturnKind(r.kind)) c.return += 1;
      if (!isImportable(r.kind)) c.skipped += 1;
      if (r.warnings.length) c.warnings += 1;
      if (r.include && r.kind === "new") c.selNew += 1;
      if (r.include && isReturnKind(r.kind)) c.selReturn += 1;
    });
    return c;
  }, [rows]);

  const filteredRows = useMemo(() => {
    const f = FILTERS.find((x) => x.id === filter) || FILTERS[0];
    return rows.filter(f.match);
  }, [rows, filter]);

  if (!isOpen) return null;

  const handleClose = () => {
    if (importing) return; // no cerrar a media importación
    onClose();
  };

  // -------------------------------------------------- paso 1: archivo

  const handleFile = async (file) => {
    if (!file) return;
    setError("");
    setBusy("Leyendo archivo...");
    try {
      const parsed = await parseImportFile(file);
      if (!parsed.rows.length) throw new Error("EMPTY");
      setFileData(parsed);
      setFileName(file.name);
      setMapping(autoMapColumns(parsed.headers));
      setStep("mapping");
    } catch (err) {
      console.error(err);
      setError(
        err.message === "EMPTY"
          ? "El archivo no tiene filas de datos."
          : "No se pudo leer el archivo. Verifica que sea .csv, .xlsx o .xls.",
      );
    } finally {
      setBusy(null);
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    handleFile(e.dataTransfer.files?.[0]);
  };

  // -------------------------------------------------- paso 2: columnas

  const handleConfirmMapping = async () => {
    const missing = REQUIRED_FIELDS.filter((f) => !mapping[f.key]);
    if (missing.length) {
      setError(`Falta elegir la columna de: ${missing.map((f) => f.label).join(", ")}`);
      return;
    }
    setError("");
    setBusy("Revisando filas y buscando leads existentes...");
    try {
      const mapped = applyColumnMapping(fileData.rows, mapping);
      if (!mapped.length) throw new Error("EMPTY");

      const phones = [
        ...new Set(mapped.map((m) => m.data.phone).filter((p) => p && p.length >= 10)),
      ];
      let matchMap = {};
      if (phones.length) {
        const response = await checkDuplicatePhones(phones);
        if (response?.success === false) throw new Error(response.error);
        matchMap = response?.data || {};
      }

      setRows(buildReviewRows(mapped, matchMap, { allowedDepartments }));
      setFilter("all");
      setVisibleCount(PAGE_SIZE);
      setStep("review");
    } catch (err) {
      console.error(err);
      setError(
        err.message === "EMPTY"
          ? "Con este mapeo no quedó ninguna fila con nombre o teléfono."
          : "No se pudo verificar los teléfonos con el servidor. Intenta de nuevo.",
      );
    } finally {
      setBusy(null);
    }
  };

  // -------------------------------------------------- paso 3: revisión

  const updateRow = (id, patch) =>
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const visibleImportable = filteredRows.filter((r) => isImportable(r.kind));
  const allVisibleSelected =
    visibleImportable.length > 0 && visibleImportable.every((r) => r.include);

  const toggleAllVisible = (include) => {
    const ids = new Set(visibleImportable.map((r) => r.id));
    setRows((prev) => prev.map((r) => (ids.has(r.id) ? { ...r, include } : r)));
  };

  const applyBulkDate = (onlyReturns) => {
    if (!bulkDate) return;
    setRows((prev) =>
      prev.map((r) =>
        r.include && (!onlyReturns || isReturnKind(r.kind)) ? { ...r, dateInput: bulkDate } : r,
      ),
    );
  };

  const selectedTotal = counts.selNew + counts.selReturn;

  const handleImport = async () => {
    const items = rows
      .filter((r) => r.include && isImportable(r.kind))
      .map((r) => {
        const iso = fromInputDate(r.dateInput);
        return isReturnKind(r.kind)
          ? {
              kind: "returning",
              rowNumber: r.rowNumber,
              data: r.data,
              matchId: r.match.id,
              returnDate: iso,
            }
          : {
              kind: "new",
              rowNumber: r.rowNumber,
              data: { ...r.data, ...(iso && { date: iso }) },
            };
      });
    if (!items.length) return;

    setError("");
    try {
      const res = await onImport(items);
      setResult(res);
      setStep("done");
    } catch (err) {
      console.error(err);
      setError("La importación se interrumpió. Revisa la tabla antes de reintentar.");
    }
  };

  // -------------------------------------------------- paso 4: resultado

  const downloadFailed = () => {
    downloadCSV(
      ["Fila", "Nombre", "Teléfono", "Error"],
      result.failed.map((f) => [f.rowNumber ?? "", f.row?.fullName ?? "", f.row?.phone ?? "", f.error]),
      `errores_importacion_${Date.now()}.csv`,
    );
  };

  // -------------------------------------------------- render

  const allowedLabel = allowedDepartments
    ? DEPARTMENT_OPTIONS.filter((o) => allowedDepartments.includes(o.value))
        .map((o) => o.label)
        .join(", ")
    : null;

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-4xl p-6 max-h-[92vh] flex flex-col">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Importar leads</h3>
            {fileName && (
              <p className="text-xs text-gray-400 flex items-center gap-1">
                <FileSpreadsheet className="w-3.5 h-3.5" /> {fileName}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={importing}
            aria-label="Cerrar"
            className="disabled:opacity-30"
          >
            <X className="w-5 h-5 text-gray-400 hover:text-gray-600" />
          </button>
        </div>

        <Stepper current={step} />

        {error && (
          <div className="flex items-center gap-2 bg-red-50 text-red-600 text-sm px-3 py-2 rounded-md mb-4">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-y-auto">
          {/* ---------------- PASO 1 ---------------- */}
          {step === "upload" && (
            <div className="space-y-4">
              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                className={`flex flex-col items-center justify-center gap-2 border-2 border-dashed rounded-xl py-12 cursor-pointer transition-colors ${
                  dragging ? "border-brand bg-brand/5" : "border-gray-200 hover:border-brand"
                }`}
              >
                {busy ? (
                  <Loader2 className="w-8 h-8 text-brand animate-spin" />
                ) : (
                  <Upload className="w-8 h-8 text-gray-400" />
                )}
                <span className="text-sm text-gray-600 font-medium">
                  {busy || "Arrastra tu archivo aquí o haz clic para elegirlo"}
                </span>
                <span className="text-xs text-gray-400">.csv, .xlsx o .xls</span>
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={(e) => {
                    handleFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                  className="hidden"
                  disabled={!!busy}
                />
              </label>

              <div className="grid sm:grid-cols-2 gap-3 text-xs text-gray-500">
                <div className="bg-gray-50 rounded-lg p-3 space-y-1">
                  <p className="font-medium text-gray-700">Qué necesita el archivo</p>
                  <p>Columnas obligatorias: Nombre, Teléfono y Origen.</p>
                  <p>Si el teléfono ya existe se registra como reingreso, no como lead nuevo.</p>
                  {allowedLabel && <p>Solo se importan leads de: {allowedLabel}.</p>}
                </div>
                <div className="bg-gray-50 rounded-lg p-3 flex flex-col justify-between gap-2">
                  <p>
                    ¿Primera vez? Descarga la plantilla con los encabezados y un ejemplo.
                  </p>
                  <button
                    type="button"
                    onClick={downloadImportTemplate}
                    className="self-start flex items-center gap-2 text-sm text-brand hover:underline"
                  >
                    <Download className="w-4 h-4" /> Descargar plantilla CSV
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ---------------- PASO 2 ---------------- */}
          {step === "mapping" && fileData && (
            <div className="space-y-5">
              <p className="text-sm text-gray-500">
                Detectamos {fileData.rows.length} filas (encabezados en la fila{" "}
                {fileData.headerRowNumber}). Revisa que cada campo apunte a la columna correcta;
                las que reconocimos ya están elegidas.
              </p>

              <section className="space-y-2">
                <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Obligatorios
                </h4>
                {REQUIRED_FIELDS.map((field) => (
                  <MappingRow
                    key={field.key}
                    field={field}
                    headers={fileData.headers}
                    value={mapping[field.key]}
                    onChange={(v) => setMapping((m) => ({ ...m, [field.key]: v }))}
                    samples={getSampleValues(fileData.rows, mapping[field.key])}
                  />
                ))}
              </section>

              <section className="space-y-2">
                <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Opcionales · {OPTIONAL_FIELDS.filter((f) => mapping[f.key]).length} de{" "}
                  {OPTIONAL_FIELDS.length} elegidos
                </h4>
                {OPTIONAL_FIELDS.map((field) => (
                  <MappingRow
                    key={field.key}
                    field={field}
                    headers={fileData.headers}
                    value={mapping[field.key]}
                    onChange={(v) => setMapping((m) => ({ ...m, [field.key]: v }))}
                    samples={getSampleValues(fileData.rows, mapping[field.key])}
                  />
                ))}
              </section>
            </div>
          )}

          {/* ---------------- PASO 3 ---------------- */}
          {step === "review" && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <StatCard
                  label="Nuevos"
                  value={counts.new}
                  tone="text-green-600"
                  active={filter === "new"}
                  onClick={() => setFilter(filter === "new" ? "all" : "new")}
                />
                <StatCard
                  label="Reingresos"
                  value={counts.return}
                  tone="text-blue-600"
                  hint="Ya existen: se suma al historial"
                  active={filter === "return"}
                  onClick={() => setFilter(filter === "return" ? "all" : "return")}
                />
                <StatCard
                  label="Con advertencias"
                  value={counts.warnings}
                  tone="text-yellow-600"
                  hint="Se importan igual"
                  active={filter === "warnings"}
                  onClick={() => setFilter(filter === "warnings" ? "all" : "warnings")}
                />
                <StatCard
                  label="No se importan"
                  value={counts.skipped}
                  tone="text-red-500"
                  hint="Errores o repetidos"
                  active={filter === "skipped"}
                  onClick={() => setFilter(filter === "skipped" ? "all" : "skipped")}
                />
              </div>

              {counts.return > 0 && (
                <div className="flex flex-wrap items-center gap-2 bg-blue-50/60 border border-blue-100 rounded-lg px-3 py-2 text-xs text-blue-800">
                  <RefreshCcw className="w-3.5 h-3.5" />
                  <span>
                    La fecha de cada reingreso es la del archivo (o hoy si no trae). Para ponerlas
                    en otro mes:
                  </span>
                  <input
                    type="date"
                    value={bulkDate}
                    max={todayInputDate()}
                    onChange={(e) => setBulkDate(e.target.value)}
                    className="border border-blue-200 rounded px-1.5 py-0.5 bg-white text-gray-700"
                  />
                  <button
                    type="button"
                    onClick={() => applyBulkDate(true)}
                    className="px-2 py-0.5 rounded bg-blue-600 text-white hover:bg-blue-700"
                  >
                    Aplicar a reingresos
                  </button>
                  <button
                    type="button"
                    onClick={() => applyBulkDate(false)}
                    className="px-2 py-0.5 rounded border border-blue-300 hover:bg-white"
                  >
                    Aplicar a todos los seleccionados
                  </button>
                </div>
              )}

              <div className="border border-gray-100 rounded-md max-h-[42vh] overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 sticky top-0 z-10">
                    <tr className="text-left text-gray-500">
                      <th className="px-2 py-2 w-8">
                        <input
                          type="checkbox"
                          checked={allVisibleSelected}
                          disabled={!visibleImportable.length}
                          onChange={(e) => toggleAllVisible(e.target.checked)}
                          title="Seleccionar todos los visibles"
                        />
                      </th>
                      <th className="px-2 py-2 w-12">Fila</th>
                      <th className="px-2 py-2">Cliente</th>
                      <th className="px-2 py-2">Tipo</th>
                      <th className="px-2 py-2">Fecha</th>
                      <th className="px-2 py-2">Detalle</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRows.slice(0, visibleCount).map((row) => {
                      const meta = KIND_META[row.kind];
                      const importable = isImportable(row.kind);
                      return (
                        <tr
                          key={row.id}
                          className={`border-t border-gray-50 align-top ${
                            !row.include ? "bg-gray-50/70 text-gray-400" : ""
                          }`}
                        >
                          <td className="px-2 py-2">
                            <input
                              type="checkbox"
                              checked={row.include}
                              disabled={!importable}
                              onChange={(e) => updateRow(row.id, { include: e.target.checked })}
                            />
                          </td>
                          <td className="px-2 py-2 text-gray-400">{row.rowNumber}</td>
                          <td className="px-2 py-2">
                            <p className="font-medium text-gray-800">{row.data.fullName || "—"}</p>
                            <p className="text-gray-400">{row.data.phone || "sin teléfono"}</p>
                          </td>
                          <td className="px-2 py-2">
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-medium ${meta.className}`}
                            >
                              <meta.Icon className="w-3 h-3" />
                              {meta.label}
                            </span>
                          </td>
                          <td className="px-2 py-2">
                            {importable ? (
                              <div>
                                <input
                                  type="date"
                                  value={row.dateInput}
                                  max={todayInputDate()}
                                  disabled={!row.include}
                                  onChange={(e) => updateRow(row.id, { dateInput: e.target.value })}
                                  className="border border-gray-200 rounded px-1.5 py-0.5 text-gray-700 disabled:opacity-50"
                                />
                                <p className="text-[10px] text-gray-400 mt-0.5">
                                  {isReturnKind(row.kind) ? "Fecha del reingreso" : "Fecha del lead"}
                                  {!row.dateFromFile && " · no venía en el archivo"}
                                </p>
                              </div>
                            ) : (
                              <span className="text-gray-300">—</span>
                            )}
                          </td>
                          <td className="px-2 py-2 space-y-0.5 max-w-[280px]">
                            {row.errors.map((msg) => (
                              <p key={msg} className="text-red-500">{msg}</p>
                            ))}
                            {row.kind === "fileDuplicate" && (
                              <p className="text-gray-500">
                                Mismo teléfono que la fila {row.duplicateOfRow}; solo se importa la primera.
                              </p>
                            )}
                            {row.match && (
                              <p className="text-gray-600">
                                Existe: <span className="font-medium">{row.match.fullName}</span> ·{" "}
                                {row.match.department} · {row.match.status} · último contacto{" "}
                                {formatDate(row.match.lastContactAt || row.match.date)}
                                {row.kind === "recent" && (
                                  <span className="text-orange-600"> (hace {row.match.daysSince} días: ¿duplicado?)</span>
                                )}
                                {row.match.isTrash && (
                                  <span className="text-gray-500"> · estaba en basura, se restaura</span>
                                )}
                              </p>
                            )}
                            {row.warnings.map((msg) => (
                              <p key={msg} className="text-yellow-700">{msg}</p>
                            ))}
                          </td>
                        </tr>
                      );
                    })}
                    {filteredRows.length === 0 && (
                      <tr>
                        <td colSpan={6} className="text-center py-6 text-gray-400">
                          No hay filas en este filtro.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
                {filteredRows.length > visibleCount && (
                  <button
                    type="button"
                    onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                    className="w-full py-2 text-xs text-brand hover:bg-gray-50"
                  >
                    Mostrar {Math.min(PAGE_SIZE, filteredRows.length - visibleCount)} más (de{" "}
                    {filteredRows.length - visibleCount} restantes)
                  </button>
                )}
              </div>

              {importing && (
                <div className="text-sm text-gray-500">
                  Importando {importProgress.done} de {importProgress.total}...
                  <div className="w-full bg-gray-100 rounded-full h-1.5 mt-1">
                    <div
                      className="bg-brand h-1.5 rounded-full transition-all"
                      style={{
                        width: `${(importProgress.done / Math.max(importProgress.total, 1)) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ---------------- PASO 4 ---------------- */}
          {step === "done" && result && (
            <div className="space-y-4 py-2">
              <div className="text-center">
                <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto" />
                <p className="text-gray-700 mt-2 font-medium">Importación terminada</p>
              </div>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-lg bg-green-50 p-3">
                  <p className="text-2xl font-semibold text-green-600">{result.created.length}</p>
                  <p className="text-xs text-gray-500">Leads nuevos</p>
                </div>
                <div className="rounded-lg bg-blue-50 p-3">
                  <p className="text-2xl font-semibold text-blue-600">{result.reactivated.length}</p>
                  <p className="text-xs text-gray-500">Reingresos registrados</p>
                </div>
                <div className="rounded-lg bg-red-50 p-3">
                  <p className="text-2xl font-semibold text-red-500">{result.failed.length}</p>
                  <p className="text-xs text-gray-500">Fallaron</p>
                </div>
              </div>

              {result.failed.length > 0 && (
                <div className="border border-red-100 bg-red-50/50 rounded-md p-3 text-xs space-y-1">
                  <div className="flex justify-between items-center mb-1">
                    <p className="font-medium text-red-600">Filas que no se importaron</p>
                    <button
                      type="button"
                      onClick={downloadFailed}
                      className="flex items-center gap-1 text-brand hover:underline"
                    >
                      <Download className="w-3.5 h-3.5" /> Descargar errores
                    </button>
                  </div>
                  <div className="max-h-40 overflow-y-auto space-y-0.5">
                    {result.failed.map((f, i) => (
                      <p key={i} className="text-red-500">
                        Fila {f.rowNumber ?? "?"} · {f.row?.fullName || "Sin nombre"} (
                        {f.row?.phone || "sin teléfono"}): {f.error}
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ---------------- PIE ---------------- */}
        <div className="flex justify-between items-center pt-4 mt-4 border-t border-gray-100">
          <div>
            {step === "mapping" && (
              <button
                type="button"
                onClick={() => setStep("upload")}
                disabled={!!busy}
                className="text-sm text-gray-500 hover:underline"
              >
                ← Cambiar archivo
              </button>
            )}
            {step === "review" && (
              <button
                type="button"
                onClick={() => setStep("mapping")}
                disabled={importing}
                className="text-sm text-gray-500 hover:underline disabled:opacity-40"
              >
                ← Ajustar columnas
              </button>
            )}
            {step === "done" && (
              <button
                type="button"
                onClick={reset}
                className="text-sm text-gray-500 hover:underline"
              >
                Importar otro archivo
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            {step === "mapping" && (
              <button
                type="button"
                onClick={handleConfirmMapping}
                disabled={!!busy}
                className="flex items-center gap-2 px-4 py-2 text-sm bg-brand text-white rounded-md hover:bg-[#e8543b] disabled:opacity-50"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                {busy ? "Revisando..." : "Revisar filas"}
              </button>
            )}
            {step === "review" && (
              <>
                <span className="text-xs text-gray-500 hidden sm:inline">
                  {counts.selNew} nuevos · {counts.selReturn} reingresos
                </span>
                <button
                  type="button"
                  onClick={handleImport}
                  disabled={!selectedTotal || importing}
                  className="flex items-center gap-2 px-4 py-2 text-sm bg-brand text-white rounded-md hover:bg-[#e8543b] disabled:opacity-50"
                >
                  {importing && <Loader2 className="w-4 h-4 animate-spin" />}
                  {importing ? "Importando..." : `Importar ${selectedTotal}`}
                </button>
              </>
            )}
            {step === "done" && (
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 text-sm bg-brand text-white rounded-md hover:bg-[#e8543b]"
              >
                Cerrar
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
