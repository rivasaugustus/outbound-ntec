import { describe, it, expect } from "vitest";
import { newTemplateCode, originOf, resolveTemplate } from "@/lib/outbound/templates";

const T = (id: string, sectorId: string | null = null, personaId: string | null = null, experimentVariantId: string | null = null) =>
  ({ id, sectorId, personaId, experimentVariantId });
const contact = { sectorId: "saude", subsectorId: "hospitais", personaId: "owner_op", experimentVariantId: null as string | null };

const all = [
  T("default"),
  T("saude", "saude"),
  T("hospitais", "hospitais"),
  T("owner", null, "owner_op"),
  T("varB", null, null, "B"),
  T("varejo", "varejo"),
];

describe("resolveTemplate", () => {
  it("old app order: subsector › sector › persona › default", () => {
    expect(resolveTemplate(all, contact)?.id).toBe("hospitais");
    expect(resolveTemplate(all, { ...contact, subsectorId: null })?.id).toBe("saude");
    expect(resolveTemplate(all, { ...contact, sectorId: "industria", subsectorId: null })?.id).toBe("owner");
    expect(resolveTemplate(all, { sectorId: "industria", subsectorId: null, personaId: null, experimentVariantId: null })?.id).toBe("default");
  });

  it("sector+persona beats the sector alone; subsector beats sector+persona", () => {
    const withCombo = [...all, T("saude+owner", "saude", "owner_op")];
    expect(resolveTemplate(withCombo, { ...contact, subsectorId: null })?.id).toBe("saude+owner");
    expect(resolveTemplate(withCombo, contact)?.id).toBe("hospitais");
    expect(resolveTemplate([...withCombo, T("hosp+owner", "hospitais", "owner_op")], contact)?.id).toBe("hosp+owner");
  });

  it("the A/B variant beats everything, only for hunters in that variant", () => {
    expect(resolveTemplate(all, { ...contact, experimentVariantId: "B" })?.id).toBe("varB");
    expect(resolveTemplate(all, { ...contact, experimentVariantId: "A" })?.id).toBe("hospitais");
  });

  it("never picks another sector's text; null when nothing applies", () => {
    expect(resolveTemplate([T("varejo", "varejo")], contact)).toBeNull();
  });

  it("originOf names the most specific key", () => {
    expect(originOf(T("x", "hospitais"), contact)).toBe("subsector");
    expect(originOf(T("x", "saude"), contact)).toBe("sector");
    expect(originOf(T("x", "saude", "owner_op"), contact)).toBe("sector");
    expect(originOf(T("x", null, "owner_op"), contact)).toBe("persona");
    expect(originOf(T("x"), contact)).toBe("default");
  });
});

describe("newTemplateCode", () => {
  it("channel prefix + two-digit step + suffix", () => {
    expect(newTemplateCode("LINKEDIN", 1, "ab12")).toBe("IN01-ab12");
    expect(newTemplateCode("WHATSAPP", 4, "cd34")).toBe("WT04-cd34");
  });
});
