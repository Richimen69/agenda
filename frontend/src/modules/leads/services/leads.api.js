import { fetchJSON, API_URL } from "@core/http";

/** department puede ser string o array; si viene vacío no se agrega el parámetro */
const departmentParam = (department) => {
  const value = Array.isArray(department) ? department.join(",") : department;
  return value ? `&department=${encodeURIComponent(value)}` : "";
};

export const getLeads = async (filters = {}) => {
  const { start, end, q, destacados } = filters;
  const params = new URLSearchParams();

  if (q) params.append("q", q);
  if (start) params.append("start", start);
  if (end) params.append("end", end);
  if (destacados) params.append("destacados", "true");

  const queryString = params.toString() ? `?${params.toString()}` : "";
  return await fetchJSON(`${API_URL}/leads${queryString}`, "GET");
};

export const deleteLead = async (leadId) =>
  fetchJSON(`${API_URL}/leads/${leadId}`, "DELETE");

export const updateLead = async (leadId, data) =>
  fetchJSON(`${API_URL}/leads/${leadId}`, "PUT", data);

export const createLead = async (data) =>
  fetchJSON(`${API_URL}/leads`, "POST", data);

export const checkDuplicatePhones = async (phones) =>
  fetchJSON(`${API_URL}/leads/check-duplicates`, "POST", { phones });

/**
 * payload: { newInterest?, newSource?, note?, returnDate? (ISO) }
 */
export const reactivateLead = async (leadId, payload) =>
  fetchJSON(`${API_URL}/leads/${leadId}/reactivate`, "POST", payload);

export const addLeadComment = async (leadId, payload) =>
  fetchJSON(`${API_URL}/leads/${leadId}/comments`, "POST", payload);

export const getCampaignResults = async (month, department) =>
  fetchJSON(
    `${API_URL}/leads/dashboard/campaigns?month=${month}${departmentParam(department)}`,
    "GET",
  );

export const getRecoveryFunnel = async (month) =>
  fetchJSON(`${API_URL}/leads/dashboard/recovery?month=${month}`, "GET");

export const getDigitalFunnel = async (month, department) =>
  fetchJSON(
    `${API_URL}/leads/dashboard/digital-funnel?month=${month}${departmentParam(department)}`,
    "GET",
  );

export const getAmount = async (month, department) =>
  fetchJSON(
    `${API_URL}/leads/kpi/generated-amount?month=${month}${departmentParam(department)}`,
    "GET",
  );

export const getLeadCount = async (month) =>
  fetchJSON(`${API_URL}/leads/kpi/leads-count?month=${month}`, "GET");

export const getInterestResults = async (month, department) =>
  fetchJSON(
    `${API_URL}/leads/dashboard/interests?month=${month}${departmentParam(department)}`,
    "GET",
  );
