-- Plan 003: ATs registered from Pipedrive. One row per outbound NTec card seen (pending, registered,
-- ignored, error) and the reconciliation runs. Same RLS stance as integrity.sql: no anon/authenticated access.
-- CreateEnum
CREATE TYPE "AtSyncState" AS ENUM ('PENDING', 'REGISTERED', 'IGNORED', 'ERROR');

-- CreateTable
CREATE TABLE "pipedrive_at_sync" (
    "dealId" INTEGER NOT NULL,
    "state" "AtSyncState" NOT NULL,
    "reason" TEXT,
    "issues" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "firstSeenAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastTriedAt" TIMESTAMPTZ(6) NOT NULL,
    "atId" UUID,

    CONSTRAINT "pipedrive_at_sync_pkey" PRIMARY KEY ("dealId")
);

-- CreateTable
CREATE TABLE "pipedrive_sync_run" (
    "id" BIGSERIAL NOT NULL,
    "kind" TEXT NOT NULL,
    "startedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMPTZ(6),
    "processed" INTEGER NOT NULL DEFAULT 0,
    "registered" INTEGER NOT NULL DEFAULT 0,
    "pending" INTEGER NOT NULL DEFAULT 0,
    "errors" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,

    CONSTRAINT "pipedrive_sync_run_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pipedrive_at_sync_atId_key" ON "pipedrive_at_sync"("atId");

-- CreateIndex
CREATE INDEX "pipedrive_at_sync_state_idx" ON "pipedrive_at_sync"("state");

-- CreateIndex
CREATE INDEX "pipedrive_sync_run_startedAt_idx" ON "pipedrive_sync_run"("startedAt");

-- AddForeignKey
ALTER TABLE "pipedrive_at_sync" ADD CONSTRAINT "pipedrive_at_sync_atId_fkey" FOREIGN KEY ("atId") REFERENCES "at"("id") ON DELETE SET NULL ON UPDATE CASCADE;


ALTER TABLE "pipedrive_at_sync" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pipedrive_sync_run" ENABLE ROW LEVEL SECURITY;

-- (data) keys of the deal fields the AT registration reads, NTec account (checked 2026-12-08 with the
-- Pipedrive deal fields): Suborigem and its outbound options → skill channel, and Setor da Empresa.
-- Only adds keys that are missing; a fork edits org_config.
UPDATE "org_config"
SET "pipedriveFieldKeys" = "pipedriveFieldKeys" || '{"suborigem": "4fd6987bdbb61585b82d4fe99ed0cf6cbb2b2218", "suborigemChannels": {"191": "linkedin", "39": "email", "37": "whatsapp", "610": "coldcall", "36": "instagram"}}'::jsonb
WHERE "id" = 1 AND NOT ("pipedriveFieldKeys" ? 'suborigem');
UPDATE "org_config"
SET "pipedriveFieldKeys" = "pipedriveFieldKeys" || '{"companySector": "6ea1ea74da5fbb8cb6a8dd741a96a9bc8b4e379f"}'::jsonb
WHERE "id" = 1 AND NOT ("pipedriveFieldKeys" ? 'companySector');
