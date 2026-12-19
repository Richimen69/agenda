import prisma from "#config/prisma";
import {
  sanitizeLeadInput,
  normalizePhone,
  parseDateInput,
} from "./utils/leadSanitizer.js";
import {
  allowedDepartmentsFor,
  canAccessDepartment,
  authorName,
  monthRange,
  formatBusinessDate,
  isNotFoundError,
} from "./utils/leadAccess.js";

export const VENTA_AUTO_LOCK_DEPARTMENTS = [
  "SERVICIO",
  "REFACCIONES",
  "DIGITAL",
];

const DUPLICATE_WINDOW_DAYS = 30;
const MAX_PHONES_PER_CHECK = 5000;
const DAY_MS = 86400000;
const SYSTEM_AUTHOR = "Sistema";

const DUPLICATE_SELECT = {
  id: true,
  phone: true,
  date: true,
  lastReturnedAt: true,
  status: true,
  department: true,
  fullName: true,
  isTrash: true,
  isReturning: true,
};

// ---------------------------------------------------------------- helpers

const parseId = (raw) => {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const findLeadWithComments = (id) =>
  prisma.lead.findUnique({
    where: { id },
    include: { comments: { orderBy: { createdAt: "asc" } } },
  });

/**
 * Carga el lead de req.params y valida que el usuario tenga acceso a su departamento.
 * Si algo falla responde y devuelve null.
 */
async function loadLeadForUser(req, res) {
  const id = parseId(req.params.id ?? req.params.leadId);
  if (!id) {
    res.status(400).json({ success: false, error: "ID de lead inválido" });
    return null;
  }
  const lead = await prisma.lead.findUnique({ where: { id } });
  if (!lead) {
    res.status(404).json({ success: false, error: "Lead no encontrado" });
    return null;
  }
  if (!canAccessDepartment(req.user, lead.department)) {
    res
      .status(403)
      .json({ success: false, error: "No tienes acceso a este lead" });
    return null;
  }
  return lead;
}

/** Fecha del último contacto: la más reciente entre la fecha del lead y su último reingreso */
const lastContactDate = (lead) =>
  lead.lastReturnedAt && lead.lastReturnedAt > lead.date
    ? lead.lastReturnedAt
    : lead.date;

function toDuplicateMatch(lead) {
  const lastContactAt = lastContactDate(lead);
  const daysSince = Math.max(
    0,
    Math.floor((Date.now() - new Date(lastContactAt).getTime()) / DAY_MS),
  );
  return {
    ...lead,
    lastContactAt,
    daysSince,
    isRecent: daysSince <= DUPLICATE_WINDOW_DAYS,
  };
}

/** Si hay varios leads con el mismo teléfono: prioriza el que no está en basura y luego el más reciente */
const isBetterMatch = (candidate, current) => {
  if (!current) return true;
  if (current.isTrash !== candidate.isTrash) return !candidate.isTrash;
  return new Date(candidate.lastContactAt) > new Date(current.lastContactAt);
};

// ---------------------------------------------------------------- CRUD

export const createLead = async (req, res) => {
  try {
    const data = sanitizeLeadInput(req.body);

    if (!data.fullName || !data.source) {
      return res
        .status(400)
        .json({ success: false, error: "Nombre y origen son obligatorios" });
    }
    if (data.department && !canAccessDepartment(req.user, data.department)) {
      return res.status(403).json({
        success: false,
        error: `No puedes crear leads en el área ${data.department}`,
      });
    }

    // Candado del lado del servidor: un teléfono existente se registra como reingreso
    if (data.phone) {
      const existing = await prisma.lead.findMany({
        where: { phone: data.phone },
        select: DUPLICATE_SELECT,
      });
      const match = existing
        .map(toDuplicateMatch)
        .reduce((best, m) => (isBetterMatch(m, best) ? m : best), null);
      if (match) {
        return res.status(409).json({
          success: false,
          code: "DUPLICATE_PHONE",
          error: `Ya existe un lead con ese teléfono (${match.fullName}). Regístralo como reingreso.`,
          data: match,
        });
      }
    }

    const lead = await prisma.$transaction(async (tx) => {
      const created = await tx.lead.create({ data });
      await tx.leadComment.create({
        data: {
          leadId: created.id,
          text: `Lead creado por ${authorName(req.user)} (origen: ${created.source})`,
          author: SYSTEM_AUTHOR,
          type: "SYSTEM_CREATED",
        },
      });
      return created;
    });

    res
      .status(201)
      .json({ success: true, data: await findLeadWithComments(lead.id) });
  } catch (error) {
    console.error("ERROR createLead:", error);
    res.status(500).json({ success: false, error: "Error al crear el lead" });
  }
};

export const updateLead = async (req, res) => {
  try {
    const existing = await loadLeadForUser(req, res);
    if (!existing) return;

    const data = sanitizeLeadInput(req.body);
    if (Object.keys(data).length === 0) {
      return res
        .status(400)
        .json({ success: false, error: "No hay cambios válidos" });
    }
    if (data.department && !canAccessDepartment(req.user, data.department)) {
      return res.status(403).json({
        success: false,
        error: `No puedes mover leads al área ${data.department}`,
      });
    }

    const becameAssigned =
      !!data.assignment && !existing.assignment?.trim();
    if (becameAssigned) {
      data.recoveryStatus = "EN_SEGUIMIENTO";
      data.needsRecovery = true;
    }

    const markedReturning = data.isReturning === true && !existing.isReturning;
    if (markedReturning && !data.lastReturnedAt) data.lastReturnedAt = new Date();

    const returnDateChanged =
      !markedReturning &&
      data.lastReturnedAt instanceof Date &&
      (!existing.lastReturnedAt ||
        data.lastReturnedAt.getTime() !== existing.lastReturnedAt.getTime());

    await prisma.$transaction(async (tx) => {
      await tx.lead.update({ where: { id: existing.id }, data });

      const addSystemComment = (text, type, createdAt) =>
        tx.leadComment.create({
          data: {
            leadId: existing.id,
            text,
            author: SYSTEM_AUTHOR,
            type,
            ...(createdAt && { createdAt }),
          },
        });

      if (becameAssigned && existing.recoveryStatus !== "EN_SEGUIMIENTO") {
        await addSystemComment(
          `Asignado a ${data.assignment} (en seguimiento)`,
          "USER_NOTE",
        );
      }

      if (data.status && data.status !== existing.status) {
        await addSystemComment(
          `Estado cambiado de ${existing.status} a ${data.status}`,
          "SYSTEM_STATUS_CHANGE",
        );
      }

      if (markedReturning) {
        await addSystemComment(
          `Marcado manualmente como reingreso por ${authorName(req.user)}`,
          "SYSTEM_REACTIVATED",
          data.lastReturnedAt,
        );
      }

      // La fecha de reingreso vive en el comentario SYSTEM_REACTIVATED (los KPIs y el
      // filtro por mes la leen de ahí), así que se mueve junto con lastReturnedAt.
      if (returnDateChanged) {
        const lastReturn = await tx.leadComment.findFirst({
          where: { leadId: existing.id, type: "SYSTEM_REACTIVATED" },
          orderBy: { createdAt: "desc" },
        });
        if (lastReturn) {
          await tx.leadComment.update({
            where: { id: lastReturn.id },
            data: { createdAt: data.lastReturnedAt },
          });
        } else {
          await addSystemComment(
            "Reingreso (fecha capturada manualmente)",
            "SYSTEM_REACTIVATED",
            data.lastReturnedAt,
          );
        }
        await addSystemComment(
          `Fecha de reingreso ajustada a ${formatBusinessDate(data.lastReturnedAt)} por ${authorName(req.user)}`,
          "USER_NOTE",
        );
      }

      if (data.lostReason && data.lostReason !== existing.lostReason) {
        await addSystemComment(`Motivo (R2): ${data.lostReason}`, "USER_NOTE");
      }
    });

    res.json({ success: true, data: await findLeadWithComments(existing.id) });
  } catch (error) {
    if (isNotFoundError(error)) {
      return res
        .status(404)
        .json({ success: false, error: "Lead no encontrado" });
    }
    console.error("ERROR updateLead:", error);
    res
      .status(500)
      .json({ success: false, error: "Error al actualizar el lead" });
  }
};

export const getLeads = async (req, res) => {
  try {
    const { start, end, q, destacados } = req.query;
    const where = {};

    const allowed = allowedDepartmentsFor(req.user);
    if (allowed) where.department = { in: allowed };

    if (destacados === "true") where.isHighlighted = true;

    const search = typeof q === "string" ? q.trim() : "";

    // Con búsqueda se ignora el mes y se busca en todo el historial
    if (search) {
      const or = [
        { fullName: { contains: search, mode: "insensitive" } },
        { interest: { contains: search, mode: "insensitive" } },
        { source: { contains: search, mode: "insensitive" } },
      ];
      const digits = search.replace(/\D/g, "");
      if (digits.length >= 3) or.push({ phone: { contains: digits } });
      if (search.toLowerCase().includes("reingreso")) {
        or.push({ isReturning: true });
      }
      where.OR = or;
    } else if (start && end) {
      const startDate = parseDateInput(start);
      const endDate = parseDateInput(end);
      if (startDate && endDate) {
        where.OR = [
          { date: { gte: startDate, lte: endDate } },
          {
            comments: {
              some: {
                type: "SYSTEM_REACTIVATED",
                createdAt: { gte: startDate, lte: endDate },
              },
            },
          },
        ];
      }
    }

    const leads = await prisma.lead.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: { comments: { orderBy: { createdAt: "asc" } } },
    });

    // Se mantiene el formato de respuesta (array) para no romper fetchLeadsByMonth
    res.json(leads);
  } catch (error) {
    console.error("ERROR getLeads:", error);
    res.status(500).json({ success: false, error: "Error al obtener leads" });
  }
};

export const getRecoveryLeads = async (req, res) => {
  try {
    const where = { needsRecovery: true, isTrash: false };
    const allowed = allowedDepartmentsFor(req.user);
    if (allowed) where.department = { in: allowed };

    const leads = await prisma.lead.findMany({
      where,
      include: { comments: { orderBy: { createdAt: "asc" } } },
      orderBy: { updatedAt: "desc" },
    });
    res.json(leads);
  } catch (error) {
    console.error("ERROR getRecoveryLeads:", error);
    res
      .status(500)
      .json({ success: false, error: "Error al obtener leads de recuperación" });
  }
};

export const deleteLead = async (req, res) => {
  try {
    const id = parseId(req.params.id);
    if (!id) {
      return res
        .status(400)
        .json({ success: false, error: "ID de lead inválido" });
    }
    await prisma.lead.delete({ where: { id } }); // LeadComment tiene onDelete: Cascade
    res.json({ success: true, message: "Lead eliminado correctamente" });
  } catch (error) {
    if (isNotFoundError(error)) {
      return res
        .status(404)
        .json({ success: false, error: "Lead no encontrado" });
    }
    console.error("ERROR deleteLead:", error);
    res.status(500).json({ success: false, error: "Error al eliminar el lead" });
  }
};

export const addComment = async (req, res) => {
  try {
    const lead = await loadLeadForUser(req, res);
    if (!lead) return;

    const text = String(req.body?.text ?? "").trim();
    if (!text) {
      return res
        .status(400)
        .json({ success: false, error: "El comentario está vacío" });
    }

    const newComment = await prisma.leadComment.create({
      data: {
        text,
        // El autor sale de la sesión; el body solo se usa si la sesión no trae nombre
        author: authorName(req.user, req.body?.author || "Usuario"),
        leadId: lead.id,
        type: "USER_NOTE",
      },
    });

    // Se mantiene el formato (comentario directo) por compatibilidad con el frontend actual
    res.status(201).json(newComment);
  } catch (error) {
    console.error("ERROR addComment:", error);
    res
      .status(500)
      .json({ success: false, error: "Error al agregar comentario" });
  }
};

// ---------------------------------------------------------------- duplicados / reingresos

export const checkDuplicatePhones = async (req, res) => {
  const { phones } = req.body ?? {};

  if (!Array.isArray(phones) || phones.length === 0) {
    return res
      .status(400)
      .json({ success: false, error: "Se requiere un array de teléfonos" });
  }
  if (phones.length > MAX_PHONES_PER_CHECK) {
    return res.status(400).json({
      success: false,
      error: `Máximo ${MAX_PHONES_PER_CHECK} teléfonos por verificación`,
    });
  }

  const cleanPhones = [
    ...new Set(phones.map(normalizePhone).filter((p) => p.length >= 10)),
  ];
  if (!cleanPhones.length) return res.json({ success: true, data: {} });

  try {
    const leads = await prisma.lead.findMany({
      where: { phone: { in: cleanPhones } },
      select: DUPLICATE_SELECT,
    });

    const matchMap = {};
    for (const lead of leads) {
      const match = toDuplicateMatch(lead);
      const key = normalizePhone(lead.phone);
      if (isBetterMatch(match, matchMap[key])) matchMap[key] = match;
    }

    res.json({ success: true, data: matchMap });
  } catch (error) {
    console.error("ERROR checkDuplicatePhones:", error);
    res
      .status(500)
      .json({ success: false, error: "Error al verificar duplicados" });
  }
};

/**
 * Registra un reingreso sobre un lead existente.
 * body: { newInterest?, newSource?, note?, returnDate? (ISO; default: ahora) }
 */
export const reactivateLead = async (req, res) => {
  try {
    const lead = await loadLeadForUser(req, res);
    if (!lead) return;

    const { newInterest, newSource, note, returnDate } = req.body ?? {};

    let when = new Date();
    if (returnDate !== undefined && returnDate !== null && returnDate !== "") {
      const parsed = parseDateInput(returnDate);
      if (!parsed) {
        return res
          .status(400)
          .json({ success: false, error: "Fecha de reingreso inválida" });
      }
      when = parsed;
    }
    if (when.getTime() > Date.now() + DAY_MS) {
      return res.status(400).json({
        success: false,
        error: "La fecha de reingreso no puede ser futura",
      });
    }

    // Si se importa un reingreso más viejo que el último registrado, lastReturnedAt conserva el más reciente
    const lastReturnedAt =
      lead.lastReturnedAt && lead.lastReturnedAt > when
        ? lead.lastReturnedAt
        : when;

    const cleanNote = typeof note === "string" ? note.trim() : "";

    await prisma.$transaction(async (tx) => {
      await tx.lead.update({
        where: { id: lead.id },
        data: {
          isReturning: true,
          status: "NUEVO",
          isTrash: false, // un reingreso saca al lead de basura
          lastReturnedAt,
          ...(newInterest && { interest: String(newInterest).trim() }),
          ...(newSource && { lastContactSource: String(newSource).trim() }),
        },
      });

      await tx.leadComment.create({
        data: {
          leadId: lead.id,
          text: `${cleanNote || "Reingreso"} (registrado por ${authorName(req.user)})`,
          author: SYSTEM_AUTHOR,
          type: "SYSTEM_REACTIVATED",
          createdAt: when,
        },
      });
    });

    res.json({ success: true, data: await findLeadWithComments(lead.id) });
  } catch (error) {
    if (isNotFoundError(error)) {
      return res
        .status(404)
        .json({ success: false, error: "Lead no encontrado" });
    }
    console.error("ERROR reactivateLead:", error);
    res
      .status(500)
      .json({ success: false, error: "Error al reactivar el lead" });
  }
};

// ---------------------------------------------------------------- dashboard

export const getCampaignResults = async (req, res) => {
  const { month, department } = req.query;
  const range = monthRange(month);
  if (!range) {
    return res
      .status(400)
      .json({ success: false, error: "Parámetro month inválido (YYYY-MM)" });
  }

  try {
    const baseWhere = {
      date: { gte: range.start, lt: range.end },
      isTrash: false,
    };
    if (department) baseWhere.department = { in: department.split(",") };

    const leadsByCampaign = await prisma.lead.groupBy({
      by: ["source"],
      where: baseWhere,
      _count: { id: true },
      orderBy: { _count: { id: "desc" } },
    });

    const data = leadsByCampaign.map((c) => ({
      campaign: c.source,
      leads: c._count.id,
    }));
    const totalLeads = data.reduce((sum, c) => sum + c.leads, 0);

    res.json({ success: true, data, totalLeads });
  } catch (error) {
    console.error("ERROR getCampaignResults:", error);
    res.status(500).json({
      success: false,
      error: "Error al obtener resultados por campaña",
    });
  }
};
