import React, { useEffect, useRef, useState } from "react";
import Button from "./Button.jsx";
import Icon from "./Icon.jsx";
import { askAboutWriting, proposeForms } from "../lib/turcoApi.js";
import {
  formatMetric,
  formatPercent,
  getFormTitle,
  getRhymeSummary,
  getSpecLines,
  getSyllableSummary,
  humanize,
} from "../lib/turcoForms.js";

const TRUE_FALSE = [
  { id: "true", text: "True", criteria: "The statement is correct." },
  { id: "false", text: "False", criteria: "The statement is not correct." },
];

const CHOICE_OPTIONS = [
  { id: "iambic", text: "Iambic", criteria: "Unstressed syllables alternate with stressed syllables, beginning unstressed." },
  { id: "trochaic", text: "Trochaic", criteria: "Stressed syllables alternate with unstressed syllables, beginning stressed." },
  { id: "irregular", text: "No single dominant pattern", criteria: "Neither alternating pattern accounts for the line best." },
];

const STANDARD_OPTION_IDS = new Set(CHOICE_OPTIONS.map((option) => option.id));

const QUESTION_STARTERS = [
  {
    label: "Syllables",
    type: "noul",
    text: "Does line 1 contain exactly 10 syllables?",
  },
  {
    label: "Stress",
    type: "choice",
    text: "Which stress pattern best describes line 1?",
    options: CHOICE_OPTIONS,
  },
  {
    label: "Rhyme",
    type: "noul",
    text: "Do lines 1 and 3 belong to the same rhyme group?",
  },
];

function Reading({ reading }) {
  const { question, response, sourceTitle } = reading;
  const prediction = response.predictions?.[0];
  if (!prediction) return null;
  const predictedText = question.options.find((option) => option.id === prediction.predicted)?.text || prediction.predicted;
  const probabilities = Object.entries(prediction.probabilities || {}).sort((a, b) => b[1] - a[1]);

  return (
    <article className="ws-turco-reading">
      <div className="ws-turco-reading__source">Reading · {sourceTitle}</div>
      <h3>{question.text}</h3>
      <div className="ws-turco-reading__answer">
        <span>Most likely</span>
        <strong>{predictedText}</strong>
        <b>{formatPercent(prediction.probabilities?.[prediction.predicted])}</b>
      </div>
      <div className="ws-turco-probabilities" aria-label="Answer probabilities">
        {probabilities.map(([id, probability]) => {
          const label = question.options.find((option) => option.id === id)?.text || id;
          return (
            <div className={`ws-turco-probability${id === prediction.predicted ? " predicted" : ""}`} key={id}>
              <div><span>{label}</span><span>{formatPercent(probability)}</span></div>
              <div className="ws-turco-probability__track" role="img" aria-label={`${label}: ${formatPercent(probability)}`}>
                <span style={{ width: `${Math.max(0, Math.min(100, probability * 100))}%` }} />
              </div>
            </div>
          );
        })}
      </div>
      <p className="ws-turco-reading__note">A calibrated structural reading, not a judgment of the writing’s quality.</p>
      <div className="ws-turco-run" title={response.run_id}>Model run · {response.run_id || "not supplied"}</div>
    </article>
  );
}

function Specification({ spec }) {
  const lines = getSpecLines(spec);
  return (
    <div className="ws-turco-spec">
      {(spec.stanzas || []).map((stanza, stanzaIndex) => (
        <section key={stanzaIndex} aria-label={`Stanza ${stanzaIndex + 1}`}>
          <h4>Stanza {stanzaIndex + 1}</h4>
          <div className="ws-turco-spec__table-wrap">
            <table>
              <thead><tr><th>Line</th><th>Syll.</th><th>Stress</th><th>Rhyme</th><th>Repeat</th></tr></thead>
              <tbody>
                {lines.filter((line) => line.stanza === stanzaIndex + 1).map((line) => (
                  <tr key={line.number}>
                    <td>{line.number}</td>
                    <td>{line.syllables ?? "—"}</td>
                    <td><code>{line.stress || "open"}</code></td>
                    <td>{line.rhyme ? String(line.rhyme).toUpperCase() : "—"}</td>
                    <td>{Number.isInteger(line.repeat_of) ? `Line ${line.repeat_of}` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      <p className="ws-turco-spec__legend">Stress: − unstressed, + stressed · “open” means no fixed stress pattern.</p>
    </div>
  );
}

function Evidence({ candidate }) {
  const checks = candidate.feasibility?.checks || [];
  const scores = Object.entries(candidate.score_components || {});
  const parentMix = Object.entries(candidate.parent_mix || {});
  return (
    <div className="ws-turco-evidence">
      <h4>Feasibility</h4>
      <p>Symbolic checks identify contradictions; they do not prove that natural language can satisfy every rule.</p>
      <ul className="ws-turco-checks">
        {checks.map((check) => (
          <li key={check.name} className={check.passed ? "passed" : "failed"}>
            <span aria-hidden="true">{check.passed ? "✓" : "!"}</span>
            <div>
              <strong>{humanize(check.name)}</strong>
              <small>{check.passed ? "Passed" : "Review"}</small>
              {(check.errors || []).map((error) => <small key={error}>{error}</small>)}
            </div>
          </li>
        ))}
      </ul>
      {scores.length > 0 && (
        <>
          <h4>Structural &amp; objective scores</h4>
          <p>These measurements describe detectability and structure, never artistic merit.</p>
          <dl className="ws-turco-metrics-list">
            {scores.map(([key, value]) => (
              <div key={key}><dt>{humanize(key.replace(/^(structural|objective)\./, ""))}</dt><dd>{formatMetric(value)}</dd></div>
            ))}
          </dl>
        </>
      )}
      <h4>Lineage</h4>
      <dl className="ws-turco-lineage">
        <div><dt>Operation</dt><dd>{humanize(candidate.lineage?.operator || "Unknown")}</dd></div>
        <div><dt>Generation</dt><dd>{candidate.lineage?.generation ?? "—"}</dd></div>
        <div><dt>Parent forms</dt><dd>{candidate.lineage?.parent_names?.join(", ") || "Built-in parents"}</dd></div>
      </dl>
      {parentMix.length > 0 && (
        <dl className="ws-turco-metrics-list">
          {parentMix.map(([name, value]) => <div key={name}><dt>{humanize(name)} inheritance</dt><dd>{formatPercent(value)}</dd></div>)}
        </dl>
      )}
      <div className="ws-turco-hash">Candidate · {candidate.candidate_hash || "not supplied"}</div>
    </div>
  );
}

function FormCandidate({ candidate, index, sourceTitles, onUseForm }) {
  const spec = candidate.spec || {};
  const lines = getSpecLines(spec);
  const detectability = candidate.score_components?.["objective.detectability"];
  const failedChecks = candidate.feasibility?.failed_checks?.length || 0;

  return (
    <article className="ws-turco-form-card">
      <div className="ws-turco-form-card__eyebrow">Candidate {candidate.candidate_hash?.slice(0, 8) || index + 1}</div>
      <h3>{getFormTitle(candidate, index)}</h3>
      <p className="ws-turco-form-card__name" title={spec.name}>{spec.name}</p>
      <div className="ws-turco-form-card__facts">
        <span>{lines.length} lines</span>
        <span>{spec.stanzas?.length || 0} {spec.stanzas?.length === 1 ? "stanza" : "stanzas"}</span>
        <span>{getSyllableSummary(spec)}</span>
      </div>
      <div className="ws-turco-rhyme" aria-label={`Rhyme scheme ${getRhymeSummary(spec)}`}>
        {getRhymeSummary(spec) || "No rhyme scheme"}
      </div>
      <div className="ws-turco-form-card__metrics">
        <div><span>Feasibility</span><strong>{failedChecks ? `${failedChecks} to review` : "Checks passed"}</strong></div>
        <div><span>Novelty</span><strong>{formatMetric(candidate.novelty?.value)}</strong></div>
        <div><span>Detectability</span><strong>{formatMetric(detectability)}</strong></div>
      </div>
      <p className="ws-turco-form-card__caveat">Novelty is relative to the candidate’s parents. Scores describe structure, not quality.</p>
      <details className="ws-turco-details">
        <summary>Inspect the complete specification <Icon name="chevron-right" size={13} /></summary>
        <Specification spec={spec} />
      </details>
      <details className="ws-turco-details">
        <summary>Evidence &amp; lineage <Icon name="chevron-right" size={13} /></summary>
        <Evidence candidate={candidate} />
      </details>
      <Button variant="primary" icon="plus" onClick={() => onUseForm(candidate, index, sourceTitles)}>
        New text from form
      </Button>
    </article>
  );
}

export default function TurcoPanel({ activeDoc, documents = [], open = true, onClose, onUseForm }) {
  const [mode, setMode] = useState("read");
  const [questionText, setQuestionText] = useState("");
  const [questionType, setQuestionType] = useState("noul");
  const [answerOptions, setAnswerOptions] = useState(CHOICE_OPTIONS);
  const [reading, setReading] = useState(null);
  const [readingPending, setReadingPending] = useState(false);
  const [readError, setReadError] = useState("");
  const [corpusScope, setCorpusScope] = useState("current");
  const [settings, setSettings] = useState({ seed: 5, generations: 2, populationSize: 8, shortlistSize: 3, maxQuestions: 128 });
  const [proposal, setProposal] = useState(null);
  const [proposalPending, setProposalPending] = useState(false);
  const [proposalError, setProposalError] = useState("");
  const readController = useRef(null);
  const proposalController = useRef(null);

  const writtenDocs = documents.filter((doc) => doc.content?.trim());
  const corpusDocs = corpusScope === "all" ? writtenDocs.slice(0, 32) : (activeDoc?.content?.trim() ? [activeDoc] : []);

  useEffect(() => () => {
    readController.current?.abort();
    proposalController.current?.abort();
  }, []);

  function useStarter(starter) {
    setQuestionText(starter.text);
    setQuestionType(starter.type);
    if (starter.options) setAnswerOptions(starter.options.map((option) => ({ ...option })));
    setReadError("");
  }

  function updateOption(id, field, value) {
    setAnswerOptions((current) => current.map((option) => option.id === id ? { ...option, [field]: value } : option));
  }

  async function handleAsk(event) {
    event.preventDefault();
    setReadError("");
    if (!activeDoc?.content?.trim()) {
      setReadError("Write or paste a text in the lab before asking a question.");
      return;
    }
    if (!questionText.trim()) {
      setReadError("Write a precise structural question first.");
      return;
    }

    const options = questionType === "noul"
      ? TRUE_FALSE
      : answerOptions.filter((option) => option.text.trim());
    if (questionType !== "noul" && options.length < 2) {
      setReadError("Add at least two possible answers so Turco can compare them.");
      return;
    }

    const question = {
      key: `lab_${Date.now()}`,
      type: questionType,
      text: questionText.trim(),
      options: options.map((option, index) => ({ ...option, id: option.id || `option_${index + 1}` })),
    };
    const sourceTitle = activeDoc.title || "Untitled";
    const poem = activeDoc.content;
    const controller = new AbortController();
    readController.current?.abort();
    readController.current = controller;
    setReading(null);
    setReadingPending(true);

    try {
      const response = await askAboutWriting(poem, question, { signal: controller.signal });
      setReading({ id: question.key, question, response, sourceTitle });
    } catch (error) {
      if (error.name !== "AbortError") setReadError(error.message);
    } finally {
      if (readController.current === controller) {
        setReadingPending(false);
        readController.current = null;
      }
    }
  }

  function cancelReading() {
    readController.current?.abort();
    readController.current = null;
    setReadingPending(false);
  }

  function updateSetting(key, value) {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  async function handlePropose(event) {
    event.preventDefault();
    setProposalError("");
    if (!corpusDocs.length) {
      setProposalError(corpusScope === "all" ? "There is no writing in the lab yet." : "The current text is empty. Add writing or choose all texts.");
      return;
    }
    const numeric = Object.fromEntries(Object.entries(settings).map(([key, value]) => [key, Number(value)]));
    if (Object.values(numeric).some((value) => !Number.isInteger(value)) || numeric.generations < 1 || numeric.generations > 10 || numeric.populationSize < 1 || numeric.populationSize > 64 || numeric.shortlistSize < 1 || numeric.shortlistSize > 16 || numeric.maxQuestions < 1 || numeric.maxQuestions > 4096) {
      setProposalError("Check the search settings. Generations, candidates, forms, and self-tests must be positive values within the shown limits.");
      return;
    }

    const sourceTitles = corpusDocs.map((doc) => doc.title || "Untitled");
    const poems = corpusDocs.map((doc) => ({ id: doc.id, text: doc.content }));
    const controller = new AbortController();
    proposalController.current?.abort();
    proposalController.current = controller;
    setProposalPending(true);
    setProposal(null);

    try {
      const response = await proposeForms(poems, numeric, { signal: controller.signal });
      setProposal({ ...response, sourceTitles });
    } catch (error) {
      if (error.name !== "AbortError") setProposalError(error.message);
    } finally {
      if (proposalController.current === controller) {
        setProposalPending(false);
        proposalController.current = null;
      }
    }
  }

  function cancelProposal() {
    proposalController.current?.abort();
    proposalController.current = null;
    setProposalPending(false);
  }

  return (
    <aside className="ws-log ws-turco" hidden={!open} aria-label="Turco structural reader">
      <div className="ws-log__head ws-turco__head">
        <div>
          <div className="t">Turco</div>
          <span>Structural reader &amp; form proposer</span>
        </div>
        <Button variant="ghost" icon="x" onClick={onClose} aria-label="Close Turco" title="Close Turco" />
      </div>

      <div className="ws-turco__tabs" role="tablist" aria-label="Turco mode">
        <button type="button" role="tab" id="turco-read-tab" aria-controls="turco-read-panel" aria-selected={mode === "read"} className={mode === "read" ? "on" : ""} onClick={() => setMode("read")}>
          <Icon name="search" size={14} /> Ask a question
        </button>
        <button type="button" role="tab" id="turco-propose-tab" aria-controls="turco-propose-panel" aria-selected={mode === "propose"} className={mode === "propose" ? "on" : ""} onClick={() => setMode("propose")}>
          <Icon name="sparkles" size={14} /> Propose forms
        </button>
      </div>

      <div className="ws-log__scroll ws-turco__scroll">
        {mode === "read" ? (
          <div id="turco-read-panel" role="tabpanel" aria-labelledby="turco-read-tab">
            <div className="ws-turco-intro">
              <p>Ask about syllables, stress, rhyme, repetition, or form in the current text.</p>
              <span>Source · {activeDoc?.title || "Untitled"} · {activeDoc?.content?.trim() ? `${activeDoc.content.trim().split(/\s+/).length} words` : "empty"}</span>
            </div>
            <div className="ws-turco-starters" aria-label="Question starters">
              {QUESTION_STARTERS.map((starter) => <button type="button" key={starter.label} onClick={() => useStarter(starter)}>{starter.label}</button>)}
            </div>
            <form className="ws-turco-question-form" onSubmit={handleAsk}>
              <label htmlFor="turco-question">Structural question</label>
              <textarea id="turco-question" value={questionText} onChange={(event) => setQuestionText(event.target.value)} placeholder="Does line 1 contain exactly 10 syllables?" rows={3} />
              <label htmlFor="turco-question-type">Answer type</label>
              <select id="turco-question-type" value={questionType} onChange={(event) => setQuestionType(event.target.value)}>
                <option value="noul">Yes / no</option>
                <option value="choice">Compare alternatives</option>
                <option value="score">Ordered structural score</option>
              </select>
              {questionType === "noul" ? (
                <p className="ws-turco-field-note">Turco will return separate probabilities for true and false.</p>
              ) : (
                <div className="ws-turco-options">
                  <div className="ws-turco-options__head">
                    <span>Answers &amp; criteria</span>
                    <button type="button" disabled={answerOptions.length >= 16} onClick={() => setAnswerOptions((current) => [...current, { id: `option_${Date.now()}`, text: "", criteria: "" }])}>
                      <Icon name="plus" size={12} /> Add answer
                    </button>
                  </div>
                  <div className="ws-turco-criteria-note">
                    <strong>Why add a criterion?</strong>
                    <p>{questionType === "score"
                      ? "An ordered score is only a scale when its positions are defined. Use each criterion to state the structural evidence for that score. This tells Turco how to apply your scale; it does not rate poetic quality or teach the model your preferences."
                      : "Common patterns such as iambic and trochaic already include structural definitions. Add a criterion only when a custom alternative needs a more specific meaning. It guides this comparison only; it does not grade the writing or teach the model your preferences."}</p>
                  </div>
                  <p className="ws-turco-field-note">{questionType === "score" ? "List scores in order. Define what each position on your scale means." : "Edit the suggested alternatives or add your own. Criteria are needed only for custom distinctions."}</p>
                  {answerOptions.map((option, index) => (
                    <div className="ws-turco-option" key={option.id}>
                      <div>
                        <input aria-label={`Answer ${index + 1}`} value={option.text} onChange={(event) => updateOption(option.id, "text", event.target.value)} placeholder={`Answer ${index + 1}`} />
                        <button type="button" onClick={() => setAnswerOptions((current) => current.filter((item) => item.id !== option.id))} aria-label={`Remove answer ${index + 1}`} title="Remove answer"><Icon name="x" size={13} /></button>
                      </div>
                      {!STANDARD_OPTION_IDS.has(option.id) && (
                        <input aria-label={`Answer ${index + 1} criteria`} value={option.criteria} onChange={(event) => updateOption(option.id, "criteria", event.target.value)} placeholder="Structural definition (recommended)" />
                      )}
                    </div>
                  ))}
                </div>
              )}
              {readError && <div className="ws-turco-error" role="alert">{readError}</div>}
              {readingPending ? (
                <Button variant="ghost" icon="x" onClick={cancelReading}>Cancel reading</Button>
              ) : (
                <Button variant="primary" icon="arrow-right" type="submit">Ask Turco</Button>
              )}
            </form>
            {readingPending && <div className="ws-turco-pending" role="status"><span className="ws-voice__spinner" />Reading the structure of “{activeDoc?.title || "Untitled"}”…</div>}
            <div className="ws-turco-results" aria-live="polite">
              {reading && <Reading reading={reading} />}
            </div>
          </div>
        ) : (
          <div id="turco-propose-panel" role="tabpanel" aria-labelledby="turco-propose-tab">
            <div className="ws-turco-intro">
              <p>Explore new poetic forms grounded in your lab writing. Turco proposes rules, never poem text.</p>
            </div>
            <form className="ws-turco-propose-form" onSubmit={handlePropose}>
              <label htmlFor="turco-corpus">Source writing</label>
              <select id="turco-corpus" value={corpusScope} onChange={(event) => setCorpusScope(event.target.value)}>
                <option value="current">Current text · {activeDoc?.title || "Untitled"}</option>
                <option value="all">All texts with writing · {writtenDocs.length}</option>
              </select>
              <p className="ws-turco-field-note">
                {corpusScope === "all"
                  ? `${Math.min(writtenDocs.length, 32)} ${writtenDocs.length === 1 ? "text" : "texts"} will be sent${writtenDocs.length > 32 ? " (the API limit is 32)" : ""}.`
                  : "Only the current text will be sent when you propose forms."}
              </p>
              <details className="ws-turco-settings">
                <summary>Search settings <Icon name="chevron-right" size={13} /></summary>
                <div className="ws-turco-settings__grid">
                  <label>Generations<input type="number" min="1" max="10" step="1" value={settings.generations} onChange={(event) => updateSetting("generations", event.target.value)} /></label>
                  <label>Candidates / generation<input type="number" min="1" max="64" step="1" value={settings.populationSize} onChange={(event) => updateSetting("populationSize", event.target.value)} /></label>
                  <label>Forms to return<input type="number" min="1" max="16" step="1" value={settings.shortlistSize} onChange={(event) => updateSetting("shortlistSize", event.target.value)} /></label>
                  <label>Self-tests / form<input type="number" min="1" max="4096" step="1" value={settings.maxQuestions} onChange={(event) => updateSetting("maxQuestions", event.target.value)} /></label>
                  <label>Random seed<input type="number" step="1" value={settings.seed} onChange={(event) => updateSetting("seed", event.target.value)} /></label>
                </div>
                <p className="ws-turco-field-note">The same seed and source writing make the search reproducible. More candidates and self-tests take longer.</p>
              </details>
              {proposalError && <div className="ws-turco-error" role="alert">{proposalError}</div>}
              {proposalPending ? (
                <Button variant="ghost" icon="x" onClick={cancelProposal}>Cancel proposal</Button>
              ) : (
                <Button variant="primary" icon="sparkles" type="submit">Propose new forms</Button>
              )}
            </form>
            {proposalPending && <div className="ws-turco-pending" role="status"><span className="ws-voice__spinner" /><div>Mutating constraints and testing candidates…<small>This can take a minute with larger search settings.</small></div></div>}
            {proposal && (
              <div className="ws-turco-proposals" aria-live="polite">
                <div className="ws-turco-proposals__summary">
                  <strong>{proposal.shortlist?.length || 0} {proposal.shortlist?.length === 1 ? "form" : "forms"} to explore</strong>
                  <span>{proposal.counts?.unique_feasible_candidates || 0} feasible candidates · {proposal.counts?.rejected_before_scoring || 0} rejected</span>
                  <small>From {proposal.sourceTitles.join(", ")}</small>
                </div>
                {proposal.shortlist?.length ? proposal.shortlist.map((candidate, index) => (
                  <FormCandidate key={candidate.candidate_hash || index} candidate={candidate} index={index} sourceTitles={proposal.sourceTitles} onUseForm={onUseForm} />
                )) : <p className="ws-turco-empty">No feasible forms survived this search. Try a different seed or more candidates.</p>}
              </div>
            )}
          </div>
        )}
        <div className="ws-turco__foot">
          <p>Writing is sent only when you run a reading or proposal. Long texts may be truncated by Turco’s 384-token context.</p>
          <a href="https://turco.appliedpoetics.org/docs" target="_blank" rel="noopener noreferrer">Model documentation <span aria-hidden="true">↗</span></a>
        </div>
      </div>
    </aside>
  );
}
