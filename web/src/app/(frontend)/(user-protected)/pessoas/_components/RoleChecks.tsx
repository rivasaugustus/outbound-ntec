'use client';

import type { Role } from "@/generated/prisma/enums";
import { Checkbox } from "@/components/app/ui";
import { ROLE_LABELS } from "@/lib/role-labels";
import { ROLE_ORDER, toggleRole } from "../_utils/people";

export function RoleChecks({ value, onChange, inline }: { value: Role[]; onChange: (r: Role[]) => void; inline?: boolean }) {
  return (
    <div className={inline ? "flex flex-wrap gap-3" : "flex flex-col gap-2"}>
      {ROLE_ORDER.map((r) => (
        <Checkbox key={r} label={ROLE_LABELS[r]} checked={value.includes(r)} onChange={() => onChange(toggleRole(value, r))} />
      ))}
    </div>
  );
}
