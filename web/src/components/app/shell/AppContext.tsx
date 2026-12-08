'use client';

import { createContext, useContext, type ReactNode } from "react";
import { SWRConfig } from "swr";
import type { GrammaticalGender, Role } from "@/generated/prisma/enums";
import type { NavSection } from "@/lib/nav";
import type { PeriodView } from "@/lib/period-label";

export type AppContextValue = {
  me: { name: string; email: string; image: string | null; roles: Role[]; isAdmin: boolean; gender: GrammaticalGender | null };
  nav: NavSection[];
  period: PeriodView;
};

const Ctx = createContext<AppContextValue | null>(null);

// Hunters switch to WhatsApp/LinkedIn and back all day: refetching every key on each return to the
// tab made the app feel stuck. Screens still refetch after their own actions (mutate).
const SWR_DEFAULTS = { revalidateOnFocus: false, dedupingInterval: 10_000 } as const;

export function AppProvider({ value, children }: { value: AppContextValue; children: ReactNode }) {
  return (
    <Ctx.Provider value={value}>
      <SWRConfig value={SWR_DEFAULTS}>{children}</SWRConfig>
    </Ctx.Provider>
  );
}

/** Logged-in person, their sidebar and the current period (loaded once by the app layout). */
export function useApp(): AppContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp must be used inside the app layout");
  return v;
}
