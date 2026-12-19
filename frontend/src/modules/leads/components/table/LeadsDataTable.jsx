import React, { useEffect } from "react";
import { flexRender } from "@tanstack/react-table";
import { ChevronLeft, ChevronRight, MessageSquareText, Trash2 } from "lucide-react";
import { getRowClass } from "../../utils/leadsHelpers";

/** Columnas de acciones al final de la tabla (bitácora y, opcionalmente, borrar) */
export function buildActionColumns({ onOpenTimeline, onDelete }) {
  const columns = [
    {
      id: "timeline",
      header: () => <span></span>,
      cell: ({ row }) => {
        const total = row.original.comments?.length || 0;
        return (
          <button
            type="button"
            className="relative flex items-center justify-center px-2"
            onClick={() => onOpenTimeline(row.original.id)}
            title="Ver bitácora"
          >
            <MessageSquareText className="w-4 h-4 text-gray-400 hover:text-brand cursor-pointer" />
            {total > 1 && (
              <span className="absolute -top-1.5 right-0 min-w-[14px] h-[14px] px-0.5 rounded-full bg-gray-200 text-[9px] leading-[14px] text-gray-600 text-center">
                {total}
              </span>
            )}
          </button>
        );
      },
    },
  ];

  if (onDelete) {
    columns.push({
      id: "actions",
      header: () => <span></span>,
      cell: ({ row }) => (
        <button
          type="button"
          className="flex justify-end items-center px-2"
          onClick={() => onDelete(row.original.id)}
          title="Eliminar lead"
        >
          <Trash2 className="w-4 h-4 text-gray-400 hover:text-red-500 cursor-pointer" />
        </button>
      ),
    });
  }
  return columns;
}

/** Cuerpo de tabla + paginación compartido por AllTable y AuxTable */
export const LeadsDataTable = ({ table }) => {
  const rows = table.getRowModel().rows;
  const columnCount = table.getVisibleLeafColumns().length;
  const pageIndex = table.getState().pagination.pageIndex;
  const pageCount = table.getPageCount() || 1;
  useEffect(() => {
    if (pageIndex > 0 && pageIndex >= pageCount) table.setPageIndex(0);
  }, [pageIndex, pageCount, table]);
  const filteredCount = table.getFilteredRowModel().rows.length;

  return (
    <>
      <div className="overflow-x-auto">
        <table className="min-w-max w-full text-left whitespace-nowrap">
          <thead className="bg-white border-b border-gray-100">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => (
                  <th
                    key={header.id}
                    className="px-4 py-4 text-[11px] font-semibold text-gray-500 uppercase tracking-wider"
                  >
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-gray-50">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columnCount} className="text-center py-10 text-gray-400 text-sm">
                  No se encontraron leads.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr
                  key={row.id}
                  className={`${getRowClass(row.original)} transition-colors duration-150 ease-in-out group`}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-2.5">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="p-4 border-t border-gray-100 flex flex-col sm:flex-row justify-between items-center text-[13px] text-gray-500 gap-4">
        <div>
          Mostrando <span className="font-medium text-brand">{rows.length}</span> de{" "}
          <span className="font-medium">{filteredCount}</span> registros
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            className="w-8 h-8 flex items-center justify-center rounded border border-gray-200 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-2">
            Página {pageIndex + 1} de {pageCount}
          </span>
          <button
            type="button"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            className="w-8 h-8 flex items-center justify-center rounded border border-gray-200 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          Ir a pág.
          <input
            key={pageIndex}
            type="number"
            min={1}
            max={pageCount}
            defaultValue={pageIndex + 1}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                const page = Number(e.target.value) - 1;
                table.setPageIndex(Math.max(0, Math.min(page, pageCount - 1)));
              }
            }}
            className="w-14 h-8 border border-gray-200 rounded text-center outline-none focus:border-brand text-gray-700"
          />
        </div>
      </div>
    </>
  );
};
