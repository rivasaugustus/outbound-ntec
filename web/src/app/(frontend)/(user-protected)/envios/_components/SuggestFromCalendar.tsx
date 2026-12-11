'use client';

import toast from "react-hot-toast";

import { CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Another [DIA_SUGERIDO] from the calendars (next in the rotation); the hunter can still edit it. */
export function SuggestFromCalendar({ onSuggest, issue }: { onSuggest: () => string | null; issue: string | null }) {
  const suggest = () => { if (!onSuggest()) toast.error(issue ?? "Nenhum horário livre com CN nos próximos 10 dias úteis."); };
  return (
    <Button type="button" variant="link" size="sm" onClick={suggest} className="self-start text-[12.5px]">
      <CalendarClock />Sugerir outro horário
    </Button>
  );
}
