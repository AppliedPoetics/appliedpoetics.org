import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import TurcoPanel from "../TurcoPanel.jsx";
import { askAboutWriting, proposeForms } from "../../lib/turcoApi.js";

vi.mock("../../lib/turcoApi.js", () => ({
  askAboutWriting: vi.fn(),
  proposeForms: vi.fn(),
}));

const activeDoc = { id: "doc-1", title: "Wind study", content: "The wind moves through the trees" };
const otherDoc = { id: "doc-2", title: "Second poem", content: "same line\nsame line" };
const candidate = {
  candidate_hash: "candidate-hash-123",
  selected_rank: 1,
  spec: {
    name: "rhymed_quatrain~repeat_add",
    stanzas: [{ lines: [
      { syllables: 10, stress: "-+-+-+-+-+", rhyme: "a" },
      { syllables: 10, stress: "-+-+-+-+-+", rhyme: "b" },
      { syllables: 10, rhyme: "a", repeat_of: 1 },
      { syllables: 10, rhyme: "b" },
    ] }],
  },
  feasibility: {
    feasible: true,
    failed_checks: [],
    checks: [{ name: "schema_validity", passed: true, errors: [] }],
  },
  novelty: { value: 0.42 },
  selection: { diversity_at_selection: 0.31 },
  score_components: { "objective.detectability": 0.76 },
  lineage: { operator: "mutation:repeat_add", generation: 1, parent_names: ["rhymed_quatrain"] },
  parent_mix: { rhymed_quatrain: 0.8, other: 0.2 },
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("TurcoPanel", () => {
  it("asks a typed question about the active text and renders calibrated probabilities", async () => {
    askAboutWriting.mockResolvedValue({
      run_id: "run-123",
      predictions: [{ question_key: "q", question_type: "noul", predicted: "true", probabilities: { true: 0.83, false: 0.17 } }],
    });
    render(<TurcoPanel activeDoc={activeDoc} documents={[activeDoc]} onClose={vi.fn()} onUseForm={vi.fn()} />);

    fireEvent.change(screen.getByLabelText("Structural question"), { target: { value: "Does this line contain exactly 6 syllables?" } });
    fireEvent.click(screen.getByRole("button", { name: "Ask Turco" }));

    expect(await screen.findByTitle("run-123")).toBeInTheDocument();
    expect(askAboutWriting).toHaveBeenCalledWith(
      activeDoc.content,
      expect.objectContaining({ type: "noul", text: "Does this line contain exactly 6 syllables?" }),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(screen.getByText("True · 83%")).toBeInTheDocument();
    expect(screen.getByText(/Calibrated model reading/)).toBeInTheDocument();
    expect(screen.getByTitle("run-123")).toBeInTheDocument();
  });

  it("guides open comparisons interactively before sending choices", async () => {
    askAboutWriting.mockResolvedValue({
      run_id: "run-choice",
      predictions: [{ question_key: "q", question_type: "choice", predicted: "option_1", probabilities: { option_1: 0.71, option_2: 0.29 } }],
    });
    render(<TurcoPanel activeDoc={activeDoc} documents={[activeDoc]} onClose={vi.fn()} onUseForm={vi.fn()} />);

    fireEvent.change(screen.getByLabelText("Structural question"), { target: { value: "Which rhyme scheme fits stanza 1?" } });
    fireEvent.click(screen.getByRole("button", { name: "Ask Turco" }));
    expect(await screen.findByText(/What answers should I choose between/)).toBeInTheDocument();
    expect(askAboutWriting).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Add an answer choice"), { target: { value: "ABAB" } });
    fireEvent.click(screen.getByRole("button", { name: "Add", exact: true }));
    expect(screen.getByRole("button", { name: "Compare these answers" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Add an answer choice"), { target: { value: "AABB" } });
    fireEvent.click(screen.getByRole("button", { name: "Add", exact: true }));
    expect(screen.getByRole("button", { name: "Compare these answers" })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Compare these answers" }));
    expect(await screen.findByTitle("run-choice")).toBeInTheDocument();
    expect(askAboutWriting).toHaveBeenCalledTimes(1);
    const [, question] = askAboutWriting.mock.calls[0];
    expect(question.type).toBe("choice");
    expect(question.text).toBe("Which rhyme scheme fits stanza 1?");
    expect(question.options.map((option) => option.text)).toEqual(["ABAB", "AABB"]);
    expect(screen.getByText("ABAB · 71%")).toBeInTheDocument();
    expect(screen.getAllByText("Which rhyme scheme fits stanza 1?")).toHaveLength(1);
  });

  it("guides standard comparisons with built-in stress definitions", async () => {
    askAboutWriting.mockResolvedValue({
      run_id: "run-choice",
      predictions: [{ question_key: "q", question_type: "choice", predicted: "iambic", probabilities: { iambic: 0.62, trochaic: 0.38 } }],
    });
    render(<TurcoPanel activeDoc={activeDoc} documents={[activeDoc]} onClose={vi.fn()} onUseForm={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Compare answers" }));

    fireEvent.change(screen.getByLabelText("Comparison question"), { target: { value: "Which stress pattern best describes line 1?" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.change(screen.getByLabelText("Add an answer choice"), { target: { value: "Iambic" } });
    fireEvent.click(screen.getByRole("button", { name: "Add", exact: true }));
    fireEvent.change(screen.getByLabelText("Add an answer choice"), { target: { value: "Trochaic" } });
    fireEvent.click(screen.getByRole("button", { name: "Add", exact: true }));
    fireEvent.click(screen.getByRole("button", { name: "Compare these answers" }));

    expect(await screen.findByTitle("run-choice")).toBeInTheDocument();
    const [, question] = askAboutWriting.mock.calls[0];
    expect(question.type).toBe("choice");
    expect(question.options).toHaveLength(2);
    expect(question.options[0]).toMatchObject({ id: "iambic", text: "Iambic", criteria: expect.stringContaining("unstressed") });
    expect(question.options[1]).toMatchObject({ id: "trochaic", criteria: expect.stringContaining("stressed") });
    expect(screen.getByText("Iambic · 62%")).toBeInTheDocument();
  });

  it("turns open syllable-count questions into numeric choices", async () => {
    askAboutWriting.mockResolvedValue({
      run_id: "run-count",
      predictions: [{
        question_key: "q",
        question_type: "choice",
        predicted: "16",
        probabilities: { "15": 0, "16": 1 },
        answer_source: "analyzer",
        evidence: { rule: "syllable_count", line: 1, observed_syllables: 16 },
      }],
    });
    render(<TurcoPanel activeDoc={activeDoc} documents={[activeDoc]} onClose={vi.fn()} onUseForm={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Structural question"), { target: { value: "How many syllables are in line 1?" } });
    fireEvent.click(screen.getByRole("button", { name: "Ask Turco" }));

    expect(await screen.findByTitle("run-count")).toBeInTheDocument();
    const [, question] = askAboutWriting.mock.calls[0];
    expect(question.type).toBe("choice");
    expect(question.options).toHaveLength(16);
    expect(screen.getByText("16 syllables · 100%")).toBeInTheDocument();
    expect(screen.getByText(/Line 1 has 16 syllables/)).toBeInTheDocument();
  });

  it("resets conversations on document changes and on Clear chat", async () => {
    askAboutWriting.mockResolvedValue({
      run_id: "run-reading",
      predictions: [{ question_key: "q", question_type: "noul", predicted: "true", probabilities: { true: 0.83, false: 0.17 } }],
    });
    const { rerender } = render(<TurcoPanel activeDoc={activeDoc} documents={[activeDoc, otherDoc]} onClose={vi.fn()} onUseForm={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Structural question"), { target: { value: "Does this poem have 6 syllables?" } });
    fireEvent.click(screen.getByRole("button", { name: "Ask Turco" }));
    expect(await screen.findByTitle("run-reading")).toBeInTheDocument();

    rerender(<TurcoPanel activeDoc={otherDoc} documents={[activeDoc, otherDoc]} onClose={vi.fn()} onUseForm={vi.fn()} />);
    expect(screen.queryByTitle("run-reading")).not.toBeInTheDocument();
    expect(screen.queryByText("Does this poem have 6 syllables?")).not.toBeInTheDocument();
    expect(screen.getByText(/You’re reading “Second poem.”/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Structural question"), { target: { value: "Does this poem have 6 syllables?" } });
    fireEvent.click(screen.getByRole("button", { name: "Ask Turco" }));
    expect(await screen.findByTitle("run-reading")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear chat" }));
    expect(screen.queryByTitle("run-reading")).not.toBeInTheDocument();
    expect(screen.queryByText("Does this poem have 6 syllables?")).not.toBeInTheDocument();
  });

  it("requires writing before sending a reading", async () => {
    render(<TurcoPanel activeDoc={{ ...activeDoc, content: "" }} documents={[]} onClose={vi.fn()} onUseForm={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Structural question"), { target: { value: "Is this a poem?" } });
    fireEvent.click(screen.getByRole("button", { name: "Ask Turco" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Write or paste a text");
    expect(askAboutWriting).not.toHaveBeenCalled();
  });

  it("proposes forms from every written lab text and returns the selected form", async () => {
    proposeForms.mockResolvedValue({
      counts: { unique_feasible_candidates: 2, rejected_before_scoring: 0 },
      shortlist: [candidate],
    });
    const onUseForm = vi.fn();
    render(<TurcoPanel activeDoc={activeDoc} documents={[activeDoc, otherDoc]} onClose={vi.fn()} onUseForm={onUseForm} />);

    fireEvent.click(screen.getByRole("tab", { name: /propose forms/i }));
    fireEvent.change(screen.getByLabelText("Source writing"), { target: { value: "all" } });
    fireEvent.click(screen.getByRole("button", { name: "Propose new forms" }));

    await waitFor(() => expect(screen.getByText("Proposed form 01")).toBeInTheDocument());
    expect(proposeForms).toHaveBeenCalledWith(
      [{ id: "doc-1", text: activeDoc.content }, { id: "doc-2", text: otherDoc.content }],
      expect.objectContaining({ generations: 2, populationSize: 8, shortlistSize: 3 }),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(screen.getByText("1 form to explore")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Inspect the complete specification"));
    expect(screen.getByRole("columnheader", { name: "Syll." })).toBeInTheDocument();
    expect(screen.getByText("Line 1", { selector: "td" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "New text from form" }));
    expect(onUseForm).toHaveBeenCalledWith(candidate, 0, ["Wind study", "Second poem"]);
  });

  it("surfaces proposal service errors without losing the source controls", async () => {
    proposeForms.mockRejectedValue(new Error("Proposal service unavailable"));
    render(<TurcoPanel activeDoc={activeDoc} documents={[activeDoc]} onClose={vi.fn()} onUseForm={vi.fn()} />);
    fireEvent.click(screen.getByRole("tab", { name: /propose forms/i }));
    fireEvent.click(screen.getByRole("button", { name: "Propose new forms" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Proposal service unavailable"));
    expect(screen.getByLabelText("Source writing")).toHaveValue("current");
  });
});
