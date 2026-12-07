'use client';

import { useState } from "react";
import toast from "react-hot-toast";
import { fetchAvailability } from "../../calendario/actions/calendario";
import { calendarIssue, suggestText } from "../../calendario/_utils/calendario";

import { CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";

/** B7: fills [DIA_SUGERIDO] with the next free slots (you + at least 1 CN); the hunter can still edit it. */
export function SuggestFromCalendar({ onText }: { onText: (text: string) => void }) {
  const [busy, setBusy] = useState(false);
  const suggest = async () => {
    setBusy(true);
    try {
      const a = await fetchAvailability();
      const issue = calendarIssue(a, true);
      const text = issue ? "" : suggestText(a.days);
      if (issue) toast.error(issue);
      else if (!text) toast.error("Nenhum horário livre com CN nos próximos 10 dias úteis.");
      else onText(text);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não deu para ler a agenda.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button type="button" variant="link" size="sm" onClick={suggest} disabled={busy} className="self-start text-[12.5px]">
      <CalendarClock />{busy ? "Lendo as agendas…" : "Sugerir da agenda"}
    </Button>
  );
}
