'use client';

import useSWR from "swr";
import { fetcher } from "@/lib/api-client";
import type { NavCount, NavSection } from "@/lib/nav";

export const RECONCILIATION_COUNT_KEY = "/api/ats/reconciliation/count";

/**
 * Numbers next to sidebar routes. Fetched only when the person's nav has such a route (the nav is
 * already filtered by role, so hunters never call the leadership endpoint). Refreshed every minute.
 */
export function useNavCounts(nav: NavSection[]): Partial<Record<NavCount, number>> {
  const wants = nav.some((s) => s.routes.some((r) => r.count === "reconciliation"));
  const { data } = useSWR<{ total: number }>(wants ? RECONCILIATION_COUNT_KEY : null, fetcher, { refreshInterval: 60_000 });
  return data ? { reconciliation: data.total } : {};
}

/** Sum of a section's route counts (the rail shows it on the section's icon). */
export const sectionCount = (s: NavSection, counts: Partial<Record<NavCount, number>>) =>
  s.routes.reduce((n, r) => n + (r.count ? counts[r.count] ?? 0 : 0), 0);
