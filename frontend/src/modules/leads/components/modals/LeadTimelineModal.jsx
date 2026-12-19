import React, { useEffect, useState } from "react";
import { X, PlusCircle, Bot, User, Ban, RefreshCcw, RotateCcw } from "lucide-react";

const formatDateTime = (value) =>
  new Date(value).toLocaleString("es-MX", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const COMMENT_STYLES = {
  SYSTEM_REACTIVATED: { Icon: RefreshCcw, bubble: "bg-orange-50", icon: "text-brand" },
  SYSTEM_CREATED: { Icon: Bot, bubble: "bg-gray-100", icon: "text-gray-400" },
  SYSTEM_STATUS_CHANGE: { Icon: Bot, bubble: "bg-gray-100", icon: "text-gray-400" },
};

/**
 * onToggleTrash(lead) es opcional: si no se pasa, el botón no aparece.
 */
export const LeadTimelineModal = ({ lead, isOpen, onClose, onAddComment, user, onToggleTrash }) => {
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  // La nota en borrador no se "pasa" a otro lead
  useEffect(() => {
    setNote("");
  }, [lead?.id]);

  if (!isOpen || !lead) return null;

  const sortedComments = [...(lead.comments || [])].sort(
    (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
  );

  const handleAdd = async () => {
    const text = note.trim();
    if (!text || saving) return; // evita doble envío con Enter
    setSaving(true);
    try {
      const ok = await onAddComment(lead.id, text, user?.name);
      if (ok) setNote("");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleTrash = () => {
    const message = lead.isTrash
      ? "¿Restaurar este lead (quitar de basura)?"
      : "¿Marcar este lead como basura? Dejará de contar en los KPIs.";
    if (window.confirm(message)) {
      onToggleTrash(lead);
      if (!lead.isTrash) onClose();
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg p-6 max-h-[85vh] flex flex-col">
        <div className="flex justify-between items-start mb-4 gap-3">
          <div className="min-w-0">
            <h3 className="text-lg font-semibold text-gray-900 truncate">{lead.fullName}</h3>
            <p className="text-xs text-gray-400">
              {lead.phone || "Sin teléfono"} · Bitácora de seguimiento
              {lead.isTrash && <span className="ml-2 text-red-500 font-medium">· En basura</span>}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onToggleTrash && (
              <button
                type="button"
                onClick={handleToggleTrash}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                  lead.isTrash
                    ? "text-gray-700 bg-gray-100 hover:bg-gray-200"
                    : "text-red-600 bg-red-50 hover:bg-red-100"
                }`}
              >
                {lead.isTrash ? (
                  <>
                    <RotateCcw className="w-3.5 h-3.5" /> Restaurar
                  </>
                ) : (
                  <>
                    <Ban className="w-3.5 h-3.5" /> Marcar como basura
                  </>
                )}
              </button>
            )}
            <button type="button" onClick={onClose} className="p-1" aria-label="Cerrar">
              <X className="w-5 h-5 text-gray-400 hover:text-gray-600 cursor-pointer" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {sortedComments.length === 0 && (
            <p className="text-sm text-gray-400 text-center py-8">Sin actividad registrada aún.</p>
          )}
          {sortedComments.map((comment) => {
            const isSystem = comment.author === "Sistema";
            const style =
              COMMENT_STYLES[comment.type] ||
              (isSystem
                ? { Icon: Bot, bubble: "bg-gray-100", icon: "text-gray-400" }
                : { Icon: User, bubble: "bg-blue-50", icon: "text-blue-500" });
            const { Icon } = style;
            return (
              <div key={comment.id} className="flex gap-3">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${style.bubble}`}
                >
                  <Icon className={`w-3.5 h-3.5 ${style.icon}`} />
                </div>
                <div className="flex-1 border-b border-gray-50 pb-3">
                  <p className="text-sm text-gray-700 whitespace-pre-wrap">{comment.text}</p>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    {formatDateTime(comment.createdAt)} · {comment.author}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-4 border-t border-gray-100 mt-3 flex gap-2">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            placeholder="Agregar nota de seguimiento..."
            className="flex-1 border border-gray-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-brand"
          />
          <button
            type="button"
            onClick={handleAdd}
            disabled={saving || !note.trim()}
            className="flex items-center gap-1 px-3 py-2 bg-brand text-white rounded-md text-sm disabled:opacity-50 cursor-pointer"
            aria-label="Agregar nota"
          >
            <PlusCircle className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
