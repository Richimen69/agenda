import React, { useMemo, useState } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
} from "@tanstack/react-table";
import { Plus, Upload as UploadIcon } from "lucide-react";
import { useLeadsTable } from "../../hooks/useLeadsTable";
import { buildAuxColumns } from "./auxColumns";
import { LeadsDataTable, buildActionColumns } from "./LeadsDataTable";
import { LeadTimelineModal } from "../modals/LeadTimelineModal";
import { CreateLeadModal } from "../modals/CreateLeadModal";
import { ImportLeadsModal } from "../modals/ImportLeadsModal";
import { debounce, AUX_DEPARTMENTS } from "../../utils/leadsHelpers";
import { TableToolbar } from "./TableToolbar";
import { getAuxTableFilters } from "../../utils/filterConfigs";

export const AuxTable = ({
  leads,
  onLeadsChange,
  user,
  users,
  selectedMonth,
  onMonthChange,
  onSearch,
}) => {
  const {
    data,
    updateCell,
    updateMultipleCells,
    addComment,
    addLead,
    removeLead,
    reactivateLead,
    bulkImportLeads,
    importProgress,
    creating,
  } = useLeadsTable(leads, onLeadsChange);

  const [timelineLeadId, setTimelineLeadId] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [columnFilters, setColumnFilters] = useState([]);

  const timelineLead = data.find((l) => l.id === timelineLeadId) || null;

  const FILTER_CONFIG_AUX = useMemo(
    () => getAuxTableFilters(users, AUX_DEPARTMENTS),
    [users],
  );

  const debouncedBackendSearch = useMemo(
    () => debounce((value) => onSearch(selectedMonth, value), 500),
    [selectedMonth, onSearch],
  );

  const columns = useMemo(
    () => [
      ...buildAuxColumns(updateCell, users, updateMultipleCells, AUX_DEPARTMENTS),
      ...buildActionColumns({ onOpenTimeline: setTimelineLeadId, onDelete: removeLead }),
    ],
    [updateCell, updateMultipleCells, users, removeLead],
  );

  const table = useReactTable({
    data,
    columns,
    getRowId: (lead) => String(lead.id),
    state: { columnFilters },
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 25 } },
    autoResetPageIndex: false,
  });

  return (
    <div className="min-h-screen p-4 lg:p-8 font-sans">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900 m-0 tracking-tight">Leads CRM</h2>
        <div className="flex gap-3 mt-4 sm:mt-0">
          <button
            type="button"
            className="flex items-center gap-2 px-5 py-2 bg-white border border-gray-200 text-gray-700 rounded-full text-sm font-medium hover:bg-gray-50 transition-colors shadow-sm"
            onClick={() => setImportModalOpen(true)}
          >
            <UploadIcon className="w-4 h-4" />
            Importar
          </button>
          <button
            type="button"
            disabled={creating}
            className="flex items-center gap-2 px-5 py-2 bg-brand text-white rounded-full text-sm font-medium hover:bg-[#e8543b] transition-colors shadow-sm disabled:opacity-50"
            onClick={() => setModalOpen(true)}
          >
            <Plus className="w-4 h-4" />
            Nuevo Lead
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] border border-gray-100 overflow-hidden">
        <TableToolbar
          searchPlaceholder="Buscar por cliente, teléfono, interés u origen..."
          onSearch={(e) => {
            table.setPageIndex(0);
            debouncedBackendSearch(e.target.value);
          }}
          selectedMonth={selectedMonth}
          onMonthChange={(month) => {
            table.setPageIndex(0);
            onMonthChange(month);
          }}
          filterConfig={FILTER_CONFIG_AUX}
          columnFilters={columnFilters}
          setColumnFilters={(updater) => {
            table.setPageIndex(0);
            setColumnFilters(updater);
          }}
        />
        <LeadsDataTable table={table} />
      </div>

      <LeadTimelineModal
        lead={timelineLead}
        isOpen={!!timelineLeadId}
        onClose={() => setTimelineLeadId(null)}
        onAddComment={addComment}
        user={user}
        onToggleTrash={(lead) => updateCell(lead.id, "isTrash", !lead.isTrash)}
      />
      <CreateLeadModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreate={addLead}
        onReactivate={reactivateLead}
        creating={creating}
        allowedDepartments={AUX_DEPARTMENTS}
      />
      <ImportLeadsModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onImport={bulkImportLeads}
        importProgress={importProgress}
        allowedDepartments={AUX_DEPARTMENTS}
      />
    </div>
  );
};
