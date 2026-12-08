-- CreateTable
CREATE TABLE "experiment_member" (
    "experimentId" UUID NOT NULL,
    "variantId" UUID NOT NULL,
    "memberId" UUID NOT NULL,

    CONSTRAINT "experiment_member_pkey" PRIMARY KEY ("experimentId","memberId")
);

-- CreateTable
CREATE TABLE "week_score" (
    "weekId" UUID NOT NULL,
    "config" JSONB NOT NULL,
    "pending" INTEGER NOT NULL DEFAULT 0,
    "closedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedById" UUID,

    CONSTRAINT "week_score_pkey" PRIMARY KEY ("weekId")
);

-- CreateTable
CREATE TABLE "week_score_row" (
    "weekId" UUID NOT NULL,
    "memberId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "m" INTEGER NOT NULL,
    "c" INTEGER NOT NULL,
    "r" INTEGER NOT NULL,
    "a" INTEGER NOT NULL,
    "p" INTEGER NOT NULL,
    "noShows" INTEGER NOT NULL,
    "points" DOUBLE PRECISION NOT NULL,
    "rawRate" DOUBLE PRECISION,
    "smoothedRate" DOUBLE PRECISION NOT NULL,
    "f" DOUBLE PRECISION NOT NULL,
    "nota" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "week_score_row_pkey" PRIMARY KEY ("weekId","memberId")
);

-- CreateIndex
CREATE INDEX "experiment_member_memberId_idx" ON "experiment_member"("memberId");

-- CreateIndex
CREATE INDEX "experiment_member_variantId_idx" ON "experiment_member"("variantId");

-- AddForeignKey
ALTER TABLE "experiment_member" ADD CONSTRAINT "experiment_member_experimentId_fkey" FOREIGN KEY ("experimentId") REFERENCES "experiment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "experiment_member" ADD CONSTRAINT "experiment_member_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "experiment_variant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "experiment_member" ADD CONSTRAINT "experiment_member_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "week_score" ADD CONSTRAINT "week_score_weekId_fkey" FOREIGN KEY ("weekId") REFERENCES "week"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "week_score" ADD CONSTRAINT "week_score_closedById_fkey" FOREIGN KEY ("closedById") REFERENCES "member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "week_score_row" ADD CONSTRAINT "week_score_row_weekId_fkey" FOREIGN KEY ("weekId") REFERENCES "week_score"("weekId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "week_score_row" ADD CONSTRAINT "week_score_row_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Integrity: a member's variant belongs to the same experiment (composite FK).
CREATE UNIQUE INDEX "experiment_variant_id_experimentId_key" ON "experiment_variant"("id", "experimentId");
ALTER TABLE "experiment_member" ADD CONSTRAINT "experiment_member_variant_same_experiment_fkey"
  FOREIGN KEY ("variantId", "experimentId") REFERENCES "experiment_variant"("id", "experimentId") ON DELETE CASCADE ON UPDATE CASCADE;

-- Data: tests created before this migration kept their hunters on the allocations (A5d).
INSERT INTO "experiment_member" ("experimentId", "variantId", "memberId")
SELECT DISTINCT ON (v."experimentId", a."memberId") v."experimentId", v."id", a."memberId"
FROM "allocation" a JOIN "experiment_variant" v ON v."id" = a."experimentVariantId"
ORDER BY v."experimentId", a."memberId", v."sort"
ON CONFLICT DO NOTHING;
