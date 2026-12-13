-- Data (user decision 2026-12-13): the "Ligação C1" step of the NTec cadence doc, on Thursday morning
-- before WhatsApp 2. Steps can't be reordered in the app (touches store the step number), so this
-- renumbers WhatsApp 2 → 5 and LinkedIn 3 → 6 and puts the call at 4:
--   1 LinkedIn 1 (+0) · 2 WhatsApp 1 (+1) · 3 LinkedIn 2 (+1) · 4 Ligação 1 (+1) · 5 WhatsApp 2 (+0) · 6 LinkedIn 3 (+1)
-- Same dates as before for everyone on time (W2 still 2 business days after W1, L3 the day after the call).
-- Only runs on the 5-step NTec cadence with no call step yet; elsewhere (an empty DB, a fork) it does nothing.
-- Rounds already past the call's day get a skipped call touch (recorded on that day), so nobody gets a
-- pile of late calls and LinkedIn 3 keeps its date. Contacts without a phone skip the call by rule (B11b).
DO $$
DECLARE tz text := coalesce((SELECT "timezone" FROM "org_config" WHERE "id" = 1), 'America/Sao_Paulo');
DECLARE today date := (now() AT TIME ZONE coalesce((SELECT "timezone" FROM "org_config" WHERE "id" = 1), 'America/Sao_Paulo'))::date;
BEGIN
  IF NOT (EXISTS (SELECT 1 FROM "cadence_step" WHERE "step" = 4 AND "channel" = 'WHATSAPP')
          AND EXISTS (SELECT 1 FROM "cadence_step" WHERE "step" = 5 AND "channel" = 'LINKEDIN')
          AND NOT EXISTS (SELECT 1 FROM "cadence_step" WHERE "step" >= 6 OR "channel" = 'CALL')) THEN
    RAISE NOTICE 'cadence_call_step: cadence is not the 5-step NTec one, nothing to do';
    RETURN;
  END IF;

  -- 5 → 6 (LinkedIn 3)
  INSERT INTO "cadence_step" ("step", "label", "channel", "offsetBusinessDays", "active", "updatedAt")
    SELECT 6, "label", "channel", 1, "active", now() FROM "cadence_step" WHERE "step" = 5;
  UPDATE "message_template" SET "step" = 6 WHERE "step" = 5;
  UPDATE "touch" SET "step" = 6 WHERE "step" = 5;
  UPDATE "contact_response" SET "originStep" = 6 WHERE "originStep" = 5;

  -- 4 → 5 (WhatsApp 2, same day as the call)
  UPDATE "cadence_step" t SET "label" = s."label", "channel" = s."channel", "offsetBusinessDays" = 0, "active" = s."active", "updatedAt" = now()
    FROM "cadence_step" s WHERE t."step" = 5 AND s."step" = 4;
  UPDATE "message_template" SET "step" = 5 WHERE "step" = 4;
  UPDATE "touch" SET "step" = 5 WHERE "step" = 4;
  UPDATE "contact_response" SET "originStep" = 5 WHERE "originStep" = 4;

  -- 4 = Ligação 1, the business day after LinkedIn 2
  UPDATE "cadence_step" SET "label" = 'Ligação 1', "channel" = 'CALL', "offsetBusinessDays" = 1, "active" = true, "updatedAt" = now() WHERE "step" = 4;
  INSERT INTO "message_template" ("id", "code", "version", "step", "body", "active")
    SELECT gen_random_uuid(), 'CL01', coalesce(max("version"), 0) + 1, 4,
      E'Ligar pela manhã, antes da W2. Se a pessoa não atender, ou atender e pedir para receber por escrito, enviar a W2.', true
    FROM "message_template" WHERE "code" = 'CL01';

  -- skipped call for rounds already past it: LinkedIn 2 done and (round over, LinkedIn 3 done, or the call's day gone)
  WITH l2 AS (
    SELECT t."approachId", t."round", a."status", a."currentRound",
           coalesce(t."sentOn", (t."createdAt" AT TIME ZONE tz)::date) AS l2_day
    FROM "touch" t JOIN "approach" a ON a."id" = t."approachId"
    WHERE t."step" = 3
  ), planned AS (
    SELECT l2.*, (SELECT min(d)::date FROM generate_series(l2.l2_day + 1, l2.l2_day + 30, interval '1 day') d
                  WHERE extract(isodow FROM d) < 6 AND d::date NOT IN (SELECT "date" FROM "holiday")) AS call_day
    FROM l2
  )
  INSERT INTO "touch" ("id", "approachId", "round", "step", "channel", "plannedOn", "isLate", "skipped", "createdAt")
  SELECT gen_random_uuid(), p."approachId", p."round", 4, 'CALL', p."call_day", false, true,
         (p."call_day" + time '12:00') AT TIME ZONE tz
  FROM planned p
  WHERE (p."status" <> 'IN_CADENCE' OR p."round" < p."currentRound" OR p."call_day" < today
         OR EXISTS (SELECT 1 FROM "touch" x WHERE x."approachId" = p."approachId" AND x."round" = p."round" AND x."step" = 6))
    AND NOT EXISTS (SELECT 1 FROM "touch" x WHERE x."approachId" = p."approachId" AND x."round" = p."round" AND x."step" = 4);
END $$;
