-- A4b (data): option ids of the Pipedrive activities' "Resultado" field (NTec account), so the AT
-- status sync doesn't hardcode them. Only adds the key when missing; a fork edits org_config.
UPDATE "org_config"
SET "pipedriveFieldKeys" = "pipedriveFieldKeys" || '{"activityOutcomes": {"done": 663, "rescheduled": 664, "noShow": 665, "canceled": 666}}'::jsonb
WHERE "id" = 1 AND NOT ("pipedriveFieldKeys" ? 'activityOutcomes');
