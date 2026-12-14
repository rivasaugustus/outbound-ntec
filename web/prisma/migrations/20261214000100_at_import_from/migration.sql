-- ATs from the Pipedrive cards (user decision 2026-12-14): outbound cards created from this moment on
-- become ATs (GitHub Actions every 15 min → /api/public/pipedrive/importar). Null = import off.
ALTER TABLE "org_config" ADD COLUMN "atImportFrom" TIMESTAMPTZ(6);
UPDATE "org_config" SET "atImportFrom" = now() WHERE "atImportFrom" IS NULL;
