-- Ejecutar DESPUÉS de: npx prisma migrate dev --name lead_return_date
-- Haz respaldo antes (pg_dump) y corre cada bloque por separado.

-- 1) Rellenar lastReturnedAt con el último reingreso que ya existe en la bitácora
UPDATE "Lead" AS l
SET "lastReturnedAt" = r.last_at
FROM (
  SELECT "leadId", MAX("createdAt") AS last_at
  FROM "LeadComment"
  WHERE "type" = 'SYSTEM_REACTIVATED'
  GROUP BY "leadId"
) AS r
WHERE r."leadId" = l."id";

-- 2) REVISAR (solo lectura) qué teléfonos se van a normalizar a 10 dígitos
SELECT "id", "fullName", "phone",
       RIGHT(regexp_replace("phone", '\D', '', 'g'), 10) AS normalizado
FROM "Lead"
WHERE "phone" IS NOT NULL
  AND "phone" <> RIGHT(regexp_replace("phone", '\D', '', 'g'), 10);

-- 3) Normalizar teléfonos (quita espacios, guiones y lada 52/521)
UPDATE "Lead"
SET "phone" = NULLIF(RIGHT(regexp_replace("phone", '\D', '', 'g'), 10), '')
WHERE "phone" IS NOT NULL
  AND "phone" <> RIGHT(regexp_replace("phone", '\D', '', 'g'), 10);

-- 4) (Opcional) Ver teléfonos que quedan repetidos entre leads distintos
SELECT "phone", COUNT(*) AS total, array_agg("id" ORDER BY "date") AS ids
FROM "Lead"
WHERE "phone" IS NOT NULL
GROUP BY "phone"
HAVING COUNT(*) > 1
ORDER BY total DESC;
