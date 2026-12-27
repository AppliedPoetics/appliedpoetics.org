import { afterEach, describe, expect, it, vi } from "vitest";
import { askAboutWriting, proposeForms } from "../turcoApi.js";

function response(data, ok = true, status = 200) {
  return { ok, status, json: vi.fn().mockResolvedValue(data) };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("turcoApi", () => {
  it("posts the poem and typed question without evaluation targets", async () => {
    const fetchMock = vi.fn().mockResolvedValue(response({ run_id: "run-1", predictions: [] }));
    vi.stubGlobal("fetch", fetchMock);

    await askAboutWriting("The wind moves through the trees", {
      key: "syllables",
      type: "noul",
      text: "Does line 1 contain exactly 6 syllables?",
      options: [
        { id: "true", text: "True", criteria: "The statement is correct." },
        { id: "false", text: "False", criteria: "The statement is not correct." },
      ],
    });

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/v1\/predict$/);
    expect(options.method).toBe("POST");
    const body = JSON.parse(options.body);
    expect(body.poem).toBe("The wind moves through the trees");
    expect(body.questions).toHaveLength(1);
    expect(body.questions[0].type).toBe("noul");
    expect(body.questions[0].options.map((option) => option.id)).toEqual(["true", "false"]);
    expect(body).not.toHaveProperty("target");
  });

  it("maps proposal settings and lab documents to the model contract", async () => {
    const fetchMock = vi.fn().mockResolvedValue(response({ shortlist: [] }));
    vi.stubGlobal("fetch", fetchMock);

    await proposeForms(
      [{ id: "doc-1", text: "same line\nsame line" }],
      { seed: 9, generations: 3, populationSize: 12, shortlistSize: 4, maxQuestions: 256 },
      { signal: new AbortController().signal },
    );

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/v1\/propose$/);
    expect(options.signal).toBeInstanceOf(AbortSignal);
    expect(JSON.parse(options.body)).toEqual({
      poems: [{ id: "doc-1", text: "same line\nsame line" }],
      proposer: { seed: 9, generations: 3, population_size: 12, shortlist_size: 4 },
      max_questions_per_candidate: 256,
    });
  });

  it("turns field validation details into a readable error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response({
      detail: [{ loc: ["body", "poem"], msg: "Field required", type: "missing" }],
    }, false, 422)));

    await expect(askAboutWriting("A line", {
      key: "q",
      type: "noul",
      text: "Is this a line?",
      options: [{ id: "true", text: "True" }],
    })).rejects.toThrow("poem: Field required");
  });

  it("rejects an empty corpus before making a request", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(proposeForms([])).rejects.toThrow("Choose at least one text");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
