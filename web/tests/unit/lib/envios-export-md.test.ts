import { describe, it, expect } from "vitest";
import { exportFilename, linkedinSearch, queueMarkdown } from "@/frontend/(user-protected)/envios/_utils/export-md";
import type { QueueItem } from "@/frontend/(user-protected)/envios/actions/envios";

const item = (id: string, channel: "LINKEDIN" | "WHATSAPP", o: Partial<QueueItem> = {}, c: Partial<QueueItem["contact"]> = {}): QueueItem => ({
  approachId: id, round: 1, step: channel === "LINKEDIN" ? 3 : 2, label: channel === "LINKEDIN" ? "LinkedIn 2" : "WhatsApp 1", channel, plannedOn: "2026-12-11", late: false, track: [],
  contact: { id: `c-${id}`, name: `Pessoa ${id}`, jobTitle: "Gerente", headline: "", phone: "11987651020", linkedinUrl: null, noWhatsapp: false, company: { id: "h", name: "Hospital X", sector: "Saúde", subsector: null }, persona: null, personaConfirmed: false, ...c },
  message: { templateId: "t", code: "X", version: 1, body: "Oi [FIRST NAME]!\n\nPodemos falar [DIA_SUGERIDO]?", values: { "[FIRST NAME]": id }, manual: ["[DIA_SUGERIDO]"], missing: [] },
  ...o,
});
const dia = { "[DIA_SUGERIDO]": "terça (15/12) às 14h ou quarta (16/12) às 15h" };

describe("queueMarkdown", () => {
  const md = queueMarkdown({
    date: "2026-12-11", hunter: "Ana",
    items: [item("li", "LINKEDIN", { late: true }, { linkedinUrl: "https://linkedin.com/in/li" }), item("wa", "WHATSAPP"), item("both", "LINKEDIN"), item("both", "WHATSAPP")],
    manual: { li: dia, wa: dia, both: dia },
  });
  it("frontmatter, header and WhatsApp before LinkedIn (queue order inside)", () => {
    expect(md.startsWith("---\ntipo: envios\ndata: 2026-12-11\nhunter: Ana\n")).toBe(true);
    expect(md).toContain("# Envios de Sexta-feira, 11 de dezembro");
    expect(md).toContain("4 envios para 3 contatos (1 atrasados)");
    const order = ["## WhatsApp (2)", "### Pessoa wa", "### Pessoa both", "## LinkedIn (2)", "### Pessoa li", "LinkedIn 2 · atrasado"].map((s) => md.indexOf(s));
    expect(order.every((n, i) => n >= 0 && (i === 0 || n > order[i - 1]))).toBe(true);
  });
  it("ready message in a text block with the suggested day; wa.me link; profile + search link", () => {
    expect(md).toContain("```text\nOi wa!\n\nPodemos falar terça (15/12) às 14h ou quarta (16/12) às 15h?\n```");
    expect(md).toContain("11987651020 · [abrir no WhatsApp](https://wa.me/5511987651020?text=");
    expect(md).toContain("[perfil](https://linkedin.com/in/li) · [buscar no LinkedIn](");
    expect(md).not.toContain("Falta");
  });
  it("missing data, no suggested day, no template, no phone", () => {
    const out = queueMarkdown({
      date: "2026-12-11", hunter: "Ana", manual: {},
      items: [
        item("a", "WHATSAPP", {}, { phone: null }),
        item("b", "LINKEDIN", { message: { ...item("x", "LINKEDIN").message!, missing: ["[EMPRESA]"] } }),
        item("c", "LINKEDIN", { message: null }),
      ],
    });
    expect(out).toContain("Sem telefone válido.");
    expect(out).toContain("> ⚠ Falta o dia sugerido ([DIA_SUGERIDO]).");
    expect(out).toContain("> ⚠ Falta a empresa e o dia sugerido ([EMPRESA], [DIA_SUGERIDO]).");
    expect(out).toContain("> Sem modelo de mensagem para este passo.");
  });
  it("parentheses in links are encoded (a ':)' in the text doesn't cut the link)", () => {
    const smile = item("s", "WHATSAPP", { message: { ...item("x", "WHATSAPP").message!, body: "Oi [FIRST NAME] :) Podemos falar [DIA_SUGERIDO]?" } });
    const out = queueMarkdown({ date: "2026-12-11", hunter: "Ana", items: [smile], manual: { s: dia } });
    const link = out.match(/\[abrir no WhatsApp\]\(([^)]*)\)/)![1];
    expect(link).toContain("%3A%29");
    expect(decodeURIComponent(link.split("?text=")[1])).toBe("Oi x :) Podemos falar terça (15/12) às 14h ou quarta (16/12) às 15h?");
  });
  it("file name and LinkedIn search", () => {
    expect(exportFilename("2026-12-11")).toBe("envios-2026-12-11.md");
    expect(linkedinSearch("Ana Lima", "Hospital X")).toBe("https://www.linkedin.com/search/results/people/?keywords=Ana%20Lima%20Hospital%20X");
    expect(linkedinSearch("Ana", null)).toBe("https://www.linkedin.com/search/results/people/?keywords=Ana");
  });
});
