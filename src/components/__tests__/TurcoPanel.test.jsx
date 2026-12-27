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

    await waitFor(() => expect(screen.getByText("Most likely")).toBeInTheDocument());
    expect(askAboutWriting).toHaveBeenCalledWith(
      activeDoc.content,
      expect.objectContaining({ type: "noul", text: "Does this line contain exactly 6 syllables?" }),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(screen.getAllByText("True").length).toBeGreaterThan(0);
    expect(screen.getAllByText("83%").length).toBeGreaterThan(0);
    expect(screen.getByTitle("run-123")).toBeInTheDocument();
  });

  it("starts alternatives blank and sends the user's own structural criteria", async () => {
    askAboutWriting.mockResolvedValue({
      run_id: "run-choice",
      predictions: [{ question_key: "q", question_type: "choice", predicted: "option_1", probabilities: { option_1: 0.72, option_2: 0.28 } }],
    });
    render(<TurcoPanel activeDoc={activeDoc} documents={[activeDoc]} onClose={vi.fn()} onUseForm={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Stress" }));

    expect(screen.getByLabelText("Answer 1")).toHaveValue("");
    expect(screen.getByLabelText("Answer 2")).toHaveValue("");
    expect(screen.getByText("Why add a criterion?")).toBeInTheDocument();
    expect(screen.getByText(/what each answer means before it can compare them/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Answer 1"), { target: { value: "Alternating stress" } });
    fireEvent.change(screen.getByLabelText("Answer 1 criteria"), { target: { value: "Unstressed and stressed syllables alternate." } });
    fireEvent.change(screen.getByLabelText("Answer 2"), { target: { value: "Irregular stress" } });
    fireEvent.change(screen.getByLabelText("Answer 2 criteria"), { target: { value: "No single alternating pattern covers the line." } });
    fireEvent.click(screen.getByRole("button", { name: "Ask Turco" }));

    await waitFor(() => expect(askAboutWriting).toHaveBeenCalled());
    const [, question] = askAboutWriting.mock.calls[0];
    expect(question.type).toBe("choice");
    expect(question.options).toHaveLength(2);
    expect(question.options[0]).toMatchObject({ id: "option_1", text: "Alternating stress", criteria: "Unstressed and stressed syllables alternate." });
    expect(question.options[1]).toMatchObject({ id: "option_2", text: "Irregular stress" });
    expect(await screen.findByText("run-choice", { exact: false })).toBeInTheDocument();
  });

  it("explains why an ordered structural score needs definitions", () => {
    render(<TurcoPanel activeDoc={activeDoc} documents={[activeDoc]} onClose={vi.fn()} onUseForm={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Answer type"), { target: { value: "score" } });
    expect(screen.getByText(/ordered score is only a scale when its positions are defined/i)).toBeInTheDocument();
    expect(screen.getByText(/does not rate poetic quality or teach the model your preferences/i)).toBeInTheDocument();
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
