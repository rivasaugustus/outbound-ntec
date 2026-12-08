import { ddmm } from "@/lib/date-only";
import { hoursText, slotsText, SLOT_HOURS, weekdayOf } from "@/lib/outbound/slots";
import type { Availability, CalendarPerson, Slot, SlotDay } from "../actions/calendario";

// Calendário (B7): pure helpers (unit-tested).

export { SLOT_HOURS };
export const slotKey = (ymd: string, hour: number) => `${ymd}@${hour}`;
export const dayLabel = (ymd: string) => `${weekdayOf(ymd)} ${ddmm(ymd)}`;

/** Free slots in total. */
export const slotCount = (days: SlotDay[]) => days.reduce((n, d) => n + d.slots.length, 0);

/** Slot of a day at an hour, if free. */
export const slotAt = (day: SlotDay, hour: number): Slot | undefined => day.slots.find((s) => s.hour === hour);

/** "Ana e Bia", "Ana, Bia e Caio". */
export function namesText(names: string[]): string {
  return names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} e ${names.at(-1)}`;
}

/** Names of the CNs free in a slot. */
export const freeCns = (slot: Slot, cns: CalendarPerson[]) => cns.filter((c) => slot.cns.includes(c.memberId)).map((c) => c.name.split(" ")[0]);

/** Accessible label of a cell: "terça 15/12 às 10h: livre com Ana e Bia" / "…: ocupado". */
export function cellLabel(ymd: string, hour: number, slot: Slot | undefined, cns: CalendarPerson[]): string {
  return `${dayLabel(ymd)} às ${hour}h: ${slot ? `livre com ${namesText(freeCns(slot, cns))}` : "indisponível"}`;
}

/** Text of the chosen slots (in day and hour order), in the [DIA_SUGERIDO] format. */
export function pickedText(days: SlotDay[], picked: ReadonlySet<string>): string {
  return slotsText(days.map((d) => ({ ymd: d.ymd, hours: d.slots.filter((s) => picked.has(slotKey(d.ymd, s.hour))).map((s) => s.hour) })));
}

/** Short suggestion for Envios: the first `maxDays` days with a free slot, up to `maxHours` hours each. */
export function suggestText(days: SlotDay[], maxDays = 2, maxHours = 3): string {
  return slotsText(days.filter((d) => d.slots.length).slice(0, maxDays).map((d) => ({ ymd: d.ymd, hours: d.slots.slice(0, maxHours).map((s) => s.hour) })));
}

/** Why there are no slots, for the banner; null when the calendars could be crossed. */
export function calendarIssue(a: Availability, own: boolean): string | null {
  if (!a.hunter.calendar) {
    return own
      ? "Sua agenda do Google ainda não está liberada. Saia e entre de novo para autorizar a leitura dos horários livres."
      : `A agenda de ${a.hunter.name} ainda não está liberada: ${a.hunter.name.split(" ")[0]} precisa sair e entrar de novo.`;
  }
  if (!a.cns.length) return "Nenhum CN no ciclo ativo: cadastre os CNs em Pessoas e papéis.";
  if (!a.cns.some((c) => c.calendar)) return "Nenhum CN liberou a agenda ainda, então não há horário com CN livre.";
  return null;
}

/** CNs without a readable calendar (they count as busy). */
export const cnsWithoutCalendar = (a: Availability) => a.cns.filter((c) => !c.calendar).map((c) => c.name.split(" ")[0]);

/** Hunters to pick from (leadership): prospectors of the cycle, by name. */
export const hunterOptions = <P extends { id: string; displayName: string; roles: string[] }>(people: P[]) =>
  people.filter((p) => p.roles.includes("HUNTER") || p.roles.includes("INGRESSANTE")).sort((a, b) => a.displayName.localeCompare(b.displayName));

export { hoursText };
