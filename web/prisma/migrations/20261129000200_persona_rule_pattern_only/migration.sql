-- PersonaRule: a regra é uma regex JS completa aplicada ao cargo e depois ao headline (sem coluna "field").
ALTER TABLE "persona_rule" DROP COLUMN "field";
DROP TYPE "PersonaField";

-- Unicidades com NULLS NOT DISTINCT recriadas como índices PARCIAIS (WHERE sempre verdadeiro).
-- Motivo: o Prisma ignora índices parciais no diff; como índices comuns, todo `migrate diff` futuro tentaria apagá-los.
DROP INDEX "sector_unique_name";
CREATE UNIQUE INDEX sector_unique_name ON "sector" ("parentId", "name") NULLS NOT DISTINCT WHERE "id" IS NOT NULL;
DROP INDEX "scoring_rule_unique_event";
CREATE UNIQUE INDEX scoring_rule_unique_event ON "scoring_rule" ("cycleId", "event") NULLS NOT DISTINCT WHERE "id" IS NOT NULL;
