import { describe, expect, it } from "vitest";
import { formToDocument, getRhymeSummary, getSpecLines, getSyllableSummary } from "../turcoForms.js";

const candidate = {
  candidate_hash: "abc123",
  selected_rank: 2,
  spec: {
    name: "rhymed_quatrain~repeat_add",
    stanzas: [
      { lines: [
        { syllables: 10, stress: "-+-+-+-+-+", rhyme: "a" },
        { syllables: 11, rhyme: "b" },
      ] },
      { lines: [
        { syllables: 10, stress: "-+-+-+-+-+", rhyme: "a", repeat_of: 1 },
        { syllables: 11, rhyme: "b" },
      ] },
    ],
  },
  feasibility: { feasible: true },
  novelty: { value: 0.42 },
  selection: { diversity_at_selection: 0.31 },
  score_components: { "objective.detectability": 0.76 },
};

describe("turcoForms", () => {
  it("numbers lines across stanza boundaries and summarizes their rules", () => {
    const lines = getSpecLines(candidate.spec);
    expect(lines.map((line) => line.number)).toEqual([1, 2, 3, 4]);
    expect(lines[2]).toMatchObject({ stanza: 2, lineInStanza: 1, repeat_of: 1 });
    expect(getSyllableSummary(candidate.spec)).toBe("10–11 syllables / line");
    expect(getRhymeSummary(candidate.spec)).toBe("AB / AB");
  });

  it("creates a complete writing worksheet rather than generated poem text", () => {
    const worksheet = formToDocument(candidate, 0, ["Source poem"]);
    expect(worksheet.title).toBe("Proposed form 02 · 4 lines");
    expect(worksheet.content).toContain("STANZA 2");
    expect(worksheet.content).toContain("Line 3: 10 syllables · stress -+-+-+-+-+ · rhyme A · repeat line 1");
    expect(worksheet.content).toContain("Proposed from: Source poem");
    expect(worksheet.content).toContain("Model detectability: 0.760");
    expect(worksheet.content).toContain("BEGIN WRITING");
    expect(worksheet.content).toContain("not artistic quality");
  });
});
