import { whatsappLink, type Values } from "@/lib/outbound/message";
import type { QueueItem } from "../actions/envios";
import { compose, longDay, missingLabel } from "./envios";

// "Exportar .md" (user decisions 2026-12-11): today's queue with the ready messages, one section per
// channel, WhatsApp first and then LinkedIn (other channels last); inside each, the queue's order
// (late first). Retomadas are not in the queue, so they stay out.

const CHANNELS: { channel: string; title: string }[] = [
  { channel: "WHATSAPP", title: "WhatsApp" },
  { channel: "LINKEDIN", title: "LinkedIn" },
];

/** Link destination safe in markdown: an unbalanced ")" in the text (e.g. ":)") would end the link early. */
const mdUrl = (url: string) => url.replace(/\(/g, "%28").replace(/\)/g, "%29");

export const exportFilename = (date: string) => `envios-${date}.md`;

/** LinkedIn people search by name + company (the import doesn't bring the profile URL yet). */
export const linkedinSearch = (name: string, company: string | null) =>
  `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent([name, company].filter(Boolean).join(" "))}`;

function itemBlock(i: QueueItem, manual: Values | undefined): string {
  const c = i.contact;
  const role = c.jobTitle.trim() || c.headline.trim();
  const head = [i.label, i.late ? "atrasado" : null, i.round > 1 ? `rodada ${i.round}` : null].filter(Boolean).join(" · ");
  const out = [`### ${c.name}${c.company ? ` — ${c.company.name}` : ""}`, "", `${head}${role ? ` · ${role}` : ""}`, ""];
  const composed = compose(i, manual);
  if (i.channel === "WHATSAPP") {
    const link = whatsappLink(c.phone, composed?.text ?? "");
    out.push(link ? `${c.phone} · [abrir no WhatsApp](${mdUrl(link)})` : "Sem telefone válido.", "");
  } else if (i.channel === "LINKEDIN") {
    out.push(`${c.linkedinUrl ? `[perfil](${mdUrl(c.linkedinUrl)}) · ` : ""}[buscar no LinkedIn](${mdUrl(linkedinSearch(c.name, c.company?.name ?? null))})`, "");
  }
  if (!composed) out.push("> Sem modelo de mensagem para este passo.", "");
  else {
    out.push("```text", composed.text, "```", "");
    const missing = [...composed.data, ...composed.manualMissing];
    if (missing.length) out.push(`> ⚠ Falta ${missingLabel(missing)} (${missing.join(", ")}).`, "");
  }
  return out.join("\n");
}

/** The .md of the day: frontmatter, a header with the counts, then the channel sections. */
export function queueMarkdown({ date, hunter, items, manual }: { date: string; hunter: string; items: QueueItem[]; manual: Record<string, Values> }): string {
  const known = new Set(CHANNELS.map((c) => c.channel));
  const sections = [
    ...CHANNELS.map((c) => ({ title: c.title, items: items.filter((i) => i.channel === c.channel) })),
    { title: "Outros canais", items: items.filter((i) => !known.has(i.channel)) },
  ].filter((s) => s.items.length);
  const contacts = new Set(items.map((i) => i.approachId)).size;
  const late = items.filter((i) => i.late).length;
  return [
    "---", "tipo: envios", `data: ${date}`, `hunter: ${hunter}`, "tags: [outbound, envios]", "---", "",
    `# Envios de ${longDay(date)}`, "",
    `${items.length} envios para ${contacts} contatos${late ? ` (${late} atrasados)` : ""}. WhatsApp primeiro, depois LinkedIn.`, "",
    ...sections.flatMap((s) => [`## ${s.title} (${s.items.length})`, "", ...s.items.map((i) => itemBlock(i, manual[i.approachId]))]),
  ].join("\n").trimEnd() + "\n";
}
