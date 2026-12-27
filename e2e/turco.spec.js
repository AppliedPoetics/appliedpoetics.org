import { test, expect } from "@playwright/test";

const candidate = {
  candidate_hash: "e2e-candidate-hash",
  selected_rank: 1,
  spec: {
    name: "rhymed_quatrain~repeat_add",
    description: "A structural test candidate.",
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
  score_components: { "objective.detectability": 0.76 },
  novelty: { value: 0.42 },
  selection: { diversity_at_selection: 0.31 },
  lineage: { generation: 1, operator: "mutation:repeat_add", parent_names: ["rhymed_quatrain"] },
  parent_mix: { rhymed_quatrain: 0.8, other: 0.2 },
};

test("asks Turco about lab writing and turns a proposed form into a new text", async ({ page }) => {
  await page.route("**/v1/predict", async (route) => {
    const request = route.request().postDataJSON();
    expect(request.poem).toContain("The wind moves through the trees");
    expect(request.questions[0].type).toBe("noul");
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        run_id: "e2e-model-run",
        predictions: [{
          question_key: request.questions[0].key,
          question_type: "noul",
          predicted: "true",
          probabilities: { true: 0.83, false: 0.17 },
        }],
      }),
    });
  });
  await page.route("**/v1/propose", async (route) => {
    const request = route.request().postDataJSON();
    expect(request.poems).toHaveLength(1);
    expect(request.proposer.population_size).toBe(8);
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        counts: { unique_feasible_candidates: 2, rejected_before_scoring: 0 },
        shortlist: [candidate],
      }),
    });
  });

  await page.goto("/lab");
  await page.getByPlaceholder("Start writing...").fill("The wind moves through the trees");
  await page.getByRole("button", { name: "Turco", exact: true }).click();

  await page.getByLabel("Structural question").fill("Does line 1 contain exactly 6 syllables?");
  await page.getByRole("button", { name: "Ask Turco", exact: true }).click();
  await expect(page.locator(".ws-turco-reading__answer")).toContainText("True");
  await expect(page.locator(".ws-turco-reading__answer")).toContainText("83%");
  await expect(page.locator(".ws-turco-run")).toContainText("e2e-model-run");

  await page.getByRole("tab", { name: /propose forms/i }).click();
  await page.getByRole("button", { name: "Propose new forms", exact: true }).click();
  await expect(page.getByText("Proposed form 01", { exact: true })).toBeVisible();
  await page.getByText("Inspect the complete specification").click();
  await expect(page.getByRole("columnheader", { name: "Syll." })).toBeVisible();

  await page.getByRole("button", { name: "New text from form", exact: true }).click();
  await expect(page.getByPlaceholder("Start writing...")).toHaveValue(/WRITING BRIEF/);
  await expect(page.getByPlaceholder("Start writing...")).toHaveValue(/repeat line 1/);
  await expect(page.locator(".ws-doc")).toHaveCount(2);
  await expect(page.locator(".ws-turco")).not.toBeVisible();
});
