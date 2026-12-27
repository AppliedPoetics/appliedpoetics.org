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

const TRUE_FALSE_OPTIONS = [
  { id: "true", text: "True", criteria: "The statement is correct." },
  { id: "false", text: "False", criteria: "The statement is not correct." },
];

const STRESS_OPTIONS = [
  { id: "iambic", text: "Iambic", criteria: "Predominantly unstressed–stressed feet." },
  { id: "trochaic", text: "Trochaic", criteria: "Predominantly stressed–unstressed feet." },
  { id: "anapestic", text: "Anapestic", criteria: "Predominantly two unstressed syllables followed by a stressed syllable." },
  { id: "dactylic", text: "Dactylic", criteria: "Predominantly a stressed syllable followed by two unstressed syllables." },
  { id: "irregular", text: "No single dominant pattern", criteria: "No single foot type accounts for the line best." },
];

const OPEN_COUNT_PATTERNS = [
  /^How many syllables does line ([1-9]\d*) contain\?$/i,
  /^How many syllables are in line ([1-9]\d*)\?$/i,
  /^How many syllables are there in line ([1-9]\d*)\?$/i,
  /^What is the syllable count of line ([1-9]\d*)\?$/i,
];

const QUESTION_STARTERS = [
  { label: "Syllables", text: "Does line 1 contain exactly 10 syllables?" },
  { label: "Count", text: "How many syllables are in line 1?" },
  { label: "Stress", text: "Which stress pattern best describes line 1?" },
  { label: "Rhyme", text: "Do lines 1 and 3 belong to the same rhyme group?" },
];

function choiceOptions(labels) {
  return labels.map((label, index) => {
    const standard = STRESS_OPTIONS.find((option) => option.text.toLowerCase() === label.toLowerCase());
    return {
      id: standard?.id || (/^\d+$/.test(label) ? label : `option_${index + 1}`),
      text: label,
      criteria: standard?.criteria || "",
    };
  });
}

function bracketedChoice(question) {
  const match = question.match(/\s*\[([^\]]+)]\s*$/);
  if (!match) return null;
  const text = question.slice(0, match.index).trim();
  const labels = match[1].split(/[,|]/).map((label) => label.trim()).filter(Boolean);
  if (!text || labels.length < 2 || labels.length > 16) return null;
  return { type: "choice", text, options: choiceOptions(labels) };
}

function numericOptions() {
  return Array.from({ length: 16 }, (_, index) => {
    const count = index + 1;
    return { id: String(count), text: String(count), criteria: `The line has ${count} syllables.` };
  });
}

function buildQuestion(question, key) {
  const custom = bracketedChoice(question);
  if (custom) return { key, ...custom };
  for (const pattern of OPEN_COUNT_PATTERNS) {
    const match = question.match(pattern);
    if (match) {
      return {
        key,
        type: "choice",
        text: `How many syllables are in line ${match[1]}?`,
        options: numericOptions(),
      };
    }
  }
  if (/^(?:Which|What) stress pattern .*\?$/i.test(question)) {
    return { key, type: "choice", text: question, options: STRESS_OPTIONS };
  }
  return { key, type: "noul", text: question, options: TRUE_FALSE_OPTIONS };
}

function emptyComparison() {
  return { mode: "ask", question: "", labels: [], questionShown: false };
}

function Reading({ reading }) {
  const { question, response } = reading;
  const prediction = response.predictions?.[0];
  if (!prediction) return null;
  const predicted = String(prediction.predicted || "Unknown");
  const label = question.options.find((option) => option.id === prediction.predicted)?.text || predicted;
  const answerLabel = prediction.evidence?.rule === "syllable_count" && prediction.question_type === "choice" ? `${label} syllables` : label;
  const evidence = prediction.evidence;
  const comparison = evidence?.stated_syllables === undefined ? "" : `; the question stated ${evidence.stated_syllables}`;

  return (
    <div className="ws-turco-chat-message ws-turco-chat-message--assistant ws-turco-chat-message--reading">
      <strong className="ws-turco-chat-answer">{answerLabel} · {formatPercent(prediction.probabilities?.[prediction.predicted])}</strong>
      {prediction.answer_source === "analyzer" && evidence ? (
        <small className="ws-turco-chat-meta">Analyzer evidence · Line {evidence.line} has {evidence.observed_syllables} syllables{comparison}.</small>
      ) : (
        <small className="ws-turco-chat-meta">
          Calibrated model reading · {Object.entries(prediction.probabilities || {}).map(([id, value]) => {
            const text = question.options.find((option) => option.id === id)?.text || id;
            return `${text} ${formatPercent(value)}`;
          }).join(" · ")}
        </small>
      )}
      <div className="ws-turco-run" title={response.run_id}>Model run · {response.run_id || "not supplied"}</div>
    </div>
  );
}

function ChatMessage({ message }) {
  if (message.kind === "reading") return <Reading reading={message} />;
  return (
    <div className={`ws-turco-chat-message ws-turco-chat-message--${message.role}${message.error ? " ws-turco-chat-message--error" : ""}`}>
      {message.text}
    </div>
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
  const [messages, setMessages] = useState([]);
  const [comparison, setComparison] = useState(emptyComparison);
  const [readingPending, setReadingPending] = useState(false);
  const [readError, setReadError] = useState("");
  const [corpusScope, setCorpusScope] = useState("current");
  const [settings, setSettings] = useState({ seed: 5, generations: 2, populationSize: 8, shortlistSize: 3, maxQuestions: 128 });
  const [proposal, setProposal] = useState(null);
  const [proposalPending, setProposalPending] = useState(false);
  const [proposalError, setProposalError] = useState("");
  const readController = useRef(null);
  const proposalController = useRef(null);
  const messageCounter = useRef(0);
  const chatLog = useRef(null);

  const writtenDocs = documents.filter((doc) => doc.content?.trim());
  const corpusDocs = corpusScope === "all" ? writtenDocs.slice(0, 32) : (activeDoc?.content?.trim() ? [activeDoc] : []);

  function nextMessageId(prefix) {
    messageCounter.current += 1;
    return `${prefix}-${messageCounter.current}`;
  }

  function addMessage(message) {
    const id = nextMessageId(message.kind || message.role);
    setMessages((current) => [...current, { id, ...message }]);
  }

  function resetConversation() {
    readController.current?.abort();
    readController.current = null;
    setReadingPending(false);
    setComparison(emptyComparison());
    setQuestionText("");
    setReadError("");
    setMessages([{
      id: nextMessageId("assistant"),
      kind: "assistant",
      role: "assistant",
      text: `You’re reading “${activeDoc?.title || "Untitled"}.” Ask a structural question, or choose Compare answers and I’ll guide you through the alternatives.`,
    }]);
  }

  function resetComparison() {
    setComparison(emptyComparison());
    setReadError("");
  }

  function beginComparisonQuestion() {
    if (readingPending) return;
    if (!activeDoc?.content?.trim()) {
      setReadError("Write or paste a text in the lab before asking a question.");
      return;
    }
    setComparison({ ...emptyComparison(), mode: "question" });
    setQuestionText("");
    setReadError("");
    addMessage({ kind: "assistant", role: "assistant", text: "What would you like to compare? Ask your question, and I’ll collect the possible answers one at a time." });
  }

  function beginChoiceCollection(question, questionShown) {
    setComparison({ mode: "choices", question, labels: [], questionShown });
    setQuestionText("");
    setReadError("");
    if (questionShown) addMessage({ kind: "user", role: "user", text: question });
    addMessage({ kind: "assistant", role: "assistant", text: "What answers should I choose between? Add at least two alternatives, one at a time, then choose Compare these answers." });
  }

  function addComparisonChoice(label) {
    const duplicate = comparison.labels.some((item) => item.toLowerCase() === label.toLowerCase());
    if (duplicate || comparison.labels.length >= 16) {
      setReadError(duplicate ? "That alternative is already listed." : "You can compare up to 16 alternatives.");
      return;
    }
    setComparison((current) => ({ ...current, labels: [...current.labels, label] }));
    setQuestionText("");
    setReadError("");
  }

  function finishComparison() {
    if (readingPending || comparison.labels.length < 2) return;
    const question = {
      key: `lab_${Date.now()}`,
      type: "choice",
      text: comparison.question,
      options: choiceOptions(comparison.labels),
    };
    const showUser = !comparison.questionShown;
    resetComparison();
    askQuestion(comparison.question, question, showUser);
  }

  function cancelComparison() {
    const question = comparison.question;
    resetComparison();
    setQuestionText(question);
    addMessage({ kind: "assistant", role: "assistant", text: "Comparison canceled. You can edit the question or start a different reading." });
  }

  function useStarter(starter) {
    resetComparison();
    setQuestionText(starter.text);
    setReadError("");
  }

  async function askQuestion(question, requestQuestion, showUser = true) {
    if (readingPending) return;
    const poem = activeDoc.content;
    const sourceTitle = activeDoc.title || "Untitled";
    const controller = new AbortController();
    readController.current?.abort();
    readController.current = controller;
    setReadError("");
    if (showUser) addMessage({ kind: "user", role: "user", text: question });
    setQuestionText("");
    setReadingPending(true);

    try {
      const response = await askAboutWriting(poem, requestQuestion, { signal: controller.signal });
      addMessage({ kind: "reading", role: "assistant", question: requestQuestion, response, sourceTitle });
    } catch (error) {
      if (error.name !== "AbortError") {
        addMessage({ kind: "assistant", role: "assistant", error: true, text: `I couldn’t complete that reading. ${error.message}` });
      }
    } finally {
      if (readController.current === controller) {
        setReadingPending(false);
        readController.current = null;
      }
    }
  }

  async function handleAsk(event) {
    event.preventDefault();
    setReadError("");
    if (!activeDoc?.content?.trim()) {
      setReadError("Write or paste a text in the lab before asking a question.");
      return;
    }
    const value = questionText.trim();
    if (!value) {
      setReadError(comparison.mode === "choices" ? "Add an answer choice first." : "Write a precise structural question first.");
      return;
    }
    if (readingPending) return;

    if (comparison.mode === "question") {
      beginChoiceCollection(value, false);
      return;
    }
    if (comparison.mode === "choices") {
      addComparisonChoice(value);
      return;
    }

    const requestQuestion = buildQuestion(value, `lab_${Date.now()}`);
    if (requestQuestion.type === "noul" && /^(?:which|what|how)\b/i.test(value)) {
      beginChoiceCollection(value, true);
      return;
    }
    await askQuestion(value, requestQuestion);
  }

  useEffect(() => {
    resetConversation();
  }, [activeDoc?.id]);

  useEffect(() => {
    if (chatLog.current) chatLog.current.scrollTop = chatLog.current.scrollHeight;
  }, [messages, readingPending]);

  useEffect(() => () => {
    readController.current?.abort();
    proposalController.current?.abort();
  }, []);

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

  const formContent = {
    ask: {
      label: "Structural question",
      placeholder: "How many syllables are in line 1?",
      hint: "Ask a question, or use Compare answers for guided alternatives. Enter to send · Shift + Enter for a new line.",
    },
    question: {
      label: "Comparison question",
      placeholder: "Which rhyme scheme fits stanza 1?",
      hint: "Ask what you want to compare. Turco will ask for the alternatives next.",
    },
    choices: {
      label: "Add an answer choice",
      placeholder: "For example, ABAB",
      hint: "Add at least two alternatives, one at a time, then choose Compare these answers.",
    },
  }[comparison.mode];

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
          <Icon name="list-tree" size={14} /> Propose forms
        </button>
      </div>

      <div className="ws-log__scroll ws-turco__scroll">
        {mode === "read" ? (
          <div className="ws-turco__panel" id="turco-read-panel" role="tabpanel" aria-labelledby="turco-read-tab">
            <div className="ws-turco-intro">
              <p>Ask about syllables, stress, rhyme, repetition, or form in the current text.</p>
              <span>Source · {activeDoc?.title || "Untitled"} · {activeDoc?.content?.trim() ? `${activeDoc.content.trim().split(/\s+/).length} words` : "empty"}</span>
            </div>
            <div className="ws-turco-chat-log" ref={chatLog} role="log" aria-live="polite" aria-relevant="additions">
              {messages.map((message) => <ChatMessage key={message.id} message={message} />)}
              {readingPending && (
                <div className="ws-turco-chat-message ws-turco-chat-message--assistant" role="status">
                  <span className="ws-voice__spinner" /> Reading the structure of “{activeDoc?.title || "Untitled"}”…
                </div>
              )}
            </div>
            <div className="ws-turco-starters" aria-label="Question starters">
              {QUESTION_STARTERS.map((starter) => <button type="button" disabled={readingPending} key={starter.label} onClick={() => useStarter(starter)}>{starter.label}</button>)}
              <button type="button" disabled={readingPending} onClick={beginComparisonQuestion}>Compare answers</button>
              <button type="button" onClick={resetConversation}>Clear chat</button>
            </div>
            {comparison.mode === "choices" && (
              <div className="ws-turco-choice-builder">
                <span className="ws-turco-choice-label">Your alternatives</span>
                <div className="ws-turco-choice-list" aria-live="polite">
                  {comparison.labels.length === 0 && <span className="ws-turco-choice-empty">No alternatives added yet</span>}
                  {comparison.labels.map((label, index) => (
                    <span className="ws-turco-choice-chip" key={label}>
                      {label}
                      <button type="button" aria-label={`Remove ${label}`} onClick={() => setComparison((current) => ({ ...current, labels: current.labels.filter((_, itemIndex) => itemIndex !== index) }))}>×</button>
                    </span>
                  ))}
                </div>
                <div className="ws-turco-choice-actions">
                  <button className="ws-turco-choice-finish" type="button" disabled={readingPending || comparison.labels.length < 2} onClick={finishComparison}>Compare these answers</button>
                  <button className="ws-turco-choice-cancel" type="button" onClick={cancelComparison}>Cancel</button>
                </div>
              </div>
            )}
            <form className="ws-turco-question-form" onSubmit={handleAsk}>
              <label htmlFor="turco-question">{formContent.label}</label>
              <textarea
                id="turco-question"
                value={questionText}
                onChange={(event) => setQuestionText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
                    event.preventDefault();
                    event.currentTarget.form.requestSubmit();
                  }
                }}
                placeholder={formContent.placeholder}
                rows={3}
              />
              <p className="ws-turco-field-note">{formContent.hint}</p>
              {readError && <div className="ws-turco-error" role="alert">{readError}</div>}
              {readingPending ? (
                <Button variant="ghost" icon="x" onClick={cancelReading}>Cancel reading</Button>
              ) : (
                <Button variant="primary" icon={comparison.mode === "ask" ? "arrow-right" : "plus"} type="submit">
                  {comparison.mode === "question" ? "Continue" : comparison.mode === "choices" ? "Add" : "Ask Turco"}
                </Button>
              )}
            </form>
            <details className="ws-turco-guide">
              <summary>Working with structural forms</summary>
              <p>Forms can combine line counts, stanza lengths, syllables, stress, rhyme, and repetition. For complete custom specifications and form proposals, see the <a href="https://turco.appliedpoetics.org/docs" target="_blank" rel="noopener noreferrer">Turco API documentation</a>.</p>
            </details>
          </div>
        ) : (
          <div className="ws-turco__panel" id="turco-propose-panel" role="tabpanel" aria-labelledby="turco-propose-tab">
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
                <Button variant="primary" icon="list-tree" type="submit">Propose new forms</Button>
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
