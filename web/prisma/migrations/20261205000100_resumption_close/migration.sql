-- A3c (decision 2026-12-05): "Encerrar" in Retomadas closes a contact mid-cadence with its own reason,
-- so metrics don't count it as "cadence finished with no reply" and the engine never reopens it.
ALTER TYPE "CloseReason" ADD VALUE 'CLOSED_BY_HUNTER';

-- One pending retomada per approach (B13); the service maps a violation to 409.
CREATE UNIQUE INDEX resumption_one_pending ON "resumption" ("approachId") WHERE "resumedAt" IS NULL;
