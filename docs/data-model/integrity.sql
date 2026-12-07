-- Fonte documentada da integridade em SQL (Plano 001, D7). Aplicada nas migrations web/prisma/migrations/*_integrity e *_persona_rule_pattern_only.
-- Regra: aqui ficam só invariantes de INTEGRIDADE que o Prisma não expressa.
-- Regra de negócio (bloqueio de empresa, cálculo de datas, status, pontuação) fica nos services em TS.
-- As colunas seguem o padrão do Prisma (camelCase entre aspas), igual às tabelas do Better Auth.

-- ── Configuração em linha única ──────────────────────────────────────────────
ALTER TABLE "org_config" ADD CONSTRAINT org_config_single_row CHECK ("id" = 1);
ALTER TABLE "org_config" ADD CONSTRAINT org_config_block_days_positive CHECK ("companyBlockDays" > 0);

-- ── Tempo ───────────────────────────────────────────────────────────────────
ALTER TABLE "cycle" ADD CONSTRAINT cycle_dates CHECK ("endsOn" IS NULL OR "endsOn" >= "startsOn");
-- Hackathon e ciclo NUNCA coexistem: no máximo um período ATIVO e períodos sem sobreposição de datas.
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE UNIQUE INDEX cycle_one_active ON "cycle" ((true)) WHERE "status" = 'ACTIVE';
ALTER TABLE "cycle" ADD CONSTRAINT cycle_no_overlap EXCLUDE USING gist (
  daterange("startsOn", "endsOn", '[]') WITH &&
);

ALTER TABLE "week" ADD CONSTRAINT week_dates CHECK ("endsOn" >= "startsOn");
-- Semanas do mesmo ciclo não se sobrepõem (as métricas contam pela data do fato dentro da semana).
ALTER TABLE "week" ADD CONSTRAINT week_no_overlap EXCLUDE USING gist (
  "cycleId" WITH =, daterange("startsOn", "endsOn", '[]') WITH &&
);
ALTER TABLE "week" ADD CONSTRAINT week_number_positive CHECK ("number" > 0);
ALTER TABLE "week" ADD CONSTRAINT week_targets_non_negative
  CHECK (("companyTarget" IS NULL OR "companyTarget" >= 0) AND ("atTarget" IS NULL OR "atTarget" >= 0));

ALTER TABLE "cycle_member" ADD CONSTRAINT cycle_member_has_role CHECK (cardinality("roles") > 0);

-- ── Unicidade com colunas que podem ser NULL (Postgres 15+: NULLS NOT DISTINCT) ──
-- Sem isso, NULL ≠ NULL e duplicatas passariam (ex.: dois setores de 1º nível com o mesmo nome).
-- Escritos como índices PARCIAIS (WHERE sempre verdadeiro) porque o Prisma ignora índices parciais no diff;
-- como índices comuns, todo `prisma migrate diff` tentaria apagá-los (migration 20261129000200).
CREATE UNIQUE INDEX sector_unique_name ON "sector" ("parentId", "name") NULLS NOT DISTINCT WHERE "id" IS NOT NULL;
CREATE UNIQUE INDEX scoring_rule_unique_event ON "scoring_rule" ("cycleId", "event") NULLS NOT DISTINCT WHERE "id" IS NOT NULL;
-- No máximo um texto ATIVO para cada combinação passo/setor/persona/variante (resolução sem ambiguidade).
CREATE UNIQUE INDEX message_template_one_active ON "message_template"
  ("step", "sectorId", "personaId", "experimentVariantId") NULLS NOT DISTINCT WHERE "active";

-- ── Setores: no máximo 2 níveis (setor → subsetor) ───────────────────────────
CREATE OR REPLACE FUNCTION sector_check_depth() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."parentId" IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM "sector" p WHERE p."id" = NEW."parentId" AND p."parentId" IS NOT NULL) THEN
      RAISE EXCEPTION 'subsetor não pode ter subsetor (máximo 2 níveis)';
    END IF;
    IF EXISTS (SELECT 1 FROM "sector" c WHERE c."parentId" = NEW."id") THEN
      RAISE EXCEPTION 'setor com subsetores não pode virar subsetor';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER sector_check_depth BEFORE INSERT OR UPDATE OF "parentId" ON "sector"
  FOR EACH ROW EXECUTE FUNCTION sector_check_depth();

-- Setor/subsetor coerentes (empresa e alocação): o setor é de 1º nível e o subsetor pertence a ele.
CREATE OR REPLACE FUNCTION check_sector_pair() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "sector" s WHERE s."id" = NEW."sectorId" AND s."parentId" IS NOT NULL) THEN
    RAISE EXCEPTION 'sectorId precisa ser um setor de 1º nível';
  END IF;
  IF NEW."subsectorId" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM "sector" s WHERE s."id" = NEW."subsectorId" AND s."parentId" = NEW."sectorId"
  ) THEN
    RAISE EXCEPTION 'subsectorId não pertence ao setor informado';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER company_check_sector BEFORE INSERT OR UPDATE OF "sectorId", "subsectorId" ON "company"
  FOR EACH ROW EXECUTE FUNCTION check_sector_pair();
CREATE TRIGGER allocation_check_sector BEFORE INSERT OR UPDATE OF "sectorId", "subsectorId" ON "allocation"
  FOR EACH ROW EXECUTE FUNCTION check_sector_pair();

-- ── Cadência ────────────────────────────────────────────────────────────────
ALTER TABLE "cadence_step" ADD CONSTRAINT cadence_step_positive CHECK ("step" > 0 AND "offsetBusinessDays" >= 0);

-- Toque pulado não tem envio; toque feito tem envio. Resultado de ligação só no canal CALL.
ALTER TABLE "touch" ADD CONSTRAINT touch_sent_xor_skipped CHECK (
  ("skipped" AND "sentAt" IS NULL AND "sentOn" IS NULL)
  OR (NOT "skipped" AND "sentAt" IS NOT NULL AND "sentOn" IS NOT NULL)
);
ALTER TABLE "touch" ADD CONSTRAINT touch_call_outcome_only_on_call
  CHECK ("callOutcome" IS NULL OR "channel" = 'CALL');
ALTER TABLE "touch" ADD CONSTRAINT touch_round_positive CHECK ("round" > 0);
ALTER TABLE "approach" ADD CONSTRAINT approach_round_positive CHECK ("currentRound" > 0);
ALTER TABLE "contact_response" ADD CONSTRAINT contact_response_round_positive CHECK ("round" > 0);
ALTER TABLE "contact_response" ADD CONSTRAINT contact_response_origin_step CHECK ("originStep" IS NULL OR "originStep" >= 0);

-- ── Abordagem: encerrada ⇔ tem motivo ───────────────────────────────────────
ALTER TABLE "approach" ADD CONSTRAINT approach_closed_has_reason
  CHECK (("closedAt" IS NULL) = ("closeReason" IS NULL));

-- ── AT: log append-only ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION at_event_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'at_event é append-only: registre um novo evento em vez de alterar/apagar';
END $$;
CREATE TRIGGER at_event_append_only BEFORE UPDATE OR DELETE ON "at_event"
  FOR EACH ROW EXECUTE FUNCTION at_event_append_only();

-- AT conciliada precisa ter hunter e abordagem; fora da fila, hunter é obrigatório (B17a).
ALTER TABLE "at" ADD CONSTRAINT at_reconciled_complete
  CHECK ("reconciledAt" IS NULL OR ("hunterId" IS NOT NULL AND "approachId" IS NOT NULL));
ALTER TABLE "at" ADD CONSTRAINT at_hunter_or_queue
  CHECK ("hunterId" IS NOT NULL OR "approachId" IS NULL);

ALTER TABLE "at_event" ADD CONSTRAINT at_event_reschedule_has_time
  CHECK ("type" NOT IN ('BOOKED', 'RESCHEDULED') OR "newScheduledFor" IS NOT NULL);
ALTER TABLE "at_event" ADD CONSTRAINT at_event_stage_has_id
  CHECK ("type" <> 'PIPEDRIVE_STAGE' OR "pipedriveStageId" IS NOT NULL);

-- ── Pipedrive ───────────────────────────────────────────────────────────────
ALTER TABLE "pd_deal_stage" ADD CONSTRAINT pd_deal_stage_dates CHECK ("leftAt" IS NULL OR "leftAt" >= "enteredAt");
ALTER TABLE "pipedrive_stage" ADD CONSTRAINT pipedrive_stage_target_days
  CHECK ("targetDays" IS NULL OR "targetDays" BETWEEN 1 AND 365);

-- ── Supabase: fechar a API REST (PostgREST) ─────────────────────────────────────
-- O app acessa o banco só pelo Prisma, no servidor, com a role do dono das tabelas (que ignora RLS).
-- Ligar o RLS sem nenhuma policy impede que a chave pública (anon/authenticated) leia ou grave pela API
-- REST do Supabase. Sem isso, as tabelas do schema public ficariam expostas.
-- Rodar de novo (ou incluir em cada migration) quando novas tabelas forem criadas.
DO $$ DECLARE t text; BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;
-- Tira os grants das roles da API nas tabelas atuais e nas FUTURAS (migrations novas já nascem fechadas).
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated;

-- A3c: uma retomada pendente por abordagem (B13).
CREATE UNIQUE INDEX resumption_one_pending ON "resumption" ("approachId") WHERE "resumedAt" IS NULL;

-- Testes A/B (A5e, migration 20261206000100): a member's variant belongs to the same experiment.
CREATE UNIQUE INDEX "experiment_variant_id_experimentId_key" ON "experiment_variant"("id", "experimentId");
ALTER TABLE "experiment_member" ADD CONSTRAINT "experiment_member_variant_same_experiment_fkey"
  FOREIGN KEY ("variantId", "experimentId") REFERENCES "experiment_variant"("id", "experimentId") ON DELETE CASCADE ON UPDATE CASCADE;
