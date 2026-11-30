-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('HUNTER', 'CN', 'LO', 'GC', 'INGRESSANTE');

-- CreateEnum
CREATE TYPE "CycleKind" AS ENUM ('CYCLE', 'HACKATHON');

-- CreateEnum
CREATE TYPE "CycleStatus" AS ENUM ('PLANNED', 'ACTIVE', 'CLOSED');

-- CreateEnum
CREATE TYPE "GrammaticalGender" AS ENUM ('MASCULINO', 'FEMININO', 'SEM_ARTIGO');

-- CreateEnum
CREATE TYPE "Channel" AS ENUM ('LINKEDIN', 'WHATSAPP', 'EMAIL', 'CALL');

-- CreateEnum
CREATE TYPE "PersonaField" AS ENUM ('JOB_TITLE', 'HEADLINE');

-- CreateEnum
CREATE TYPE "ApproachStatus" AS ENUM ('WAITING', 'IN_CADENCE', 'CONVERSATION', 'AT_BOOKED', 'DONE', 'DISCARDED');

-- CreateEnum
CREATE TYPE "CloseReason" AS ENUM ('CADENCE_FINISHED', 'NEGATIVE_REPLY', 'CONVERSATION_CLOSED', 'AT_BOOKED', 'DISCARDED');

-- CreateEnum
CREATE TYPE "ResponseKind" AS ENUM ('POSITIVE', 'NEGATIVE');

-- CreateEnum
CREATE TYPE "CallOutcome" AS ENUM ('ANSWERED', 'NO_ANSWER', 'VOICEMAIL', 'POSITIVE', 'NEGATIVE');

-- CreateEnum
CREATE TYPE "AtType" AS ENUM ('DIAGNOSTICO', 'APROFUNDAMENTO');

-- CreateEnum
CREATE TYPE "AtStatus" AS ENUM ('SCHEDULED', 'DONE', 'NO_SHOW', 'CANCELED');

-- CreateEnum
CREATE TYPE "AtEventType" AS ENUM ('BOOKED', 'RESCHEDULED', 'NO_SHOW', 'DONE', 'CANCELED', 'REOPENED', 'PIPEDRIVE_STAGE');

-- CreateEnum
CREATE TYPE "Origin" AS ENUM ('APP', 'SKILL', 'PIPEDRIVE_WEBHOOK', 'PIPEDRIVE_SYNC', 'IMPORT');

-- CreateEnum
CREATE TYPE "FunnelStage" AS ENUM ('AT_DIAGNOSTICO_MARCADA', 'AT_DIAGNOSTICO_REALIZADA', 'AT_APROFUNDAMENTO_MARCADA', 'PROPOSTA_AGENDADA', 'NEGOCIACAO', 'APROVACAO_VERBAL', 'OTHER');

-- CreateEnum
CREATE TYPE "PdDealStatus" AS ENUM ('OPEN', 'WON', 'LOST', 'DELETED');

-- CreateEnum
CREATE TYPE "ExperimentStatus" AS ENUM ('PLANNED', 'RUNNING', 'FINISHED');

-- CreateEnum
CREATE TYPE "ScoringEvent" AS ENUM ('COMPANY_PROSPECTED', 'TOUCH_SENT', 'TOUCH_ON_TIME', 'POSITIVE_REPLY', 'AT_BOOKED', 'AT_DONE', 'AT_NO_SHOW', 'AT_CANCELED', 'AT_ADVANCED');

-- CreateTable
CREATE TABLE "user" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN,
    "image" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session" (
    "id" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "userId" TEXT NOT NULL,

    CONSTRAINT "session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMP(3),
    "refreshTokenExpiresAt" TIMESTAMP(3),
    "scope" TEXT,
    "password" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "verification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "member" (
    "id" UUID NOT NULL,
    "userId" TEXT,
    "email" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "messageName" TEXT,
    "gender" "GrammaticalGender" NOT NULL DEFAULT 'SEM_ARTIGO',
    "login" TEXT,
    "aliases" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "pipedriveUserId" INTEGER,
    "pipedriveHunterOptionId" INTEGER,
    "isAdmin" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "member_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cycle" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "CycleKind" NOT NULL,
    "status" "CycleStatus" NOT NULL DEFAULT 'PLANNED',
    "startsOn" DATE NOT NULL,
    "endsOn" DATE,
    "closedAt" TIMESTAMPTZ(6),
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "cycle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cycle_member" (
    "id" UUID NOT NULL,
    "cycleId" UUID NOT NULL,
    "memberId" UUID NOT NULL,
    "roles" "Role"[],
    "joinedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cycle_member_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "week" (
    "id" UUID NOT NULL,
    "cycleId" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "startsOn" DATE NOT NULL,
    "endsOn" DATE NOT NULL,
    "meetingOn" DATE,
    "companyTarget" INTEGER,
    "atTarget" INTEGER,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "week_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "allocation" (
    "id" UUID NOT NULL,
    "weekId" UUID NOT NULL,
    "memberId" UUID NOT NULL,
    "sectorId" UUID NOT NULL,
    "subsectorId" UUID,
    "experimentVariantId" UUID,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "allocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "holiday" (
    "date" DATE NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "holiday_pkey" PRIMARY KEY ("date")
);

-- CreateTable
CREATE TABLE "org_config" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "orgName" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'America/Sao_Paulo',
    "allowedEmailDomain" TEXT,
    "companyBlockDays" INTEGER NOT NULL DEFAULT 90,
    "pipedrivePipelineId" INTEGER,
    "pipedriveLabelId" INTEGER,
    "pipedriveFieldKeys" JSONB NOT NULL DEFAULT '{}',
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "org_config_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sector" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "parentId" UUID,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "sector_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_size" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "company_size_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "persona" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "persona_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "persona_rule" (
    "id" UUID NOT NULL,
    "personaId" UUID NOT NULL,
    "field" "PersonaField" NOT NULL,
    "pattern" TEXT NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "persona_rule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cadence_step" (
    "step" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "channel" "Channel" NOT NULL,
    "offsetBusinessDays" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "cadence_step_pkey" PRIMARY KEY ("step")
);

-- CreateTable
CREATE TABLE "message_template" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "step" INTEGER NOT NULL,
    "sectorId" UUID,
    "personaId" UUID,
    "experimentVariantId" UUID,
    "body" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_template_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "gender" "GrammaticalGender" NOT NULL DEFAULT 'SEM_ARTIGO',
    "sectorId" UUID NOT NULL,
    "subsectorId" UUID,
    "sizeId" UUID,
    "pipedriveOrgId" INTEGER,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "company_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_prospection" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "memberId" UUID NOT NULL,
    "weekId" UUID,
    "prospectedOn" DATE NOT NULL,
    "lastActivityAt" TIMESTAMPTZ(6) NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "company_prospection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_block" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "until" DATE,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "company_block_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "companyId" UUID NOT NULL,
    "jobTitle" TEXT NOT NULL DEFAULT '',
    "headline" TEXT NOT NULL DEFAULT '',
    "phone" TEXT,
    "linkedinUrl" TEXT,
    "noWhatsapp" BOOLEAN NOT NULL DEFAULT false,
    "personaId" UUID,
    "personaSuggestedId" UUID,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "contact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approach" (
    "id" UUID NOT NULL,
    "contactId" UUID NOT NULL,
    "memberId" UUID NOT NULL,
    "cycleId" UUID NOT NULL,
    "weekId" UUID,
    "companyProspectionId" UUID,
    "status" "ApproachStatus" NOT NULL DEFAULT 'WAITING',
    "currentRound" INTEGER NOT NULL DEFAULT 1,
    "connectedOn" DATE,
    "cadenceStartOn" DATE,
    "closedAt" TIMESTAMPTZ(6),
    "closeReason" "CloseReason",
    "importedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "approach_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "touch" (
    "id" UUID NOT NULL,
    "approachId" UUID NOT NULL,
    "round" INTEGER NOT NULL DEFAULT 1,
    "step" INTEGER NOT NULL,
    "channel" "Channel" NOT NULL,
    "plannedOn" DATE NOT NULL,
    "sentAt" TIMESTAMPTZ(6),
    "sentOn" DATE,
    "isLate" BOOLEAN NOT NULL DEFAULT false,
    "skipped" BOOLEAN NOT NULL DEFAULT false,
    "templateId" UUID,
    "callOutcome" "CallOutcome",
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "touch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact_response" (
    "id" UUID NOT NULL,
    "approachId" UUID NOT NULL,
    "round" INTEGER NOT NULL DEFAULT 1,
    "kind" "ResponseKind" NOT NULL,
    "respondedOn" DATE NOT NULL,
    "originStep" INTEGER,
    "registeredAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contact_response_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resumption" (
    "id" UUID NOT NULL,
    "approachId" UUID NOT NULL,
    "resumeOn" DATE NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resumedAt" TIMESTAMPTZ(6),
    "startedRound" INTEGER,

    CONSTRAINT "resumption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "follow_up_task" (
    "id" UUID NOT NULL,
    "approachId" UUID NOT NULL,
    "memberId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "dueOn" DATE NOT NULL,
    "doneAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "follow_up_task_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "at" (
    "id" UUID NOT NULL,
    "type" "AtType" NOT NULL DEFAULT 'DIAGNOSTICO',
    "status" "AtStatus" NOT NULL DEFAULT 'SCHEDULED',
    "bookedAt" TIMESTAMPTZ(6) NOT NULL,
    "scheduledOriginal" TIMESTAMPTZ(6) NOT NULL,
    "scheduledCurrent" TIMESTAMPTZ(6) NOT NULL,
    "statusAt" TIMESTAMPTZ(6),
    "hunterId" UUID,
    "cycleId" UUID,
    "cnId" UUID,
    "approachId" UUID,
    "contactId" UUID,
    "prospectNameRaw" TEXT NOT NULL,
    "companyNameRaw" TEXT NOT NULL,
    "jobTitleRaw" TEXT,
    "linkedinRaw" TEXT,
    "channelRaw" TEXT,
    "prospectingReason" TEXT,
    "fichaRaw" TEXT,
    "fichaMessage" TEXT,
    "origin" "Origin" NOT NULL,
    "reconciledAt" TIMESTAMPTZ(6),
    "reconciledById" UUID,
    "pipedriveDealId" INTEGER,
    "pipedrivePersonId" INTEGER,
    "pipedriveOrgId" INTEGER,
    "pipedriveStageId" INTEGER,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "at_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "at_event" (
    "id" UUID NOT NULL,
    "atId" UUID NOT NULL,
    "type" "AtEventType" NOT NULL,
    "occurredAt" TIMESTAMPTZ(6) NOT NULL,
    "previousScheduledFor" TIMESTAMPTZ(6),
    "newScheduledFor" TIMESTAMPTZ(6),
    "reason" TEXT,
    "author" TEXT,
    "origin" "Origin" NOT NULL,
    "pipedriveRef" TEXT,
    "pipedriveStageId" INTEGER,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "at_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "at_pipedrive_activity" (
    "atId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "activityId" INTEGER NOT NULL,

    CONSTRAINT "at_pipedrive_activity_pkey" PRIMARY KEY ("atId","kind")
);

-- CreateTable
CREATE TABLE "pipedrive_stage" (
    "stageId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "sort" INTEGER NOT NULL,
    "funnelStage" "FunnelStage" NOT NULL DEFAULT 'OTHER',
    "countsAsAdvance" BOOLEAN NOT NULL DEFAULT false,
    "targetDays" INTEGER,

    CONSTRAINT "pipedrive_stage_pkey" PRIMARY KEY ("stageId")
);

-- CreateTable
CREATE TABLE "pd_deal" (
    "dealId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "status" "PdDealStatus" NOT NULL,
    "pipelineId" INTEGER,
    "stageId" INTEGER,
    "orgId" INTEGER,
    "personId" INTEGER,
    "memberId" UUID,
    "isOutbound" BOOLEAN NOT NULL DEFAULT false,
    "entryChannel" TEXT,
    "jobTitle" TEXT,
    "companySize" TEXT,
    "labels" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "value" DECIMAL(14,2),
    "currency" TEXT,
    "lostReason" TEXT,
    "addTime" TIMESTAMPTZ(6),
    "stageChangeTime" TIMESTAMPTZ(6),
    "wonTime" TIMESTAMPTZ(6),
    "lostTime" TIMESTAMPTZ(6),
    "updateTime" TIMESTAMPTZ(6),
    "syncedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "pd_deal_pkey" PRIMARY KEY ("dealId")
);

-- CreateTable
CREATE TABLE "pd_deal_stage" (
    "dealId" INTEGER NOT NULL,
    "stageId" INTEGER NOT NULL,
    "enteredAt" TIMESTAMPTZ(6) NOT NULL,
    "leftAt" TIMESTAMPTZ(6),

    CONSTRAINT "pd_deal_stage_pkey" PRIMARY KEY ("dealId","stageId","enteredAt")
);

-- CreateTable
CREATE TABLE "pd_task" (
    "activityId" INTEGER NOT NULL,
    "dealId" INTEGER NOT NULL,
    "memberId" UUID,
    "subject" TEXT NOT NULL,
    "type" TEXT,
    "dueDate" DATE,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "addTime" TIMESTAMPTZ(6),
    "markedAsDoneTime" TIMESTAMPTZ(6),

    CONSTRAINT "pd_task_pkey" PRIMARY KEY ("activityId")
);

-- CreateTable
CREATE TABLE "pipedrive_webhook_log" (
    "id" BIGSERIAL NOT NULL,
    "event" TEXT,
    "objectId" INTEGER,
    "payload" JSONB NOT NULL,
    "receivedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMPTZ(6),
    "error" TEXT,

    CONSTRAINT "pipedrive_webhook_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "experiment" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" "ExperimentStatus" NOT NULL DEFAULT 'PLANNED',
    "startWeekId" UUID NOT NULL,
    "endWeekId" UUID NOT NULL,
    "conclusion" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "experiment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "experiment_variant" (
    "id" UUID NOT NULL,
    "experimentId" UUID NOT NULL,
    "label" TEXT NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "experiment_variant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scoring_rule" (
    "id" UUID NOT NULL,
    "cycleId" UUID,
    "event" "ScoringEvent" NOT NULL,
    "points" DECIMAL(8,2) NOT NULL,

    CONSTRAINT "scoring_rule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cycle_snapshot" (
    "id" UUID NOT NULL,
    "cycleId" UUID NOT NULL,
    "memberId" UUID NOT NULL,
    "points" DECIMAL(10,2) NOT NULL,
    "data" JSONB NOT NULL,
    "frozenAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "cycle_snapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" UUID NOT NULL,
    "actorId" UUID,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT,
    "data" JSONB,
    "at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_email_key" ON "user"("email");

-- CreateIndex
CREATE INDEX "session_userId_idx" ON "session"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "session_token_key" ON "session"("token");

-- CreateIndex
CREATE INDEX "account_userId_idx" ON "account"("userId");

-- CreateIndex
CREATE INDEX "verification_identifier_idx" ON "verification"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "member_userId_key" ON "member"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "member_email_key" ON "member"("email");

-- CreateIndex
CREATE UNIQUE INDEX "member_login_key" ON "member"("login");

-- CreateIndex
CREATE UNIQUE INDEX "member_pipedriveUserId_key" ON "member"("pipedriveUserId");

-- CreateIndex
CREATE UNIQUE INDEX "cycle_code_key" ON "cycle"("code");

-- CreateIndex
CREATE INDEX "cycle_status_idx" ON "cycle"("status");

-- CreateIndex
CREATE INDEX "cycle_member_memberId_idx" ON "cycle_member"("memberId");

-- CreateIndex
CREATE UNIQUE INDEX "cycle_member_cycleId_memberId_key" ON "cycle_member"("cycleId", "memberId");

-- CreateIndex
CREATE INDEX "week_startsOn_idx" ON "week"("startsOn");

-- CreateIndex
CREATE UNIQUE INDEX "week_cycleId_number_key" ON "week"("cycleId", "number");

-- CreateIndex
CREATE INDEX "allocation_memberId_idx" ON "allocation"("memberId");

-- CreateIndex
CREATE INDEX "allocation_sectorId_idx" ON "allocation"("sectorId");

-- CreateIndex
CREATE UNIQUE INDEX "allocation_weekId_memberId_key" ON "allocation"("weekId", "memberId");

-- CreateIndex
CREATE UNIQUE INDEX "company_size_code_key" ON "company_size"("code");

-- CreateIndex
CREATE UNIQUE INDEX "persona_code_key" ON "persona"("code");

-- CreateIndex
CREATE INDEX "persona_rule_personaId_idx" ON "persona_rule"("personaId");

-- CreateIndex
CREATE INDEX "message_template_step_active_idx" ON "message_template"("step", "active");

-- CreateIndex
CREATE UNIQUE INDEX "message_template_code_version_key" ON "message_template"("code", "version");

-- CreateIndex
CREATE UNIQUE INDEX "company_nameKey_key" ON "company"("nameKey");

-- CreateIndex
CREATE INDEX "company_sectorId_idx" ON "company"("sectorId");

-- CreateIndex
CREATE INDEX "company_prospection_companyId_lastActivityAt_idx" ON "company_prospection"("companyId", "lastActivityAt" DESC);

-- CreateIndex
CREATE INDEX "company_prospection_memberId_prospectedOn_idx" ON "company_prospection"("memberId", "prospectedOn");

-- CreateIndex
CREATE INDEX "company_prospection_weekId_idx" ON "company_prospection"("weekId");

-- CreateIndex
CREATE INDEX "company_block_companyId_idx" ON "company_block"("companyId");

-- CreateIndex
CREATE INDEX "contact_companyId_nameKey_idx" ON "contact"("companyId", "nameKey");

-- CreateIndex
CREATE INDEX "approach_memberId_importedAt_idx" ON "approach"("memberId", "importedAt" DESC);

-- CreateIndex
CREATE INDEX "approach_cycleId_status_idx" ON "approach"("cycleId", "status");

-- CreateIndex
CREATE INDEX "approach_contactId_idx" ON "approach"("contactId");

-- CreateIndex
CREATE INDEX "approach_weekId_idx" ON "approach"("weekId");

-- CreateIndex
CREATE INDEX "touch_sentOn_idx" ON "touch"("sentOn");

-- CreateIndex
CREATE INDEX "touch_templateId_idx" ON "touch"("templateId");

-- CreateIndex
CREATE UNIQUE INDEX "touch_approachId_round_step_key" ON "touch"("approachId", "round", "step");

-- CreateIndex
CREATE INDEX "contact_response_respondedOn_idx" ON "contact_response"("respondedOn");

-- CreateIndex
CREATE UNIQUE INDEX "contact_response_approachId_round_key" ON "contact_response"("approachId", "round");

-- CreateIndex
CREATE INDEX "resumption_resumeOn_idx" ON "resumption"("resumeOn");

-- CreateIndex
CREATE INDEX "resumption_approachId_idx" ON "resumption"("approachId");

-- CreateIndex
CREATE INDEX "follow_up_task_memberId_dueOn_idx" ON "follow_up_task"("memberId", "dueOn");

-- CreateIndex
CREATE INDEX "follow_up_task_approachId_idx" ON "follow_up_task"("approachId");

-- CreateIndex
CREATE UNIQUE INDEX "at_pipedriveDealId_key" ON "at"("pipedriveDealId");

-- CreateIndex
CREATE INDEX "at_bookedAt_idx" ON "at"("bookedAt");

-- CreateIndex
CREATE INDEX "at_cycleId_bookedAt_idx" ON "at"("cycleId", "bookedAt");

-- CreateIndex
CREATE INDEX "at_hunterId_bookedAt_idx" ON "at"("hunterId", "bookedAt");

-- CreateIndex
CREATE INDEX "at_approachId_idx" ON "at"("approachId");

-- CreateIndex
CREATE INDEX "at_status_idx" ON "at"("status");

-- CreateIndex
CREATE INDEX "at_event_atId_occurredAt_idx" ON "at_event"("atId", "occurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "at_event_origin_pipedriveRef_key" ON "at_event"("origin", "pipedriveRef");

-- CreateIndex
CREATE UNIQUE INDEX "at_pipedrive_activity_activityId_key" ON "at_pipedrive_activity"("activityId");

-- CreateIndex
CREATE INDEX "pd_deal_isOutbound_status_idx" ON "pd_deal"("isOutbound", "status");

-- CreateIndex
CREATE INDEX "pd_deal_memberId_idx" ON "pd_deal"("memberId");

-- CreateIndex
CREATE INDEX "pd_deal_stage_stageId_enteredAt_idx" ON "pd_deal_stage"("stageId", "enteredAt");

-- CreateIndex
CREATE INDEX "pd_task_memberId_dueDate_idx" ON "pd_task"("memberId", "dueDate");

-- CreateIndex
CREATE INDEX "pipedrive_webhook_log_receivedAt_idx" ON "pipedrive_webhook_log"("receivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "experiment_variant_experimentId_label_key" ON "experiment_variant"("experimentId", "label");

-- CreateIndex
CREATE UNIQUE INDEX "cycle_snapshot_cycleId_memberId_key" ON "cycle_snapshot"("cycleId", "memberId");

-- CreateIndex
CREATE INDEX "audit_log_entity_entityId_idx" ON "audit_log"("entity", "entityId");

-- CreateIndex
CREATE INDEX "audit_log_at_idx" ON "audit_log"("at");

-- AddForeignKey
ALTER TABLE "session" ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account" ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "member" ADD CONSTRAINT "member_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cycle_member" ADD CONSTRAINT "cycle_member_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "cycle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cycle_member" ADD CONSTRAINT "cycle_member_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "week" ADD CONSTRAINT "week_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "cycle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allocation" ADD CONSTRAINT "allocation_weekId_fkey" FOREIGN KEY ("weekId") REFERENCES "week"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allocation" ADD CONSTRAINT "allocation_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allocation" ADD CONSTRAINT "allocation_sectorId_fkey" FOREIGN KEY ("sectorId") REFERENCES "sector"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allocation" ADD CONSTRAINT "allocation_subsectorId_fkey" FOREIGN KEY ("subsectorId") REFERENCES "sector"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allocation" ADD CONSTRAINT "allocation_experimentVariantId_fkey" FOREIGN KEY ("experimentVariantId") REFERENCES "experiment_variant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sector" ADD CONSTRAINT "sector_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "sector"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "persona_rule" ADD CONSTRAINT "persona_rule_personaId_fkey" FOREIGN KEY ("personaId") REFERENCES "persona"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_template" ADD CONSTRAINT "message_template_step_fkey" FOREIGN KEY ("step") REFERENCES "cadence_step"("step") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_template" ADD CONSTRAINT "message_template_sectorId_fkey" FOREIGN KEY ("sectorId") REFERENCES "sector"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_template" ADD CONSTRAINT "message_template_personaId_fkey" FOREIGN KEY ("personaId") REFERENCES "persona"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_template" ADD CONSTRAINT "message_template_experimentVariantId_fkey" FOREIGN KEY ("experimentVariantId") REFERENCES "experiment_variant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company" ADD CONSTRAINT "company_sectorId_fkey" FOREIGN KEY ("sectorId") REFERENCES "sector"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company" ADD CONSTRAINT "company_subsectorId_fkey" FOREIGN KEY ("subsectorId") REFERENCES "sector"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company" ADD CONSTRAINT "company_sizeId_fkey" FOREIGN KEY ("sizeId") REFERENCES "company_size"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_prospection" ADD CONSTRAINT "company_prospection_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_prospection" ADD CONSTRAINT "company_prospection_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_prospection" ADD CONSTRAINT "company_prospection_weekId_fkey" FOREIGN KEY ("weekId") REFERENCES "week"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_block" ADD CONSTRAINT "company_block_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_block" ADD CONSTRAINT "company_block_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact" ADD CONSTRAINT "contact_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact" ADD CONSTRAINT "contact_personaId_fkey" FOREIGN KEY ("personaId") REFERENCES "persona"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact" ADD CONSTRAINT "contact_personaSuggestedId_fkey" FOREIGN KEY ("personaSuggestedId") REFERENCES "persona"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approach" ADD CONSTRAINT "approach_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "contact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approach" ADD CONSTRAINT "approach_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approach" ADD CONSTRAINT "approach_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "cycle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approach" ADD CONSTRAINT "approach_weekId_fkey" FOREIGN KEY ("weekId") REFERENCES "week"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approach" ADD CONSTRAINT "approach_companyProspectionId_fkey" FOREIGN KEY ("companyProspectionId") REFERENCES "company_prospection"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "touch" ADD CONSTRAINT "touch_approachId_fkey" FOREIGN KEY ("approachId") REFERENCES "approach"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "touch" ADD CONSTRAINT "touch_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "message_template"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_response" ADD CONSTRAINT "contact_response_approachId_fkey" FOREIGN KEY ("approachId") REFERENCES "approach"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resumption" ADD CONSTRAINT "resumption_approachId_fkey" FOREIGN KEY ("approachId") REFERENCES "approach"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_up_task" ADD CONSTRAINT "follow_up_task_approachId_fkey" FOREIGN KEY ("approachId") REFERENCES "approach"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_up_task" ADD CONSTRAINT "follow_up_task_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "at" ADD CONSTRAINT "at_hunterId_fkey" FOREIGN KEY ("hunterId") REFERENCES "member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "at" ADD CONSTRAINT "at_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "cycle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "at" ADD CONSTRAINT "at_cnId_fkey" FOREIGN KEY ("cnId") REFERENCES "member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "at" ADD CONSTRAINT "at_approachId_fkey" FOREIGN KEY ("approachId") REFERENCES "approach"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "at" ADD CONSTRAINT "at_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "contact"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "at" ADD CONSTRAINT "at_reconciledById_fkey" FOREIGN KEY ("reconciledById") REFERENCES "member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "at_event" ADD CONSTRAINT "at_event_atId_fkey" FOREIGN KEY ("atId") REFERENCES "at"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "at_pipedrive_activity" ADD CONSTRAINT "at_pipedrive_activity_atId_fkey" FOREIGN KEY ("atId") REFERENCES "at"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pd_deal" ADD CONSTRAINT "pd_deal_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pd_deal_stage" ADD CONSTRAINT "pd_deal_stage_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "pd_deal"("dealId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pd_task" ADD CONSTRAINT "pd_task_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "pd_deal"("dealId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pd_task" ADD CONSTRAINT "pd_task_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "experiment" ADD CONSTRAINT "experiment_startWeekId_fkey" FOREIGN KEY ("startWeekId") REFERENCES "week"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "experiment" ADD CONSTRAINT "experiment_endWeekId_fkey" FOREIGN KEY ("endWeekId") REFERENCES "week"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "experiment_variant" ADD CONSTRAINT "experiment_variant_experimentId_fkey" FOREIGN KEY ("experimentId") REFERENCES "experiment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scoring_rule" ADD CONSTRAINT "scoring_rule_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "cycle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cycle_snapshot" ADD CONSTRAINT "cycle_snapshot_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "cycle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cycle_snapshot" ADD CONSTRAINT "cycle_snapshot_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

