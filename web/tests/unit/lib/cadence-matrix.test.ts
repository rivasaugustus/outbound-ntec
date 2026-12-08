import { describe, it, expect } from "vitest";
import { cellState, matrixColumns } from "@/frontend/(user-protected)/cadencia/_utils/matrix";

const saude = { id: "saude", name: "Saúde" }, hosp = { id: "hosp", name: "Hospitais" }, owner = { id: "own", label: "Owner da Operação" };
const t = (id: string, step: number, sectorId: string | null, personaId: string | null = null) => ({ id, step, sectorId, personaId, experimentVariantId: null });

describe("cadence matrix", () => {
  it("columns follow the pickers", () => {
    expect(matrixColumns(null, null, null).map((c) => c.key)).toEqual(["default"]);
    expect(matrixColumns(saude, hosp, owner).map((c) => c.label)).toEqual([
      "Padrão", "Owner da Operação", "Saúde", "Saúde + Owner da Operação", "Saúde › Hospitais", "Hospitais + Owner da Operação",
    ]);
  });

  it("own / inherited / empty", () => {
    const cols = matrixColumns(saude, hosp, owner);
    const templates = [t("d1", 1, null), t("s1", 1, "saude"), t("h2", 2, "hosp")];
    const states = (step: number) => cols.map((c) => cellState(templates, step, c));
    expect(states(1)).toEqual(["own", "inherited", "own", "inherited", "inherited", "inherited"]);
    expect(states(2)).toEqual(["empty", "empty", "empty", "empty", "own", "inherited"]);
  });
});
