'use client';

import { createContext, useContext, type ReactNode } from "react";
import type { Role } from "@/generated/prisma/enums";
import type { NavSection } from "@/lib/nav";
import type { PeriodView } from "@/lib/period-label";

export type AppContextValue = {
  me: { name: string; email: string; image: string | null; roles: Role[]; isAdmin: boolean };
  nav: NavSection[];
  period: PeriodView;
};

const Ctx = createContext<AppContextValue | null>(null);

export function AppProvider({ value, children }: { value: AppContextValue; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Logged-in person, their sidebar and the current period (loaded once by the app layout). */
export function useApp(): AppContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp must be used inside the app layout");
  return v;
}
