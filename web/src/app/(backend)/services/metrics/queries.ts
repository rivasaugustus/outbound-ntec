import prisma from "@/backend/services/db";
import type { Ymd } from "@/lib/outbound/cadence";

// Cross-table counts of the weekly panel (A5a), aggregated in Postgres. Columns are camelCase
// (no @map on fields). Every query was checked read-only against the live DB.

export type TouchCount = { step: number; channel: string; templateId: string | null; sent: number };
export type ReplyCountRow = { step: number | null; channel: string | null; templateId: string | null; replies: number; positive: number };
export type ConversionCount = { sectorId: string | null; personaId: string | null; prospects: number; positive: number; ats: number; atsFromPositive: number };
export type MemberTouches = { memberId: string; sent: number; late: number };

/** Q8: touches sent in the cycle (skipped ones aren't touches) per step, channel and template. */
export const touchCounts = (cycleId: string) => prisma.$queryRaw<TouchCount[]>`
  SELECT t."step", t."channel"::text AS "channel", t."templateId"::text AS "templateId", count(*)::int AS "sent"
  FROM "touch" t JOIN "approach" a ON a."id" = t."approachId"
  WHERE a."cycleId" = ${cycleId}::uuid AND NOT t."skipped" AND t."sentOn" IS NOT NULL
  GROUP BY 1, 2, 3`;

/**
 * Q8: replies in the cycle by the touch that got them (`originStep`; 0 = before the first touch,
 * null = unknown), with that touch's channel and template when it was sent.
 */
export const replyCounts = (cycleId: string) => prisma.$queryRaw<ReplyCountRow[]>`
  SELECT r."originStep" AS "step", t."channel"::text AS "channel", t."templateId"::text AS "templateId",
         count(*)::int AS "replies", count(*) FILTER (WHERE r."kind" = 'POSITIVE')::int AS "positive"
  FROM "contact_response" r
  JOIN "approach" a ON a."id" = r."approachId"
  LEFT JOIN "touch" t ON t."approachId" = r."approachId" AND t."round" = r."round" AND t."step" = r."originStep" AND NOT t."skipped"
  WHERE a."cycleId" = ${cycleId}::uuid
  GROUP BY 1, 2, 3`;

/**
 * Q4/Q9: the cycle's approaches (discarded ones aside) by company sector and confirmed persona:
 * how many, how many got a positive reply, how many have an AT and how many of those came from a
 * positive reply. Folded by sector and by persona in the service.
 */
export const conversionCounts = (cycleId: string) => prisma.$queryRaw<ConversionCount[]>`
  WITH x AS (
    SELECT co."sectorId"::text AS "sectorId", ct."personaId"::text AS "personaId",
           EXISTS (SELECT 1 FROM "contact_response" r WHERE r."approachId" = a."id" AND r."kind" = 'POSITIVE') AS pos,
           EXISTS (SELECT 1 FROM "at" WHERE "at"."approachId" = a."id") AS has_at
    FROM "approach" a
    JOIN "contact" ct ON ct."id" = a."contactId"
    LEFT JOIN "company" co ON co."id" = ct."companyId"
    WHERE a."cycleId" = ${cycleId}::uuid AND a."status" <> 'DISCARDED'
  )
  SELECT "sectorId", "personaId", count(*)::int AS "prospects", count(*) FILTER (WHERE pos)::int AS "positive",
         count(*) FILTER (WHERE has_at)::int AS "ats", count(*) FILTER (WHERE pos AND has_at)::int AS "atsFromPositive"
  FROM x GROUP BY 1, 2`;

/** Q5 (week): touches each hunter sent in the week and how many were late. */
export const weekTouchesByMember = (startsOn: Ymd, endsOn: Ymd) => prisma.$queryRaw<MemberTouches[]>`
  SELECT a."memberId"::text AS "memberId", count(*)::int AS "sent", count(*) FILTER (WHERE t."isLate")::int AS "late"
  FROM "touch" t JOIN "approach" a ON a."id" = t."approachId"
  WHERE t."sentOn" BETWEEN ${startsOn}::date AND ${endsOn}::date AND NOT t."skipped"
  GROUP BY 1`;
