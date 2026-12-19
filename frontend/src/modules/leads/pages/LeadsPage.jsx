import React, { useMemo, useState } from "react";
import { AllTable } from "../components/table/AllTable";
import { AuxTable } from "../components/table/AuxTable";
import { Star } from "lucide-react";

export default function LeadsPage({
  leads,
  leadsMonth,
  fetchLeadsByMonth,
  onLeadsChange,
  authUser,
  users,
}) {
  const [showHighlighted, setShowHighlighted] = useState(false);

  // Memo: antes se creaba un arreglo nuevo en cada render y useLeadsTable
  // reiniciaba su estado local, borrando ediciones recién hechas.
  const displayedLeads = useMemo(
    () => (showHighlighted ? (leads || []).filter((l) => l.isHighlighted) : leads),
    [leads, showHighlighted],
  );

  const isAdmin = authUser?.moduleRoles?.includes("LEADS_ADMIN");
  const TableComponent = isAdmin ? AllTable : AuxTable;

  const showAll = () => {
    if (!showHighlighted) return;
    setShowHighlighted(false);
    // "En seguimiento" carga todo el historial; al regresar se vuelve a pedir el mes actual
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    fetchLeadsByMonth(/^\d{4}-\d{2}$/.test(leadsMonth || "") ? leadsMonth : currentMonth, "");
  };

  const showFollowUp = () => {
    if (showHighlighted) return;
    setShowHighlighted(true);
    fetchLeadsByMonth("all", "");
  };

  return (
    <div className="animate-fade-in w-full">
      <div className="flex items-center gap-2 px-4 lg:px-8">
        <button
          type="button"
          onClick={showAll}
          className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-300 ease-in-out cursor-pointer ${
            !showHighlighted
              ? "bg-brand text-white shadow-md transform scale-105"
              : "bg-gray-100 text-gray-500 hover:bg-gray-200 hover:text-gray-700"
          }`}
        >
          Todos los Leads
        </button>
        <button
          type="button"
          onClick={showFollowUp}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all duration-300 ease-in-out cursor-pointer ${
            showHighlighted
              ? "bg-purple-500 text-white shadow-md transform scale-105"
              : "bg-gray-100 text-gray-500 hover:bg-gray-200 hover:text-gray-700"
          }`}
        >
          <Star
            className={`w-4 h-4 transition-all duration-300 ease-in-out ${
              showHighlighted ? "fill-white text-white" : "text-gray-500"
            }`}
          />
          En seguimiento
        </button>
      </div>

      <div key={showHighlighted ? "destacados" : "todos"} className="animate-fade-in">
        <TableComponent
          leads={displayedLeads}
          onLeadsChange={onLeadsChange}
          user={authUser}
          users={users}
          selectedMonth={leadsMonth}
          onMonthChange={(newMonth) => fetchLeadsByMonth(newMonth, "")}
          onSearch={fetchLeadsByMonth}
        />
      </div>
    </div>
  );
}
