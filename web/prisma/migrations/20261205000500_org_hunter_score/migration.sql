-- Hunter da Semana constants (empty = defaults in lib/outbound/hunter-score.ts)
ALTER TABLE "org_config" ADD COLUMN     "hunterScore" JSONB NOT NULL DEFAULT '{}';
