import useSWR from "swr";
import { api, fetcher } from "@/lib/api-client";

// Calendário (B7) on A6: GET /api/calendar/availability. Each call reads Google free/busy for the
// hunter and every CN of the active cycle, so it is not revalidated on focus.

export type Slot = { start: string; hour: number; cns: string[] };
export type SlotDay = { ymd: string; slots: Slot[] };
export type CalendarPerson = { memberId: string; name: string; calendar: boolean };
export type Availability = {
  today: string; timezone: string; from: string; to: string;
  hunter: CalendarPerson; cns: CalendarPerson[]; days: SlotDay[]; text: string;
};

const url = (memberId?: string | null) => `/api/calendar/availability${memberId ? `?memberId=${memberId}` : ""}`;

/** `memberId` undefined = your own; null = wait (leadership still choosing a hunter). */
export const useAvailability = (memberId?: string | null) =>
  useSWR<Availability>(memberId === null ? null : url(memberId), fetcher, { revalidateOnFocus: false });

/** One-off read for Envios ("Sugerir da agenda"). */
export const fetchAvailability = () => api.get<Availability>(url());

export { useCyclePeople } from "../../ciclos/actions/cycles";
