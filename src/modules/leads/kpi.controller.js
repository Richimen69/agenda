import prisma from "#config/prisma";
import { monthRange } from "./utils/leadAccess.js";

const VALID_DEPARTMENTS = [
  "NUEVOS",
  "SEMINUEVOS",
  "SERVICIO",
  "OPERADOR",
  "REFACCIONES",
  "DIGITAL",
];

// Los leads marcados como basura no cuentan en ningún KPI
const NOT_TRASH = { isTrash: false };

const notEmpty = (field) => ({
  AND: [{ [field]: { not: null } }, { [field]: { not: "" } }],
});

function parseDepartments(raw) {
  if (!raw || raw === "undefined") return [];
  return String(raw)
    .split(",")
    .map((d) => d.trim().toUpperCase())
    .filter((d) => VALID_DEPARTMENTS.includes(d));
}

const badRequest = (res, error) =>
  res.status(400).json({ success: false, error });

const invalidMonth = (res) =>
  badRequest(res, "Parámetro month inválido (formato YYYY-MM)");

export const getGeneratedAmount = async (req, res) => {
  const { month, department } = req.query;
  const range = monthRange(month);
  if (!range) return invalidMonth(res);

  const departmentList = parseDepartments(department);
  if (!departmentList.length) {
    return badRequest(res, "Se requiere el parámetro department");
  }

  try {
    const aggregations = await prisma.lead.aggregate({
      where: {
        ...NOT_TRASH,
        department: { in: departmentList },
        date: { gte: range.start, lt: range.end },
      },
      _sum: { amount: true },
    });

    res.json({
      success: true,
      data: {
        department: departmentList,
        month,
        totalAmount: aggregations._sum.amount || 0,
      },
    });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ success: false, error: "Error al obtener el monto generado" });
  }
};

export const getLeadsCount = async (req, res) => {
  const { month } = req.query;
  const range = monthRange(month);
  if (!range) return invalidMonth(res);

  try {
    const groupedLeads = await prisma.lead.groupBy({
      by: ["department"],
      where: { ...NOT_TRASH, date: { gte: range.start, lt: range.end } },
      _count: { _all: true },
    });

    const leadsByDepartment = groupedLeads.map((item) => ({
      department: item.department,
      count: item._count._all,
    }));
    const totalLeads = leadsByDepartment.reduce((s, i) => s + i.count, 0);

    res.json({ success: true, data: { month, totalLeads, leadsByDepartment } });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ success: false, error: "Error al obtener el KPI de leads" });
  }
};

export const getRecoveryFunnel = async (req, res) => {
  const { month } = req.query;
  const range = monthRange(month);
  if (!range) return invalidMonth(res);

  try {
    const { start, end } = range;

    const reactivatedInMonth = {
      comments: {
        some: {
          type: "SYSTEM_REACTIVATED",
          createdAt: { gte: start, lt: end },
        },
      },
    };

    const scope = {
      ...NOT_TRASH,
      department: { in: ["NUEVOS", "SEMINUEVOS"] },
    };

    // Universo: creados este mes O reingresados este mes
    const baseWhere = {
      ...scope,
      OR: [{ date: { gte: start, lt: end } }, reactivatedInMonth],
    };

    const [
      leadsTotales,
      enSeguimiento,
      noContactables,
      recuperados,
      traidosDeVuelta,
      ventasReingreso,
    ] = await Promise.all([
      prisma.lead.count({ where: baseWhere }),
      prisma.lead.count({
        where: { ...baseWhere, recoveryStatus: "EN_SEGUIMIENTO" },
      }),
      // Antes se calculaba como enSeguimiento - recuperados; ahora se cuenta el estado real
      prisma.lead.count({
        where: { ...baseWhere, recoveryStatus: "NO_CONTACTABLE" },
      }),
      // Misma definición que antes: fase R2 o R3
      prisma.lead.count({
        where: {
          ...baseWhere,
          contactState: { in: ["R2_CONTACTADO", "R3_ASIGNADO"] },
        },
      }),
      prisma.lead.count({ where: { ...scope, ...reactivatedInMonth } }),
      prisma.lead.count({
        where: { ...scope, ...reactivatedInMonth, amount: { gt: 0 } },
      }),
    ]);

    const pct = (num, den) => (den > 0 ? +((num / den) * 100).toFixed(1) : 0);

    res.json({
      success: true,
      data: {
        leadsTotales,
        enSeguimiento,
        recuperados,
        traidosDeVuelta,
        ventasReingreso,
        noContactables,
        conversionRate: pct(enSeguimiento, leadsTotales),
        recuperacionRate: pct(recuperados, enSeguimiento + noContactables),
        efectividadRate: pct(traidosDeVuelta, leadsTotales),
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      error: "Error al obtener funnel de recuperación",
    });
  }
};

export const getDigitalFunnel = async (req, res) => {
  const { month, department } = req.query;
  const range = monthRange(month);
  if (!range) return invalidMonth(res);

  const departmentList = parseDepartments(department);
  if (!departmentList.length) {
    return badRequest(res, "Se requiere el parámetro department");
  }

  try {
    const baseWhere = {
      ...NOT_TRASH,
      department: { in: departmentList },
      date: { gte: range.start, lt: range.end },
    };
    const withSale = { ...baseWhere, amount: { gt: 0 } };

    const [
      leads,
      contactados,
      citas,
      shows,
      cotizacion,
      asignados,
      ventas,
      ventasAmountResult,
      contactTimeResult,
    ] = await Promise.all([
      prisma.lead.count({ where: baseWhere }),
      prisma.lead.count({ where: { ...baseWhere, ...notEmpty("assignment") } }),
      prisma.lead.count({ where: { ...baseWhere, hasAppointment: true } }),
      prisma.lead.count({ where: { ...baseWhere, showedUp: true } }),
      prisma.lead.count({ where: { ...baseWhere, hasQuote: true } }),
      prisma.lead.count({ where: { ...baseWhere, status: "ASIGNADO" } }),
      prisma.lead.count({ where: withSale }),
      prisma.lead.aggregate({ _sum: { amount: true }, where: withSale }),
      prisma.lead.aggregate({
        _avg: { firstContactTime: true },
        where: { ...baseWhere, firstContactTime: { not: null } },
      }),
    ]);

    const calcPercent = (value) =>
      leads > 0 ? +((value / leads) * 100).toFixed(0) : 0;

    res.json({
      success: true,
      data: {
        department: departmentList,
        leads,
        contactados,
        citas,
        shows,
        cotizacion,
        ventas,
        asignados,
        totalAmount: ventasAmountResult._sum.amount || 0,
        contactadosPercent: calcPercent(contactados),
        citasPercent: calcPercent(citas),
        showsPercent: calcPercent(shows),
        ventasPercent: calcPercent(ventas),
        avgContactTime: contactTimeResult._avg.firstContactTime || 0,
      },
    });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ success: false, error: "Error al obtener funnel digital" });
  }
};

export const getInterestResults = async (req, res) => {
  const { month, department } = req.query;
  const range = monthRange(month);
  if (!range) return invalidMonth(res);

  try {
    const baseWhere = {
      ...NOT_TRASH,
      ...notEmpty("interest"),
      date: { gte: range.start, lt: range.end },
    };
    const departmentList = parseDepartments(department);
    if (departmentList.length) baseWhere.department = { in: departmentList };

    const leadsByInterest = await prisma.lead.groupBy({
      by: ["interest"],
      where: baseWhere,
      _count: { id: true },
      orderBy: { _count: { id: "desc" } },
    });

    const data = leadsByInterest.map((item) => ({
      vehicle: item.interest,
      leads: item._count.id,
    }));

    res.json({ success: true, data });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      error: "Error al obtener resultados por interés",
    });
  }
};
