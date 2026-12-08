-- Raw Hunter field of the card, so the member can be resolved later (A4c)
ALTER TABLE "pd_deal" ADD COLUMN "hunterOptionId" INTEGER,
ADD COLUMN "hunterRaw" TEXT;
