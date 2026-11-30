-- Plan 002 A2b: a contact can be imported without a company ("sem empresa") and completed later,
-- as in the old app and the approved prototype (user decision 2026-11-30).
ALTER TABLE "contact" ALTER COLUMN "companyId" DROP NOT NULL;
