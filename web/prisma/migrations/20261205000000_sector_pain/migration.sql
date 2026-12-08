-- [DOR_DO_SETOR] in messages (decision 2026-12-05, A3b): a pain text per sector; a subsector's overrides its sector's.
ALTER TABLE "sector" ADD COLUMN "pain" TEXT;
