/* Readable views of Turco's versioned GenerativeFormSpec records. */

export function getSpecLines(spec) {
  let number = 0;
  return (spec?.stanzas || []).flatMap((stanza, stanzaIndex) =>
    (stanza.lines || []).map((line, lineIndex) => ({
      ...line,
      number: ++number,
      stanza: stanzaIndex + 1,
      lineInStanza: lineIndex + 1,
    }))
  );
}

export function getSyllableSummary(spec) {
  const values = getSpecLines(spec)
    .map((line) => line.syllables)
    .filter((value) => Number.isFinite(value));
  if (!values.length) return "Syllables unspecified";
  const min = Math.min(...values);
  const max = Math.max(...values);
  return min === max ? `${min} syllables / line` : `${min}–${max} syllables / line`;
}

export function getFormTitle(candidate, index = 0) {
  const rank = candidate?.selected_rank || index + 1;
  return `Proposed form ${String(rank).padStart(2, "0")}`;
}

export function getRhymeSummary(spec) {
  return (spec?.stanzas || [])
    .map((stanza) => (stanza.lines || [])
      .map((line) => line.rhyme ? String(line.rhyme).toUpperCase() : "—")
      .join("")
    )
    .join(" / ");
}

export function formatMetric(value) {
  return Number.isFinite(value) ? value.toFixed(3) : "—";
}

export function formatPercent(value) {
  return Number.isFinite(value) ? `${Math.round(value * 100)}%` : "—";
}

export function humanize(value = "") {
  return String(value)
    .replace(/[._]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

/** Turn a specification into a writing worksheet, never a generated poem. */
export function formToDocument(candidate, index = 0, sourceTitles = []) {
  const spec = candidate?.spec || {};
  const lines = getSpecLines(spec);
  const stanzas = spec.stanzas || [];
  const title = getFormTitle(candidate, index);
  const repeats = lines.filter((line) => Number.isInteger(line.repeat_of)).length;
  const detectability = candidate?.score_components?.["objective.detectability"];

  const output = [
    title.toUpperCase(),
    candidate?.spec?.name || "Untitled structural specification",
    "",
    `${lines.length} lines · ${stanzas.length} ${stanzas.length === 1 ? "stanza" : "stanzas"} · ${getSyllableSummary(spec)}`,
    sourceTitles.length ? `Proposed from: ${sourceTitles.join(", ")}` : null,
    "",
    "WRITING BRIEF",
    "Write a new text to the structural specification below. Repeated lines should reproduce the referenced line exactly. Rhyme letters identify lines belonging to the same rhyme group; a dash leaves the line ungrouped. Stress is marked with − for unstressed and + for stressed positions.",
    "",
  ].filter((line) => line !== null);

  stanzas.forEach((stanza, stanzaIndex) => {
    output.push(`STANZA ${stanzaIndex + 1}`);
    lines.filter((line) => line.stanza === stanzaIndex + 1).forEach((line) => {
      const rules = [
        `${line.syllables ?? "?"} syllables`,
        `stress ${line.stress || "open"}`,
        `rhyme ${line.rhyme ? String(line.rhyme).toUpperCase() : "—"}`,
        Number.isInteger(line.repeat_of) ? `repeat line ${line.repeat_of}` : null,
      ].filter(Boolean);
      output.push(`Line ${line.number}: ${rules.join(" · ")}`);
    });
    output.push("");
  });

  output.push(
    "STRUCTURAL EVIDENCE",
    `Feasibility: ${candidate?.feasibility?.feasible ? "all supplied symbolic checks passed" : "review the supplied checks"}`,
    `Novelty relative to parents: ${formatMetric(candidate?.novelty?.value)}`,
    `Diversity at selection: ${formatMetric(candidate?.selection?.diversity_at_selection)}`,
    Number.isFinite(detectability) ? `Model detectability: ${formatMetric(detectability)}` : null,
    `Whole-line repeats: ${repeats}`,
    `Candidate: ${candidate?.candidate_hash || "not supplied"}`,
    "",
    "These scores describe structure and detectability, not artistic quality. Symbolic feasibility does not prove that natural language can satisfy every rule.",
    "",
    "BEGIN WRITING",
    ""
  );

  return {
    title: `${title} · ${lines.length} lines`,
    content: output.filter((line) => line !== null).join("\n"),
  };
}
