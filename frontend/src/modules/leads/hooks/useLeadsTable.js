import { useState, useEffect, useCallback, useRef } from "react";
import {
  deleteLead,
  updateLead,
  createLead,
  reactivateLead as reactivateLeadApi,
  addLeadComment as addLeadCommentApi,
} from "../services/leads.api";
import { sanitizeForPrisma } from "../utils/importHelpers";

const IMPORT_CONCURRENCY = 4;

// Campos que el servidor puede recalcular al guardar (se toman de su respuesta)
const SERVER_DERIVED_FIELDS = [
  "comments",
  "recoveryStatus",
  "needsRecovery",
  "lastReturnedAt",
  "isReturning",
  "updatedAt",
];

/** Cuerpo del error, sea que fetchJSON lance estilo axios o devuelva el JSON */
const readErrorBody = (error) =>
  error?.response?.data ?? error?.data ?? error?.body ?? null;

const errorMessage = (error, fallback) =>
  readErrorBody(error)?.error || error?.message || fallback;

/** Ejecuta worker sobre items con N tareas en paralelo */
async function runPool(items, limit, worker) {
  let next = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      await worker(items[index], index);
    }
  });
  await Promise.all(runners);
}

/** Inserta/actualiza leads por id conservando el orden actual */
const upsertLeads = (prev, incoming, { prepend = true } = {}) => {
  if (!incoming.length) return prev;
  const byId = new Map(incoming.map((l) => [l.id, l]));
  const updated = prev.map((lead) =>
    byId.has(lead.id) ? { ...lead, ...byId.get(lead.id) } : lead,
  );
  const existingIds = new Set(prev.map((l) => l.id));
  const newOnes = incoming.filter((l) => !existingIds.has(l.id));
  return prepend ? [...newOnes, ...updated] : [...updated, ...newOnes];
};

/**
 * Estado local de la tabla de leads. Todas las operaciones usan el id del lead
 * (no el índice de fila), así ordenar/filtrar/importar no desalinea nada.
 */
export function useLeadsTable(leads, onLeadsChange) {
  const [data, setData] = useState([]);
  const [creating, setCreating] = useState(false);
  const [importProgress, setImportProgress] = useState(null); // { done, total }

  // Referencia al estado actual para callbacks estables (sin depender de [data])
  const dataRef = useRef(data);
  dataRef.current = data;

  useEffect(() => {
    if (leads) setData(leads);
  }, [leads]);

  const patchLead = useCallback((leadId, patch) => {
    setData((old) => old.map((row) => (row.id === leadId ? { ...row, ...patch } : row)));
  }, []);

  /**
   * Actualiza varios campos con optimistic update. Si falla revierte SOLO esos campos.
   */
  const updateMultipleCells = useCallback(
    async (leadId, updates) => {
      const current = dataRef.current.find((l) => l.id === leadId);
      if (!current) return false;

      const previous = Object.fromEntries(
        Object.keys(updates).map((key) => [key, current[key]]),
      );
      patchLead(leadId, updates);

      try {
        const response = await updateLead(leadId, updates);
        if (!response?.success) {
          throw new Error(response?.error || "Respuesta inválida del servidor");
        }
        if (response.data) {
          const serverPatch = Object.fromEntries(
            SERVER_DERIVED_FIELDS.filter((k) => k in response.data).map((k) => [
              k,
              response.data[k],
            ]),
          );
          patchLead(leadId, serverPatch);
        }
        return true;
      } catch (error) {
        console.error("Fallo al guardar en BD", error);
        patchLead(leadId, previous);
        alert(
          `No se pudo guardar el cambio: ${errorMessage(error, "error de conexión")}. Se revirtió.`,
        );
        return false;
      }
    },
    [patchLead],
  );

  const updateCell = useCallback(
    (leadId, columnId, value) => updateMultipleCells(leadId, { [columnId]: value }),
    [updateMultipleCells],
  );

  /**
   * Devuelve { ok: true, lead } | { ok: false, duplicate } | { ok: false }
   * duplicate = lead existente cuando el servidor responde 409 DUPLICATE_PHONE
   */
  const addLead = useCallback(async (formData) => {
    setCreating(true);
    try {
      const response = await createLead(formData);
      if (!response?.success) {
        if (response?.code === "DUPLICATE_PHONE") {
          return { ok: false, duplicate: response.data };
        }
        throw new Error(response?.error || "Error al crear el registro");
      }
      setData((prev) => upsertLeads(prev, [response.data]));
      return { ok: true, lead: response.data };
    } catch (error) {
      const body = readErrorBody(error);
      if (body?.code === "DUPLICATE_PHONE") return { ok: false, duplicate: body.data };
      console.error("Fallo al crear lead", error);
      alert(`No se pudo crear el lead: ${errorMessage(error, "revisa la conexión")}`);
      return { ok: false };
    } finally {
      setCreating(false);
    }
  }, []);

  const removeLead = useCallback(
    async (leadId) => {
      if (!window.confirm("¿Seguro que quieres borrar este lead? No se puede deshacer.")) {
        return;
      }
      const backup = dataRef.current;
      setData((old) => old.filter((row) => row.id !== leadId));
      try {
        await deleteLead(leadId);
        onLeadsChange?.();
      } catch (error) {
        console.error("Error al borrar lead", error);
        setData(backup);
        alert(`No se pudo borrar el lead: ${errorMessage(error, "error de conexión")}`);
      }
    },
    [onLeadsChange],
  );

  /** payload: { newInterest?, newSource?, note?, returnDate? } */
  const reactivateLead = useCallback(async (leadId, payload) => {
    setCreating(true);
    try {
      const response = await reactivateLeadApi(leadId, payload);
      if (!response?.success) throw new Error(response?.error || "Error al reactivar");
      setData((prev) => upsertLeads(prev, [response.data]));
      return true;
    } catch (error) {
      console.error("Fallo al reactivar lead", error);
      alert(`No se pudo registrar el reingreso: ${errorMessage(error, "revisa la conexión")}`);
      return false;
    } finally {
      setCreating(false);
    }
  }, []);

  const addComment = useCallback(async (leadId, text, author) => {
    try {
      const response = await addLeadCommentApi(leadId, { text, author });
      // El endpoint devuelve el comentario directo; se acepta también { success, data }
      const comment = response?.success && response?.data ? response.data : response;
      if (!comment?.id) throw new Error("Respuesta inválida del servidor");
      setData((prev) =>
        prev.map((row) =>
          row.id === leadId
            ? { ...row, comments: [...(row.comments || []), comment] }
            : row,
        ),
      );
      return true;
    } catch (error) {
      console.error("Fallo al agregar comentario", error);
      alert("No se pudo guardar el comentario.");
      return false;
    }
  }, []);

  const createInitialComments = async (leadId, comments) => {
    const created = [];
    for (const comment of comments || []) {
      try {
        const response = await addLeadCommentApi(leadId, { text: comment.text });
        const saved = response?.success && response?.data ? response.data : response;
        if (saved?.id) created.push(saved);
      } catch (err) {
        // un comentario fallido no truena la importación
        console.error(`No se pudo crear comentario para lead ${leadId}:`, err);
      }
    }
    return created;
  };

  /**
   * items: [{ kind: "new" | "returning", rowNumber, data, matchId?, returnDate? }]
   * Devuelve { created, reactivated, failed: [{ rowNumber, row, error, status }] }
   */
  const bulkImportLeads = useCallback(async (items) => {
    const results = { created: [], reactivated: [], failed: [] };
    let done = 0;
    setImportProgress({ done: 0, total: items.length });

    await runPool(items, IMPORT_CONCURRENCY, async (item) => {
      try {
        if (item.kind === "returning") {
          const { interest, source } = item.data;
          const response = await reactivateLeadApi(item.matchId, {
            newInterest: interest || undefined,
            newSource: source && source !== "SIN ORIGEN" ? source : undefined,
            returnDate: item.returnDate || undefined,
            note: `Reingreso vía importación${interest ? `: ${interest}` : ""}`,
          });
          if (!response?.success) {
            throw new Error(response?.error || "Error al registrar el reingreso");
          }
          const extra = await createInitialComments(item.matchId, item.data.comments);
          results.reactivated.push({
            ...response.data,
            comments: [...(response.data.comments || []), ...extra],
          });
        } else {
          const response = await createLead(sanitizeForPrisma(item.data));
          if (!response?.success) {
            throw new Error(response?.error || "Respuesta inválida del servidor");
          }
          const extra = await createInitialComments(response.data.id, item.data.comments);
          results.created.push({
            ...response.data,
            comments: [...(response.data.comments || []), ...extra],
          });
        }
      } catch (error) {
        results.failed.push({
          rowNumber: item.rowNumber,
          row: item.data,
          error: errorMessage(error, "Error desconocido"),
          status: error?.response?.status ?? error?.status,
        });
      } finally {
        done += 1;
        setImportProgress({ done, total: items.length });
      }
    });

    results.failed.sort((a, b) => (a.rowNumber ?? 0) - (b.rowNumber ?? 0));
    setData((prev) => upsertLeads(prev, [...results.created, ...results.reactivated]));
    setImportProgress(null);
    return results;
  }, []);

  return {
    data,
    updateCell,
    updateMultipleCells,
    addLead,
    removeLead,
    creating,
    reactivateLead,
    bulkImportLeads,
    importProgress,
    addComment,
  };
}
