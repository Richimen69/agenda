-- Corrige fechas de la importación del Excel "EXCEL_PARA_IMPORTAR_LEADS_A_KYOJIN_1.xlsx"
-- 206 teléfonos (primera aparición de cada uno). Fecha guardada a mediodía de CDMX (18:00 UTC).
-- Uso: dentro de psql ejecuta  \i /tmp/corregir_fechas_importacion.sql  (muestra la vista previa y deja la transacción abierta).
-- Revisa los números y escribe COMMIT; para guardar o ROLLBACK; para deshacer.

BEGIN;

CREATE TEMP TABLE fix_fechas (phone text PRIMARY KEY, fecha date) ON COMMIT DROP;
INSERT INTO fix_fechas (phone, fecha) VALUES
  ('7444710476', DATE '2026-12-11'),
  ('7571348386', DATE '2026-12-11'),
  ('8502408189', DATE '2026-12-11'),
  ('7271059520', DATE '2026-12-11'),
  ('7206986336', DATE '2026-12-11'),
  ('5625310621', DATE '2026-12-11'),
  ('7551111139', DATE '2026-12-11'),
  ('7475170159', DATE '2026-12-11'),
  ('7551721524', DATE '2026-12-11'),
  ('7441027310', DATE '2026-12-11'),
  ('7442223656', DATE '2026-12-11'),
  ('7443235555', DATE '2026-12-12'),
  ('7444472461', DATE '2026-12-12'),
  ('7411057030', DATE '2026-12-12'),
  ('7451241041', DATE '2026-12-12'),
  ('7441173766', DATE '2026-12-12'),
  ('7441360165', DATE '2026-12-12'),
  ('7552599796', DATE '2026-12-12'),
  ('7551405497', DATE '2026-12-12'),
  ('7441359017', DATE '2026-12-12'),
  ('7471632916', DATE '2026-12-12'),
  ('7471328577', DATE '2026-12-12'),
  ('7571110345', DATE '2026-12-12'),
  ('7421134859', DATE '2026-12-12'),
  ('7471229281', DATE '2026-12-12'),
  ('7551726451', DATE '2026-12-12'),
  ('7471486111', DATE '2026-12-12'),
  ('7443590860', DATE '2026-12-12'),
  ('7561161117', DATE '2026-12-12'),
  ('8139879740', DATE '2026-12-12'),
  ('7442227949', DATE '2026-12-12'),
  ('7571001661', DATE '2026-12-12'),
  ('7444142001', DATE '2026-12-12'),
  ('7471779544', DATE '2026-12-12'),
  ('7444497627', DATE '2026-12-13'),
  ('7331184643', DATE '2026-12-13'),
  ('7471046393', DATE '2026-12-13'),
  ('7411213731', DATE '2026-12-13'),
  ('7471417378', DATE '2026-12-13'),
  ('7421067978', DATE '2026-12-13'),
  ('7471975761', DATE '2026-12-13'),
  ('7331275595', DATE '2026-12-13'),
  ('7443093255', DATE '2026-12-13'),
  ('7441700964', DATE '2026-12-13'),
  ('7571474444', DATE '2026-12-13'),
  ('7411549386', DATE '2026-12-13'),
  ('7441664952', DATE '2026-12-13'),
  ('7445047718', DATE '2026-12-13'),
  ('7621243586', DATE '2026-12-13'),
  ('7531410089', DATE '2026-12-13'),
  ('7551367612', DATE '2026-12-13'),
  ('7441639153', DATE '2026-12-13'),
  ('7421130389', DATE '2026-12-13'),
  ('7541181132', DATE '2026-12-13'),
  ('7444077414', DATE '2026-12-13'),
  ('7551010477', DATE '2026-12-13'),
  ('4085408644', DATE '2026-12-13'),
  ('7331516097', DATE '2026-12-13'),
  ('7441023948', DATE '2026-12-14'),
  ('7471245784', DATE '2026-12-14'),
  ('7442285013', DATE '2026-12-14'),
  ('7551499305', DATE '2026-12-14'),
  ('2216636183', DATE '2026-12-14'),
  ('4251121063', DATE '2026-12-14'),
  ('7671134168', DATE '2026-12-14'),
  ('7441278328', DATE '2026-12-14'),
  ('7555581349', DATE '2026-12-14'),
  ('7331914125', DATE '2026-12-14'),
  ('7443213586', DATE '2026-12-14'),
  ('7442389001', DATE '2026-12-14'),
  ('7561221977', DATE '2026-12-14'),
  ('7333367591', DATE '2026-12-14'),
  ('7335831160', DATE '2026-12-14'),
  ('7473323212', DATE '2026-12-14'),
  ('7471126680', DATE '2026-12-14'),
  ('7561227897', DATE '2026-12-14'),
  ('2221831012', DATE '2026-12-14'),
  ('7561161899', DATE '2026-12-14'),
  ('7442640154', DATE '2026-12-14'),
  ('5632049924', DATE '2026-12-14'),
  ('7421200106', DATE '2026-12-14'),
  ('7451240126', DATE '2026-12-15'),
  ('7441911081', DATE '2026-12-15'),
  ('7331257705', DATE '2026-12-15'),
  ('7671150670', DATE '2026-12-15'),
  ('7581033224', DATE '2026-12-15'),
  ('7441034549', DATE '2026-12-15'),
  ('7444542104', DATE '2026-12-15'),
  ('5549254689', DATE '2026-12-15'),
  ('7471745577', DATE '2026-12-15'),
  ('7443091078', DATE '2026-12-15'),
  ('7451371713', DATE '2026-12-15'),
  ('7442084889', DATE '2026-12-15'),
  ('7443480148', DATE '2026-12-15'),
  ('2491875051', DATE '2026-12-15'),
  ('7442057572', DATE '2026-12-15'),
  ('7471483730', DATE '2026-12-15'),
  ('7471363102', DATE '2026-12-15'),
  ('7671100010', DATE '2026-12-15'),
  ('7551022990', DATE '2026-12-15'),
  ('7445085963', DATE '2026-12-15'),
  ('7421112723', DATE '2026-12-15'),
  ('7331069014', DATE '2026-12-15'),
  ('7471291847', DATE '2026-12-15'),
  ('7471080655', DATE '2026-12-15'),
  ('7451068040', DATE '2026-12-15'),
  ('7442259206', DATE '2026-12-16'),
  ('7321062550', DATE '2026-12-16'),
  ('7441740668', DATE '2026-12-16'),
  ('7445035814', DATE '2026-12-16'),
  ('7444497135', DATE '2026-12-16'),
  ('7445009815', DATE '2026-12-16'),
  ('7442329957', DATE '2026-12-16'),
  ('9622945175', DATE '2026-12-16'),
  ('7531553517', DATE '2026-12-16'),
  ('7444490310', DATE '2026-12-16'),
  ('7561233809', DATE '2026-12-16'),
  ('7411199331', DATE '2026-12-16'),
  ('7551144689', DATE '2026-12-16'),
  ('7441777249', DATE '2026-12-16'),
  ('7551436427', DATE '2026-12-16'),
  ('7443360844', DATE '2026-12-16'),
  ('5525634226', DATE '2026-12-16'),
  ('7443322904', DATE '2026-12-16'),
  ('7444526951', DATE '2026-12-16'),
  ('3162376233', DATE '2026-12-16'),
  ('2223341830', DATE '2026-12-16'),
  ('7472202862', DATE '2026-12-16'),
  ('7441704688', DATE '2026-12-17'),
  ('7551010100', DATE '2026-12-17'),
  ('7321223868', DATE '2026-12-17'),
  ('7442044149', DATE '2026-12-17'),
  ('7561198067', DATE '2026-12-17'),
  ('7441233487', DATE '2026-12-17'),
  ('2212006076', DATE '2026-12-17'),
  ('7471748937', DATE '2026-12-17'),
  ('7571189858', DATE '2026-12-17'),
  ('7441461756', DATE '2026-12-17'),
  ('7471101439', DATE '2026-12-17'),
  ('7541121116', DATE '2026-12-17'),
  ('7561264479', DATE '2026-12-17'),
  ('7444528094', DATE '2026-12-17'),
  ('7411071386', DATE '2026-12-17'),
  ('7775689597', DATE '2026-12-17'),
  ('7321097538', DATE '2026-12-18'),
  ('7561077407', DATE '2026-12-18'),
  ('7571552317', DATE '2026-12-18'),
  ('7442557010', DATE '2026-12-18'),
  ('7443130177', DATE '2026-12-18'),
  ('7223143289', DATE '2026-12-18'),
  ('7811092489', DATE '2026-12-18'),
  ('7331258512', DATE '2026-12-18'),
  ('7551724155', DATE '2026-12-18'),
  ('7571200046', DATE '2026-12-18'),
  ('7441362575', DATE '2026-12-18'),
  ('4939396530', DATE '2026-12-18'),
  ('7321119625', DATE '2026-12-19'),
  ('7671043951', DATE '2026-12-19'),
  ('7441580504', DATE '2026-12-19'),
  ('2213012985', DATE '2026-12-19'),
  ('7331014575', DATE '2026-12-19'),
  ('7561496373', DATE '2026-12-19'),
  ('7471523445', DATE '2026-12-19'),
  ('7562460500', DATE '2026-12-19'),
  ('5587801967', DATE '2026-12-19'),
  ('7441778209', DATE '2026-12-19'),
  ('7544742243', DATE '2026-12-19'),
  ('9737047259', DATE '2026-12-19'),
  ('7442944591', DATE '2026-12-19'),
  ('7471069927', DATE '2026-12-19'),
  ('7551416267', DATE '2026-12-19'),
  ('7571259530', DATE '2026-12-19'),
  ('7443267475', DATE '2026-12-19'),
  ('7441473396', DATE '2026-12-19'),
  ('7443387175', DATE '2026-12-20'),
  ('7672127570', DATE '2026-12-20'),
  ('7321154645', DATE '2026-12-20'),
  ('7671210516', DATE '2026-12-20'),
  ('7811000226', DATE '2026-12-20'),
  ('7441943615', DATE '2026-12-20'),
  ('7442398518', DATE '2026-12-20'),
  ('7622122287', DATE '2026-12-20'),
  ('7581102537', DATE '2026-12-20'),
  ('2832353453', DATE '2026-12-20'),
  ('7444300144', DATE '2026-12-20'),
  ('7411457762', DATE '2026-12-20'),
  ('7551153326', DATE '2026-12-20'),
  ('6244071360', DATE '2026-12-20'),
  ('7444278748', DATE '2026-12-20'),
  ('7444637423', DATE '2026-12-20'),
  ('7471601496', DATE '2026-12-20'),
  ('7471063443', DATE '2026-12-20'),
  ('7447269757', DATE '2026-12-20'),
  ('7444089294', DATE '2026-12-20'),
  ('7441649058', DATE '2026-12-20'),
  ('7551295074', DATE '2026-12-20'),
  ('7671011999', DATE '2026-12-20'),
  ('7421008635', DATE '2026-12-20'),
  ('7472233760', DATE '2026-12-20'),
  ('7451242312', DATE '2026-12-20'),
  ('7551332180', DATE '2026-12-20'),
  ('3141003938', DATE '2026-12-20'),
  ('7811000221', DATE '2026-12-20'),
  ('4441908048', DATE '2026-12-20'),
  ('7441201778', DATE '2026-12-20'),
  ('7451161491', DATE '2026-12-20');

-- ===== VISTA PREVIA 1: leads NUEVOS creados por la importación (creados desde el 11/12/2026) =====
SELECT l.id, l."fullName", l.phone,
       (l.date AT TIME ZONE 'UTC' AT TIME ZONE 'America/Mexico_City')::date AS fecha_actual,
       f.fecha AS fecha_correcta
FROM "Lead" l
JOIN fix_fechas f ON f.phone = l.phone
WHERE l."createdAt" >= TIMESTAMP '2026-12-11 06:00:00'
  AND (l.date AT TIME ZONE 'UTC' AT TIME ZONE 'America/Mexico_City')::date <> f.fecha
ORDER BY f.fecha, l.id;

-- ===== VISTA PREVIA 2: REINGRESOS de esta importación (quedaron con 12/11 o 21/12; se esperan 16) =====
SELECT l.id, l."fullName", l.phone,
       (c."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Mexico_City')::date AS fecha_actual,
       f.fecha AS fecha_correcta
FROM "LeadComment" c
JOIN "Lead" l ON l.id = c."leadId"
JOIN fix_fechas f ON f.phone = l.phone
WHERE c.type = 'SYSTEM_REACTIVATED'
  AND c.text LIKE 'Reingreso vía importación%'
  AND (c."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Mexico_City')::date IN (DATE '2026-11-12', DATE '2026-12-21') -- solo los de ESTA importación
  AND (c."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Mexico_City')::date <> f.fecha
ORDER BY f.fecha, l.id;

-- ===== CORRECCIÓN =====
-- 1) Fecha de los leads nuevos
UPDATE "Lead" l
SET date = f.fecha + TIME '18:00'
FROM fix_fechas f
WHERE f.phone = l.phone
  AND l."createdAt" >= TIMESTAMP '2026-12-11 06:00:00'
  AND (l.date AT TIME ZONE 'UTC' AT TIME ZONE 'America/Mexico_City')::date <> f.fecha;

-- 2) Fecha del registro de reingreso en la bitácora (de aquí leen el filtro de mes y los KPIs)
UPDATE "LeadComment" c
SET "createdAt" = f.fecha + TIME '18:00'
FROM "Lead" l, fix_fechas f
WHERE l.id = c."leadId" AND f.phone = l.phone
  AND c.type = 'SYSTEM_REACTIVATED'
  AND c.text LIKE 'Reingreso vía importación%'
  AND (c."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Mexico_City')::date IN (DATE '2026-11-12', DATE '2026-12-21') -- solo los de ESTA importación
  AND (c."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Mexico_City')::date <> f.fecha;

-- 3) lastReturnedAt = último reingreso real de cada lead afectado
UPDATE "Lead" l
SET "lastReturnedAt" = r.ultimo
FROM (
  SELECT c."leadId", MAX(c."createdAt") AS ultimo
  FROM "LeadComment" c
  JOIN "Lead" l2 ON l2.id = c."leadId"
  JOIN fix_fechas f ON f.phone = l2.phone
  WHERE c.type = 'SYSTEM_REACTIVATED'
  GROUP BY c."leadId"
) r
WHERE r."leadId" = l.id;

-- ===== VERIFICACIÓN: debe salir 0 en las dos columnas =====
SELECT
  (SELECT COUNT(*) FROM "Lead" l JOIN fix_fechas f ON f.phone = l.phone
    WHERE l."createdAt" >= TIMESTAMP '2026-12-11 06:00:00'
      AND (l.date AT TIME ZONE 'UTC' AT TIME ZONE 'America/Mexico_City')::date <> f.fecha) AS leads_pendientes,
  (SELECT COUNT(*) FROM "LeadComment" c JOIN "Lead" l ON l.id = c."leadId" JOIN fix_fechas f ON f.phone = l.phone
    WHERE c.type = 'SYSTEM_REACTIVATED' AND c.text LIKE 'Reingreso vía importación%'
  AND (c."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Mexico_City')::date IN (DATE '2026-11-12', DATE '2026-12-21') -- solo los de ESTA importación
      AND (c."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'America/Mexico_City')::date <> f.fecha) AS reingresos_pendientes;

-- Ahora escribe:  COMMIT;   (guardar)   o   ROLLBACK;   (deshacer)