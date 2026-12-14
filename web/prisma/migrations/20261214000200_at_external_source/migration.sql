-- B16a: o LO tira da fila de conciliação uma AT marcada fora da cadência (indicação ou e-mail).
CREATE TYPE "AtSource" AS ENUM ('REFERRAL', 'EMAIL');

ALTER TABLE "at" ADD COLUMN "externalSource" "AtSource";

-- Conciliada = ligada a uma abordagem OU marcada como indicação/e-mail; sempre com hunter (B17a).
ALTER TABLE "at" DROP CONSTRAINT at_reconciled_complete;
ALTER TABLE "at" ADD CONSTRAINT at_reconciled_complete
  CHECK ("reconciledAt" IS NULL OR ("hunterId" IS NOT NULL AND ("approachId" IS NOT NULL OR "externalSource" IS NOT NULL)));
-- Indicação/e-mail não tem abordagem e precisa de hunter.
ALTER TABLE "at" ADD CONSTRAINT at_external_source_complete
  CHECK ("externalSource" IS NULL OR ("approachId" IS NULL AND "hunterId" IS NOT NULL));
