import { Router } from "express";
import { requireModuleAccess } from "../../shared/auth/auth.middleware.js";
import {
  getLeads,
  getRecoveryLeads,
  createLead,
  updateLead,
  addComment,
  deleteLead,
  checkDuplicatePhones,
  reactivateLead,
  getCampaignResults,
} from "./leads.controller.js";
import {
  getGeneratedAmount,
  getLeadsCount,
  getRecoveryFunnel,
  getDigitalFunnel,
  getInterestResults,
} from "./kpi.controller.js";

// Ajusta estas listas si otros roles necesitan entrar.
// Quien no es LEADS_ADMIN solo ve NUEVOS / SEMINUEVOS / DIGITAL (ver utils/leadAccess.js).
const READ_ROLES = ["LEADS_ADMIN", "LEADS_AUX", "LEADS_RESPONSABLE", "LEADS"];
const WRITE_ROLES = ["LEADS_ADMIN", "LEADS_AUX"];
const KPI_ROLES = ["LEADS_ADMIN", "LEADS_AUX", "DIRECCION", "MARKETING"];

const canRead = requireModuleAccess(...READ_ROLES);
const canWrite = requireModuleAccess(...WRITE_ROLES);
const canSeeKpis = requireModuleAccess(...KPI_ROLES);
const adminOnly = requireModuleAccess("LEADS_ADMIN");

const router = Router();

// Rutas fijas antes de las rutas con :id
router.get("/", canWrite, getLeads);
router.get("/recovery", canWrite, getRecoveryLeads);
router.post("/check-duplicates", canWrite, checkDuplicatePhones);

router.get("/dashboard/interests", canSeeKpis, getInterestResults);
router.get("/dashboard/campaigns", canSeeKpis, getCampaignResults);
router.get("/dashboard/recovery", canSeeKpis, getRecoveryFunnel);
router.get("/dashboard/digital-funnel", canSeeKpis, getDigitalFunnel);
router.get("/kpi/generated-amount", canSeeKpis, getGeneratedAmount);
router.get("/kpi/leads-count", canSeeKpis, getLeadsCount);

router.post("/", canWrite, createLead);
router.put("/:id", canWrite, updateLead);
router.delete("/:id", canWrite, deleteLead);
router.post("/:id/reactivate", canWrite, reactivateLead);
router.post("/:leadId/comments", canWrite, addComment);

export default router;
