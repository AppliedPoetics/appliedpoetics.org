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

  it("keeps only the latest answer instead of building a reading history", async () => {
    askAboutWriting
      .mockResolvedValueOnce({
        run_id: "run-first",
        predictions: [{ question_key: "q", question_type: "noul", predicted: "true", probabilities: { true: 0.83, false: 0.17 } }],
      })
      .mockResolvedValueOnce({
        run_id: "run-second",
        predictions: [{ question_key: "q", question_type: "noul", predicted: "false", probabilities: { true: 0.28, false: 0.72 } }],
      });
    render(<TurcoPanel activeDoc={activeDoc} documents={[activeDoc]} onClose={vi.fn()} onUseForm={vi.fn()} />);

    const questionInput = screen.getByLabelText("Structural question");
    fireEvent.change(questionInput, { target: { value: "First structural question?" } });
    fireEvent.click(screen.getByRole("button", { name: "Ask Turco" }));
    expect(await screen.findByTitle("run-first")).toBeInTheDocument();

    fireEvent.change(questionInput, { target: { value: "Second structural question?" } });
    fireEvent.click(screen.getByRole("button", { name: "Ask Turco" }));
    expect(await screen.findByTitle("run-second")).toBeInTheDocument();

    expect(document.querySelectorAll(".ws-turco-reading")).toHaveLength(1);
    expect(screen.queryByText("First structural question?")).not.toBeInTheDocument();
    expect(screen.queryByTitle("run-first")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Second structural question?" })).toBeInTheDocument();
  });

  it("uses built-in definitions for standard options and optional criteria for custom ones", async () => {
    askAboutWriting.mockResolvedValue({
      run_id: "run-choice",
      predictions: [{ question_key: "q", question_type: "choice", predicted: "iambic", probabilities: { iambic: 0.62, trochaic: 0.25, irregular: 0.13 } }],
    });
    render(<TurcoPanel activeDoc={activeDoc} documents={[activeDoc]} onClose={vi.fn()} onUseForm={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Stress" }));

    expect(screen.getByLabelText("Answer 1")).toHaveValue("Iambic");
    expect(screen.getByLabelText("Answer 2")).toHaveValue("Trochaic");
    expect(screen.getByText("Why add a criterion?")).toBeInTheDocument();
    expect(screen.getByText(/common patterns such as iambic and trochaic/i)).toBeInTheDocument();
    expect(screen.queryByLabelText("Answer 1 criteria")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Answer 2 criteria")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Ask Turco" }));

    await waitFor(() => expect(askAboutWriting).toHaveBeenCalled());
    const [, question] = askAboutWriting.mock.calls[0];
    expect(question.type).toBe("choice");
    expect(question.options).toHaveLength(3);
    expect(question.options[0]).toMatchObject({ id: "iambic", text: "Iambic", criteria: expect.stringContaining("Unstressed") });
    expect(question.options[1]).toMatchObject({ id: "trochaic", criteria: expect.stringContaining("Stressed") });
    expect(await screen.findByText("run-choice", { exact: false })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /add answer/i }));
    expect(screen.getByLabelText("Answer 4 criteria")).toBeInTheDocument();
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
