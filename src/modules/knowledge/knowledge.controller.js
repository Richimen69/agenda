import { PrismaClient } from "@prisma/client";
import {
  generatePresignedUrl,
  deleteFileFromR2,
} from "../../services/r2.service.js";

const prisma = new PrismaClient();

// ==========================================
// HELPERS: carpetas de vehículos y versiones
// ==========================================
// Estructura que se crea:
//   <Carpeta elegida> › <Vehículo> › Álbum de fotos › <Versión>
//                                  › Documentos     › <Versión>
const VEHICLE_FOLDER_ICON = "Car";
const ALBUM_FOLDER = { name: "Álbum de fotos", icon: "Image" };
const DOCS_FOLDER = { name: "Documentos", icon: "FileText" };
const VERSION_FIELDS = ["engine", "power", "torque", "traction", "coverUrl"];

const httpError = (status, message) => Object.assign(new Error(message), { status });

const sendError = (res, error, fallback) => {
  if (!error.status) console.error(`[Knowledge] ${fallback}:`, error);
  res.status(error.status || 500).json({ error: error.status ? error.message : fallback });
};

const cleanText = (value) => {
  if (value === undefined) return undefined;
  const text = typeof value === "string" ? value.trim() : value;
  return text ? text : null;
};

const pickVersionData = (v = {}) => ({
  name: String(v.name ?? "").trim(),
  engine: cleanText(v.engine) ?? null,
  power: cleanText(v.power) ?? null,
  torque: cleanText(v.torque) ?? null,
  traction: cleanText(v.traction) ?? null,
  coverUrl: cleanText(v.coverUrl) ?? null,
});

const createFolder = (tx, name, parentId, icon) =>
  tx.documentCategory.create({ data: { name, parentId, icon } });

// Crea las carpetas del vehículo que falten (también si alguien las borró a mano)
const ensureVehicleFolders = async (tx, vehicle) => {
  const ids = [vehicle.folderId, vehicle.albumFolderId, vehicle.docsFolderId].filter(Boolean);
  const existing = new Set(
    (await tx.documentCategory.findMany({ where: { id: { in: ids } }, select: { id: true } })).map(
      (f) => f.id,
    ),
  );
  const keep = (id) => (id && existing.has(id) ? id : null);

  const folderId =
    keep(vehicle.folderId) ||
    (await createFolder(tx, vehicle.name, vehicle.categoryId, VEHICLE_FOLDER_ICON)).id;
  const albumFolderId =
    keep(vehicle.albumFolderId) ||
    (await createFolder(tx, ALBUM_FOLDER.name, folderId, ALBUM_FOLDER.icon)).id;
  const docsFolderId =
    keep(vehicle.docsFolderId) ||
    (await createFolder(tx, DOCS_FOLDER.name, folderId, DOCS_FOLDER.icon)).id;

  if (
    folderId === vehicle.folderId &&
    albumFolderId === vehicle.albumFolderId &&
    docsFolderId === vehicle.docsFolderId
  )
    return vehicle;

  return tx.vehicle.update({
    where: { id: vehicle.id },
    data: { folderId, albumFolderId, docsFolderId },
  });
};

// Crea la versión con sus subcarpetas: Álbum › <versión> y Documentos › <versión>
const createVersionWithFolders = async (tx, vehicle, data, order, colors = []) => {
  const album = await createFolder(tx, data.name, vehicle.albumFolderId, ALBUM_FOLDER.icon);
  const docs = await createFolder(tx, data.name, vehicle.docsFolderId, DOCS_FOLDER.icon);
  const version = await tx.vehicleVersion.create({
    data: {
      ...data,
      order,
      vehicleId: vehicle.id,
      albumFolderId: album.id,
      docsFolderId: docs.id,
    },
  });
  const created = [];
  for (let i = 0; i < colors.length; i++) {
    created.push(await createColorWithFolder(tx, version, colors[i], i));
  }
  return { ...version, colors: created };
};

const hasDuplicateNames = (names) => {
  const lower = names.map((n) => n.toLowerCase());
  return new Set(lower).size !== lower.length;
};

// ── Colores (solo en el Álbum): Álbum › <versión> › <color> ──
const COLOR_FOLDER_ICON = "Palette";
const HEX_RE = /^#[0-9a-f]{6}$/i;
const COLOR_FIELDS = ["hex", "coverUrl"];

const cleanHex = (value) => {
  const hex = cleanText(value);
  return hex && HEX_RE.test(hex) ? hex.toLowerCase() : null;
};

const pickColorData = (c = {}) => ({
  name: String(c.name ?? "").trim(),
  hex: cleanHex(c.hex),
  coverUrl: cleanText(c.coverUrl) ?? null,
});

const pickColorList = (list) => {
  const colors = (Array.isArray(list) ? list : []).map(pickColorData).filter((c) => c.name);
  if (hasDuplicateNames(colors.map((c) => c.name)))
    throw httpError(400, "Hay colores repetidos en la misma versión");
  return colors;
};

// Garantiza que la versión tenga su carpeta en el Álbum (por si se borró a mano)
const ensureVersionAlbum = async (tx, version) => {
  if (version.albumFolderId) {
    const exists = await tx.documentCategory.findUnique({
      where: { id: version.albumFolderId },
      select: { id: true },
    });
    if (exists) return version;
  }
  const vehicle = await ensureVehicleFolders(
    tx,
    await tx.vehicle.findUnique({ where: { id: version.vehicleId } }),
  );
  const album = await createFolder(tx, version.name, vehicle.albumFolderId, ALBUM_FOLDER.icon);
  return tx.vehicleVersion.update({
    where: { id: version.id },
    data: { albumFolderId: album.id },
  });
};

const createColorWithFolder = async (tx, version, data, order) => {
  const folder = await createFolder(tx, data.name, version.albumFolderId, COLOR_FOLDER_ICON);
  return tx.vehicleColor.create({
    data: { ...data, order, versionId: version.id, albumFolderId: folder.id },
  });
};

const VERSIONS_INCLUDE = {
  orderBy: [{ order: "asc" }, { createdAt: "asc" }],
  include: { colors: { orderBy: [{ order: "asc" }, { createdAt: "asc" }] } },
};

// ==========================================
// 1. GENERAR URL PREFIRMADA (Para subir a R2)
// ==========================================
export const getUploadUrl = async (req, res) => {
  try {
    const { fileName, fileType } = req.body;

    if (!fileName || !fileType) {
      return res
        .status(400)
        .json({ error: "fileName y fileType son requeridos" });
    }

    const data = await generatePresignedUrl(fileName, fileType);
    res.status(200).json(data);
  } catch (error) {
    console.error("[Knowledge] Error en getUploadUrl:", error);
    res.status(500).json({ error: "Error al generar la URL de subida" });
  }
};

// ==========================================
// 2. GUARDAR METADATA DEL DOCUMENTO EN BD
// ==========================================
export const createDocument = async (req, res) => {
  try {
    // 1. Ya NO extraemos uploaderId del req.body
    const {
      title,
      description,
      fileUrl,
      fileKey,
      fileType,
      fileSize,
      thumbnailUrl,
      categoryId,
      vehicleId,
    } = req.body;

    const userId = req.user.id;
    console.log("=== DEBUG UPLOADER ID ===");
    console.log("ID del body:", req.body.uploaderId);
    console.log("ID del token:", req.user?.id);
    const newDocument = await prisma.document.create({
      data: {
        title,
        description,
        fileUrl,
        fileKey,
        fileType,
        fileSize,
        thumbnailUrl,
        categoryId,
        vehicleId: vehicleId || null,
        uploaderId: userId,
      },
    });
    res.status(201).json(newDocument);
  } catch (error) {
    console.error("[Knowledge] Error en createDocument:", error);
    res
      .status(500)
      .json({ error: "Error al guardar el documento en la base de datos" });
  }
};

export const getDocuments = async (req, res) => {
  try {
    const { categoryId } = req.query;
    const whereClause = { isActive: true };
    if (categoryId) whereClause.categoryId = categoryId;

    const documents = await prisma.document.findMany({
      where: whereClause,
      include: {
        category: { select: { name: true } }, // Quitamos el include de area
      },
      orderBy: { createdAt: "desc" },
    });
    res.status(200).json(documents);
  } catch (error) {
    console.error("[Knowledge] Error en getDocuments:", error);
    res.status(500).json({ error: "Error al obtener los documentos" });
  }
};

export const getCategories = async (req, res) => {
  try {
    const { areaId, all } = req.query;

    let whereClause = {};
    if (!all) {
      whereClause = areaId ? { areaId: areaId } : { areaId: null };
    }

    const categories = await prisma.documentCategory.findMany({
      where: whereClause,
      include: {
        area: true,
      },
      orderBy: { name: "asc" },
    });

    res.status(200).json(categories);
  } catch (error) {
    console.error("[Knowledge] Error en getCategories:", error);
    res.status(500).json({ error: "Error al obtener las categorías" });
  }
};

export const getSidebarMenu = async (req, res) => {
  try {
    // 1. Traemos TODAS las categorías
    const allCategories = await prisma.documentCategory.findMany({
      orderBy: { name: "asc" },
    });

    // 2. Armamos el árbol infinito en memoria
    const categoryMap = new Map();

    // Primero, preparamos todos los nodos agregándoles un arreglo vacío de 'children'
    allCategories.forEach((cat) => {
      categoryMap.set(cat.id, { ...cat, children: [] });
    });

    const tree = [];

    // Luego, acomodamos cada hijo dentro de su padre
    allCategories.forEach((cat) => {
      if (cat.parentId) {
        const parent = categoryMap.get(cat.parentId);
        if (parent) {
          parent.children.push(categoryMap.get(cat.id));
        }
      } else {
        // Si no tiene padre, es una categoría Raíz (ej. "AUTOS NUEVOS")
        tree.push(categoryMap.get(cat.id));
      }
    });

    res.status(200).json(tree);
  } catch (error) {
    console.error("[Knowledge] Error en getSidebarMenu:", error);
    res.status(500).json({ error: "Error al armar el árbol de categorías" });
  }
};

export const createCategory = async (req, res) => {
  try {
    const { name, description, icon, parentId } = req.body;
    const category = await prisma.documentCategory.create({
      data: { name, description, icon, parentId: parentId || null },
    });
    res.status(201).json(category);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al crear la categoría." });
  }
};

export const updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, icon, parentId, coverUrl } = req.body;

    // Solo se tocan los campos que llegan en el body. Antes, una petición que
    // solo traía coverUrl ponía parentId en null y la carpeta saltaba a la raíz.
    const data = { name, description, icon, coverUrl };
    if (parentId !== undefined) {
      if (parentId === id) throw httpError(400, "Una carpeta no puede ser su propia carpeta padre");
      data.parentId = parentId || null;
    }

    const category = await prisma.documentCategory.update({ where: { id }, data });
    res.status(200).json(category);
  } catch (error) {
    sendError(res, error, "Error al actualizar la categoría.");
  }
};

export const deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.documentCategory.delete({ where: { id } });
    res.status(200).json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al eliminar la categoría." });
  }
};

export const getCategoryById = async (req, res) => {
  try {
    const { id } = req.params;

    const category = await prisma.documentCategory.findUnique({
      where: { id },
      include: {
        children: {
          include: {
            documents: {
              where: { fileType: { startsWith: "image/" } },
              take: 1,
              select: { fileUrl: true },
            },
          },
        },
        vehicles: {
          include: {
            documents: true, // vínculo directo (vehículos anteriores)
            versions: VERSIONS_INCLUDE,
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!category)
      return res.status(404).json({ error: "Categoría no encontrada" });

    // ── Documentos de las carpetas de cada vehículo y de cada versión ──
    const folderIds = new Set();
    for (const v of category.vehicles) {
      [v.albumFolderId, v.docsFolderId].forEach((f) => f && folderIds.add(f));
      for (const ver of v.versions) {
        [ver.albumFolderId, ver.docsFolderId].forEach((f) => f && folderIds.add(f));
        for (const col of ver.colors) col.albumFolderId && folderIds.add(col.albumFolderId);
      }
    }

    const folderDocs = folderIds.size
      ? await prisma.document.findMany({
          where: { categoryId: { in: [...folderIds] }, isActive: true },
          orderBy: { createdAt: "desc" },
        })
      : [];
    const docsByFolder = new Map();
    for (const doc of folderDocs) {
      if (!docsByFolder.has(doc.categoryId)) docsByFolder.set(doc.categoryId, []);
      docsByFolder.get(doc.categoryId).push(doc);
    }
    const docsIn = (...ids) => ids.flatMap((fid) => (fid && docsByFolder.get(fid)) || []);
    const uniqueById = (docs) => [...new Map(docs.map((d) => [d.id, d])).values()];

    const vehicles = category.vehicles.map((v) => {
      // Lo que está en la carpeta de una versión pertenece SOLO a esa versión,
      // aunque además se haya vinculado al vehículo al subirlo
      const versionFolderIds = new Set(
        v.versions
          .flatMap((ver) => [
            ver.albumFolderId,
            ver.docsFolderId,
            ...ver.colors.map((col) => col.albumFolderId),
          ])
          .filter(Boolean),
      );
      const linkedGeneral = v.documents.filter((d) => !versionFolderIds.has(d.categoryId));
      return {
      ...v,
      // Generales: raíz de Álbum/Documentos + vinculados al vehículo fuera de las versiones
      documents: uniqueById([...docsIn(v.albumFolderId, v.docsFolderId), ...linkedGeneral]),
      versions: v.versions.map((ver) => ({
        ...ver,
        // Generales de la versión (raíz de su álbum y sus documentos), sin los de colores
        documents: docsIn(ver.albumFolderId, ver.docsFolderId),
        colors: ver.colors.map((col) => ({ ...col, documents: docsIn(col.albumFolderId) })),
      })),
      };
    });

    // La carpeta de cada vehículo no se lista como subcarpeta: se entra desde su tarjeta
    const vehicleFolderIds = new Set(vehicles.map((v) => v.folderId).filter(Boolean));
    const children = category.children.filter((c) => !vehicleFolderIds.has(c.id));

    const breadcrumbs = [];
    let currentParentId = category.parentId;
    while (currentParentId) {
      const parent = await prisma.documentCategory.findUnique({
        where: { id: currentParentId },
        select: { id: true, name: true, parentId: true },
      });
      if (parent) {
        breadcrumbs.unshift({ id: parent.id, name: parent.name });
        currentParentId = parent.parentId;
      } else {
        currentParentId = null;
      }
    }

    res.status(200).json({ ...category, children, vehicles, breadcrumbs });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al obtener la categoría" });
  }
};
export const deleteDocument = async (req, res) => {
  try {
    const { id } = req.params;

    // 1. Buscamos el documento para saber su fileKey
    const document = await prisma.document.findUnique({ where: { id } });
    if (!document) {
      return res.status(404).json({ error: "Documento no encontrado" });
    }

    // 2. Lo borramos físicamente de Cloudflare R2
    await deleteFileFromR2(document.fileKey);

    // 3. Lo borramos de la base de datos PostgreSQL
    await prisma.document.delete({ where: { id } });

    res
      .status(200)
      .json({ success: true, message: "Documento eliminado correctamente" });
  } catch (error) {
    console.error("[Knowledge] Error en deleteDocument:", error);
    res.status(500).json({ error: "Error al eliminar el documento" });
  }
};

export const searchKnowledge = async (req, res) => {
  try {
    const { q } = req.query; // El texto a buscar

    // Si no hay texto o es muy corto, devolvemos arreglos vacíos
    if (!q || q.length < 2) {
      return res.status(200).json({ categories: [], documents: [] });
    }

    // 1. Buscamos coincidencias en las Carpetas (Categorías)
    const categories = await prisma.documentCategory.findMany({
      where: { name: { contains: q, mode: "insensitive" } },
      take: 5, // Límite de 5 resultados para no saturar la vista
    });

    // 2. Buscamos coincidencias en los Documentos
    const documents = await prisma.document.findMany({
      where: {
        title: { contains: q, mode: "insensitive" },
        isActive: true,
      },
      include: {
        category: { select: { name: true } }, // Traemos el nombre de su carpeta
      },
      take: 5,
    });

    res.status(200).json({ categories, documents });
  } catch (error) {
    console.error("[Knowledge] Error en searchKnowledge:", error);
    res.status(500).json({ error: "Error al realizar la búsqueda" });
  }
};
export const createVehicle = async (req, res) => {
  try {
    const { name, description, coverUrl, engine, power, traction, torque, categoryId, versions } =
      req.body;

    if (!String(name ?? "").trim() || !categoryId)
      throw httpError(400, "El nombre y la carpeta son obligatorios");

    const versionList = (Array.isArray(versions) ? versions : [])
      .map((v) => ({ data: pickVersionData(v), colors: pickColorList(v?.colors) }))
      .filter((v) => v.data.name);
    if (hasDuplicateNames(versionList.map((v) => v.data.name)))
      throw httpError(400, "Hay versiones con el mismo nombre");

    // Todo o nada: vehículo + carpetas + versiones
    const vehicle = await prisma.$transaction(async (tx) => {
      const created = await tx.vehicle.create({
        data: {
          name: String(name).trim(),
          description,
          coverUrl: cleanText(coverUrl) ?? null,
          engine,
          power,
          traction,
          torque,
          categoryId,
        },
      });
      const withFolders = await ensureVehicleFolders(tx, created);
      for (let i = 0; i < versionList.length; i++) {
        const { data, colors } = versionList[i];
        await createVersionWithFolders(tx, withFolders, data, i, colors);
      }
      return tx.vehicle.findUnique({
        where: { id: created.id },
        include: { versions: VERSIONS_INCLUDE },
      });
    });

    res.status(201).json(vehicle);
  } catch (error) {
    sendError(res, error, "Error al crear el vehículo");
  }
};

export const deleteVehicle = async (req, res) => {
  try {
    const { id } = req.params;
    // Las versiones se borran en cascada. Sus carpetas y archivos se CONSERVAN:
    // la carpeta del vehículo queda como una carpeta normal.
    await prisma.vehicle.delete({ where: { id } });
    res.status(200).json({ success: true });
  } catch (error) {
    console.error("[Knowledge] Error en deleteVehicle:", error);
    res.status(500).json({ error: "Error al eliminar el vehículo" });
  }
};

export const getVehiclesByCategory = async (req, res) => {
  try {
    const { categoryId } = req.query;
    if (!categoryId)
      return res.status(400).json({ error: "categoryId es requerido" });

    const vehicles = await prisma.vehicle.findMany({
      where: { categoryId },
      orderBy: { name: "asc" },
    });
    res.status(200).json(vehicles);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al obtener vehículos" });
  }
};

export const updateVehicle = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, engine, power, traction, torque, coverUrl, documentIds, categoryId } = req.body;
    const cleanName = name === undefined ? undefined : String(name).trim();
    if (cleanName === "") throw httpError(400, "El nombre no puede quedar vacío");

    const vehicle = await prisma.$transaction(async (tx) => {
      // ── Mover a otra carpeta ──
      if (categoryId !== undefined) {
        if (!categoryId) throw httpError(400, "Elige una carpeta de destino");
        const current = await tx.vehicle.findUnique({
          where: { id },
          select: { categoryId: true, folderId: true },
        });
        if (!current) throw httpError(404, "Vehículo no encontrado");

        if (categoryId !== current.categoryId) {
          // El destino no puede ser la carpeta del vehículo ni algo dentro de ella
          let cursor = categoryId;
          let first = true;
          while (cursor) {
            const folder = await tx.documentCategory.findUnique({
              where: { id: cursor },
              select: { id: true, parentId: true },
            });
            if (!folder)
              throw httpError(first ? 404 : 400, first ? "La carpeta de destino no existe" : "Carpeta inválida");
            if (current.folderId && folder.id === current.folderId)
              throw httpError(400, "No puedes mover el vehículo dentro de su propia carpeta");
            cursor = folder.parentId;
            first = false;
          }
          // Su carpeta (con Álbum, Documentos y versiones) se mueve con él
          if (current.folderId) {
            await tx.documentCategory.updateMany({
              where: { id: current.folderId },
              data: { parentId: categoryId },
            });
          }
        }
      }

      const updated = await tx.vehicle.update({
        where: { id },
        data: {
          name: cleanName,
          categoryId: categoryId || undefined,
          engine,
          power,
          traction,
          torque,
          coverUrl,
          ...(documentIds !== undefined && {
            documents: {
              set: [],
              connect: documentIds.map((docId) => ({ id: docId })),
            },
          }),
        },
        include: { documents: true, versions: VERSIONS_INCLUDE },
      });
      // La carpeta del vehículo se llama igual que él
      if (cleanName && updated.folderId) {
        await tx.documentCategory.updateMany({
          where: { id: updated.folderId },
          data: { name: cleanName },
        });
      }
      return updated;
    });

    res.status(200).json(vehicle);
  } catch (error) {
    sendError(res, error, "Error al actualizar el vehículo");
  }
};

export const getVehicles = async (req, res) => {
  try {
    const { categoryId } = req.query;

    const where = {};
    if (categoryId) {
      where.categoryId = categoryId;
    }

    const vehicles = await prisma.vehicle.findMany({
      where,
      orderBy: { name: "asc" },
      select: { id: true, name: true, categoryId: true },
    });

    res.status(200).json(vehicles);
  } catch (error) {
    console.error("[Knowledge] Error en getVehicles:", error);
    res.status(500).json({ error: "Error al obtener los vehículos" });
  }
};

export const updateDocument = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, categoryId, vehicleId } = req.body;

    const document = await prisma.document.update({
      where: { id },
      data: {
        title,
        categoryId,
        vehicleId: vehicleId || null,
      },
    });

    res.status(200).json(document);
  } catch (error) {
    console.error("[Knowledge] Error en updateDocument:", error);
    res.status(500).json({ error: "Error al actualizar el documento" });
  }
};

// ==========================================
// VERSIONES DE VEHÍCULO
// ==========================================
export const createVehicleVersion = async (req, res) => {
  try {
    const { id } = req.params;
    const data = pickVersionData(req.body);
    if (!data.name) throw httpError(400, "La versión necesita un nombre");
    const colors = pickColorList(req.body.colors);

    const version = await prisma.$transaction(async (tx) => {
      const vehicle = await tx.vehicle.findUnique({
        where: { id },
        include: { versions: { select: { name: true } } },
      });
      if (!vehicle) throw httpError(404, "Vehículo no encontrado");
      if (hasDuplicateNames([...vehicle.versions.map((v) => v.name), data.name]))
        throw httpError(409, `Ya existe una versión llamada “${data.name}”`);

      // Si el vehículo es de antes (sin carpetas), se le crean aquí
      const withFolders = await ensureVehicleFolders(tx, vehicle);
      const order = Number.isInteger(req.body.order) ? req.body.order : vehicle.versions.length;
      return createVersionWithFolders(tx, withFolders, data, order, colors);
    });

    res.status(201).json(version);
  } catch (error) {
    sendError(res, error, "Error al crear la versión");
  }
};

export const updateVehicleVersion = async (req, res) => {
  try {
    const { id } = req.params;
    const data = {};
    if ("name" in req.body) {
      data.name = String(req.body.name ?? "").trim();
      if (!data.name) throw httpError(400, "La versión necesita un nombre");
    }
    for (const key of VERSION_FIELDS) {
      if (key in req.body) data[key] = cleanText(req.body[key]) ?? null;
    }
    if (Number.isInteger(req.body.order)) data.order = req.body.order;

    const version = await prisma.$transaction(async (tx) => {
      const current = await tx.vehicleVersion.findUnique({ where: { id } });
      if (!current) throw httpError(404, "Versión no encontrada");

      if (data.name && data.name !== current.name) {
        const siblings = await tx.vehicleVersion.findMany({
          where: { vehicleId: current.vehicleId, NOT: { id } },
          select: { name: true },
        });
        if (hasDuplicateNames([...siblings.map((s) => s.name), data.name]))
          throw httpError(409, `Ya existe una versión llamada “${data.name}”`);

        // Sus subcarpetas se renombran junto con la versión
        const folderIds = [current.albumFolderId, current.docsFolderId].filter(Boolean);
        if (folderIds.length)
          await tx.documentCategory.updateMany({
            where: { id: { in: folderIds } },
            data: { name: data.name },
          });
      }

      return tx.vehicleVersion.update({ where: { id }, data });
    });

    res.status(200).json(version);
  } catch (error) {
    sendError(res, error, "Error al actualizar la versión");
  }
};

export const deleteVehicleVersion = async (req, res) => {
  try {
    const { id } = req.params;
    // Igual que con el vehículo: sus subcarpetas y archivos se conservan
    await prisma.vehicleVersion.delete({ where: { id } });
    res.status(200).json({ success: true });
  } catch (error) {
    if (error.code === "P2025") return res.status(404).json({ error: "Versión no encontrada" });
    sendError(res, error, "Error al eliminar la versión");
  }
};

// ==========================================
// COLORES DE UNA VERSIÓN (solo Álbum de fotos)
// ==========================================
export const createVehicleColor = async (req, res) => {
  try {
    const { id } = req.params; // id de la versión
    const data = pickColorData(req.body);
    if (!data.name) throw httpError(400, "El color necesita un nombre");

    const color = await prisma.$transaction(async (tx) => {
      const version = await tx.vehicleVersion.findUnique({
        where: { id },
        include: { colors: { select: { name: true } } },
      });
      if (!version) throw httpError(404, "Versión no encontrada");
      if (hasDuplicateNames([...version.colors.map((c) => c.name), data.name]))
        throw httpError(409, `Ya existe un color llamado “${data.name}” en esta versión`);

      const withAlbum = await ensureVersionAlbum(tx, version);
      const order = Number.isInteger(req.body.order) ? req.body.order : version.colors.length;
      return createColorWithFolder(tx, withAlbum, data, order);
    });

    res.status(201).json(color);
  } catch (error) {
    sendError(res, error, "Error al crear el color");
  }
};

export const updateVehicleColor = async (req, res) => {
  try {
    const { id } = req.params;
    const data = {};
    if ("name" in req.body) {
      data.name = String(req.body.name ?? "").trim();
      if (!data.name) throw httpError(400, "El color necesita un nombre");
    }
    if ("hex" in req.body) data.hex = cleanHex(req.body.hex);
    if ("coverUrl" in req.body) data.coverUrl = cleanText(req.body.coverUrl) ?? null;
    if (Number.isInteger(req.body.order)) data.order = req.body.order;

    const color = await prisma.$transaction(async (tx) => {
      const current = await tx.vehicleColor.findUnique({ where: { id } });
      if (!current) throw httpError(404, "Color no encontrado");

      if (data.name && data.name !== current.name) {
        const siblings = await tx.vehicleColor.findMany({
          where: { versionId: current.versionId, NOT: { id } },
          select: { name: true },
        });
        if (hasDuplicateNames([...siblings.map((s) => s.name), data.name]))
          throw httpError(409, `Ya existe un color llamado “${data.name}” en esta versión`);
        // Su carpeta se renombra junto con el color
        if (current.albumFolderId)
          await tx.documentCategory.updateMany({
            where: { id: current.albumFolderId },
            data: { name: data.name },
          });
      }

      return tx.vehicleColor.update({ where: { id }, data });
    });

    res.status(200).json(color);
  } catch (error) {
    sendError(res, error, "Error al actualizar el color");
  }
};

export const deleteVehicleColor = async (req, res) => {
  try {
    const { id } = req.params;
    // Su carpeta y sus fotos se conservan
    await prisma.vehicleColor.delete({ where: { id } });
    res.status(200).json({ success: true });
  } catch (error) {
    if (error.code === "P2025") return res.status(404).json({ error: "Color no encontrado" });
    sendError(res, error, "Error al eliminar el color");
  }
};