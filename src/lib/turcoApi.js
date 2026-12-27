/* ============================================================================
   Applied Poetics · Turco API client
   Typed structural readings and specification-only poetic form proposals.
   ========================================================================== */

const PRODUCTION_API_BASE = "https://turco.appliedpoetics.org";
const configuredBase = import.meta.env.PUBLIC_TURCO_API_BASE?.trim();
const API_BASE = (configuredBase || (import.meta.env.DEV ? "/turco-api" : PRODUCTION_API_BASE)).replace(/\/$/, "");

function errorMessage(data, status) {
  if (typeof data?.detail === "string") return data.detail;
  if (Array.isArray(data?.detail)) {
    return data.detail
      .map((item) => {
        const field = Array.isArray(item.loc) ? item.loc.filter((part) => part !== "body").join(".") : "";
        return `${field ? `${field}: ` : ""}${item.msg || "Invalid input"}`;
      })
      .join("; ");
  }
  return data?.error || `Turco API error ${status}`;
}

async function request(path, body, { signal } = {}) {
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new Error("Could not reach Turco. Check your connection and try again.");
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    if (res.ok) throw new Error("Turco returned an unreadable response.");
  }

  if (!res.ok) throw new Error(errorMessage(data, res.status));
  return data;
}

/**
 * Ask one typed question about a poem. Question options are part of the public
 * API: the model returns a probability distribution over those options.
 */
export async function askAboutWriting(poem, question, options = {}) {
  if (!poem?.trim()) throw new Error("Add some writing before asking Turco a question.");
  if (!question?.text?.trim()) throw new Error("Write a structural question first.");
  if (!Array.isArray(question.options) || question.options.length < 1) {
    throw new Error("Add at least one possible answer.");
  }

  return request("/v1/predict", {
    poem,
    questions: [{
      key: question.key || `lab_${Date.now()}`,
      type: question.type,
      text: question.text.trim(),
      options: question.options.map((option) => ({
        id: String(option.id),
        text: option.text.trim(),
        criteria: option.criteria?.trim() || "",
      })),
      criteria: question.criteria || {},
    }],
  }, options);
}

/** Propose complete form specifications from one or more lab documents. */
export async function proposeForms(poems, settings = {}, options = {}) {
  if (!Array.isArray(poems) || poems.length < 1 || poems.some((poem) => !poem.text?.trim())) {
    throw new Error("Choose at least one text with writing in it.");
  }
  if (poems.length > 32) throw new Error("Turco can read at most 32 texts per proposal.");

  const {
    seed = 5,
    generations = 2,
    populationSize = 8,
    shortlistSize = 3,
    maxQuestions = 128,
  } = settings;

  return request("/v1/propose", {
    poems: poems.map((poem, index) => ({
      id: String(poem.id || `text_${index + 1}`),
      text: poem.text,
    })),
    proposer: {
      seed: Number(seed),
      generations: Number(generations),
      population_size: Number(populationSize),
      shortlist_size: Number(shortlistSize),
    },
    max_questions_per_candidate: Number(maxQuestions),
  }, options);
}
