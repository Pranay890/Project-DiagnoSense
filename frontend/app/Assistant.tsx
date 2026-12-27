"use client";
import { useState, useEffect, useRef } from "react";
import {
  ArrowUpRight,
  X,
  LoaderCircle,
  FileUp,
  Activity,
  Clock3,
  FileText,
  Stethoscope,
  MessagesSquare,
  ShieldCheck,
  ArrowRight,
  BookOpen,
  ChevronDown,
  RotateCcw,
} from "lucide-react";
import { url } from "./model";
export type Task = "report" | "symptoms" | "chat";
type Source = {
  source: string;
  text: string;
  url: string;
  date: string;
  kind: string;
};
type Reading = {
  name: string;
  value: string;
  unit: string;
  range: string;
  position: string;
};
type ResponseData = {
  status: string;
  steps: string[];
  labs: Reading[];
  sources: Source[];
  notes: { source_id: number; explanation: string; quote: string }[];
  checks: Record<string, string>;
  topics: string[];
};
type Turn = { prompt: string; context: string; result: ResponseData };
const tasks = {
  report: "Analyze a report",
  symptoms: "Explore symptoms",
  chat: "Ask DiagnoSense",
};
const examples = {
  report:
    "Hemoglobin 13.4 g/dL (12.0–16.0)\nHbA1c 5.3 % (4.0–5.6)\nTSH 2.1 mIU/L (0.4–4.0)",
  symptoms: "I’ve had a headache since yesterday.",
  chat: "What does hemoglobin measure?",
};
const statuses: Record<string, string> = {
  conflict:
    "The sources disagree. Review them with a clinician before drawing conclusions.",
  urgent: "Possible emergency",
  restricted: "Individual care requires a clinician",
  no_match:
    "I couldn’t find relevant evidence. Try naming a specific test or symptom, or enable live sources for more coverage.",
  provider_error: "Gemini is unavailable. Only retrieved material is shown.",
  invalid:
    "The generated answer failed the checks. Only retrieved material is shown.",
  abstained:
    "The sources didn’t support a generated answer. Review the available material below.",
  references: "Source material · No generated interpretation",
  generated: "Gemini · Check the cited passages",
};
function Evidence({
  entry,
  index,
  quote,
}: {
  entry: Source;
  index: number;
  quote?: string;
}) {
  const at = quote ? entry.text.indexOf(quote) : -1;
  const before = at < 0 ? entry.text : entry.text.slice(0, at);
  const after = quote && at >= 0 ? entry.text.slice(at + quote.length) : "";
  return (
    <details className="evidence">
      <summary>
        <BookOpen size={15} />
        <span>
          [{index}] {entry.kind === "Local" ? "Local summary" : entry.kind} ·{" "}
          {entry.source.replace("MedlinePlus summary | ", "")}
          {entry.date ? " · " + entry.date : ""}
        </span>
        <ChevronDown size={15} />
      </summary>
      <p>
        {before}
        {quote && <mark>{quote}</mark>}
        {after}
      </p>
      <a href={entry.url} target="_blank" rel="noreferrer">
        Open original <ArrowUpRight size={14} />
      </a>
    </details>
  );
}
function Answer({ item }: { item: Turn }) {
  const { result: r } = item;
  const extra = r.sources
    .map((s, i) => ({ ...s, id: i + 1 }))
    .filter((s) => !r.notes.some((n) => n.source_id === s.id));
  return (
    <article className={"answer " + r.status}>
      <p className="prompt">{item.prompt}</p>
      <h3>{statuses[r.status]}</h3>
      {r.status === "urgent" && (
        <>
          <strong>{r.steps[0]}</strong>
          <p>
            <a
              href="https://medlineplus.gov/ency/article/001927.htm"
              target="_blank"
              rel="noreferrer"
            >
              Emergency warning signs · MedlinePlus ↗
            </a>
          </p>
        </>
      )}
      {r.labs.length > 0 && (
        <div className="readings">
          {r.labs.map((lab, i) => (
            <div key={i}>
              <strong>{lab.name}</strong>
              <span>
                {lab.value} {lab.unit}
              </span>
              <small>
                {lab.position}
                {lab.range ? " · " + lab.range : ""}
              </small>
            </div>
          ))}
        </div>
      )}
      {r.notes.map((n, i) => (
        <div key={i} className="note">
          <p>{n.explanation}</p>
          <Evidence
            entry={r.sources[n.source_id - 1]}
            index={n.source_id}
            quote={n.quote}
          />
        </div>
      ))}
      {r.status !== "urgent" && r.steps.length > 0 && (
        <div className="steps">
          <b>Next steps</b>
          <ul>
            {r.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      )}
      {extra.length > 0 && (
        <details className="other" open={!r.notes.length}>
          <summary>
            Other retrieved material ({extra.length}) <ChevronDown size={16} />
          </summary>
          {extra.map((s) => (
            <Evidence key={s.id} entry={s} index={s.id} />
          ))}
        </details>
      )}
      {Object.keys(r.checks).length > 0 && (
        <details className="checks">
          <summary>
            How this answer was built <ChevronDown size={14} />
          </summary>
          <p>Topics · {r.topics.join(", ")}</p>
          <p>
            Sources are ranked by topic match and source type. Similar passages
            are filtered. Open a citation to compare the answer with its source.
          </p>
          <p>
            Search results ·{" "}
            {Object.entries(r.checks)
              .map(([k, v]) => k + " — " + v)
              .join(" · ")}
          </p>
        </details>
      )}
    </article>
  );
}

export default function Assistant({
  kind,
  sample,
  close,
}: {
  kind: Task;
  sample: boolean;
  close: () => void;
}) {
  const [message, setMessage] = useState(sample ? examples[kind] : ""),
    [turns, setTurns] = useState<Turn[]>([]);
  const [cloud, allow] = useState(false),
    [available, setAvailable] = useState(false),
    [live, search] = useState(false);
  const [busy, setBusy] = useState(""),
    [error, setError] = useState(""),
    [context, remember] = useState(true);
  const [duration, setDuration] = useState(""),
    [severity, setSeverity] = useState(""),
    [review, setReview] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    content = useRef<HTMLDivElement>(null),
    abort = useRef<AbortController | null>(null);
  const mode = turns.length ? "chat" : kind;
  const Icon = {
    report: FileText,
    symptoms: Stethoscope,
    chat: MessagesSquare,
  }[mode];
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const controller = new AbortController();
    fetch(url("assistant/options"), {
      signal: controller.signal,
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((x) => setAvailable(x.cloud))
      .catch(() => {});
    return () => {
      controller.abort();
      abort.current?.abort();
      document.body.style.overflow = previous;
      el.close();
    };
  }, []);
  function reset() {
    setTurns([]);
    setMessage("");
    remember(true);
    setReview(false);
    setDuration("");
    setSeverity("");
    setError("");
  }
  async function run(file?: File) {
    if (busy) return;
    const input = message.trim();
    if (!file && !input) return;
    if (file && file.size > 5242880) {
      setError("Choose a file up to 5 MB.");
      return;
    }
    const current = new AbortController();
    abort.current = current;
    setBusy(
      file
        ? "Reading file…"
        : live
          ? "Searching the library and online sources…"
          : "Preparing your answer…",
    );
    setError("");
    try {
      const history = context ? turns.slice(-4).map((t) => t.context) : [];
      const text =
        mode === "symptoms"
          ? [input, duration, severity].filter(Boolean).join("\n")
          : input;
      const form = new FormData();
      if (file) {
        form.set("file", file);
        form.set("cloud", String(cloud));
      }
      const response = await fetch(
        url("assistant/" + (file ? "extract" : "ask")),
        {
          method: "POST",
          headers: file ? {} : { "Content-Type": "application/json" },
          body: file
            ? form
            : JSON.stringify({ kind: mode, text, live, cloud, history }),
          signal: AbortSignal.any([
            current.signal,
            AbortSignal.timeout(120000),
          ]),
        },
      );
      const data = await response.json();
      if (!response.ok)
        throw Error(data.detail || "Unable to read that input.");
      if (file) {
        setMessage(data.text);
        setReview(true);
        return;
      }
      const result = data as ResponseData;
      const memory =
        mode === "report"
          ? "Report topics: " + result.topics.join(", ")
          : text.slice(0, 800);
      const mayScroll =
        !turns.length ||
        !content.current ||
        content.current.scrollHeight -
          content.current.scrollTop -
          content.current.clientHeight <
          90;
      setTurns((old) => [
        ...old,
        {
          result,
          prompt:
            mode === "report"
              ? "Report · " + (result.topics.join(", ") || "Submitted text")
              : input,
          context: memory,
        },
      ]);
      setMessage("");
      setReview(false);
      requestAnimationFrame(() => {
        if (mayScroll || result.status === "urgent")
          content.current?.lastElementChild?.scrollIntoView({ block: "start" });
      });
    } catch (e) {
      if (!current.signal.aborted)
        setError(
          e instanceof TypeError
            ? "Assistant unavailable. Check the local API and retry."
            : (e as Error).message,
        );
    } finally {
      setBusy("");
      abort.current = null;
    }
  }
  return (
    <dialog
      ref={dialog}
      className="assistant"
      aria-labelledby="heading"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className={turns.length ? "window results" : "window"}>
        <div className="bar">
          <span className="mode-icon">
            <Icon size={24} />
          </span>
          <h2 id="heading">{turns.length ? "DiagnoSense" : tasks[kind]}</h2>
          {!!turns.length && (
            <button className="reset" disabled={!!busy} onClick={reset}>
              <RotateCcw size={14} />
              Start over
            </button>
          )}
          <button
            className="close"
            aria-label="Close assistant"
            onClick={close}
          >
            <X />
          </button>
        </div>
        <div className="conversation" ref={content} aria-live="polite">
          {!turns.length && (
            <div className="intro">
              <p>
                {mode === "report"
                  ? "Attach a report or paste results below. Check each value, unit and range before analysis."
                  : mode === "symptoms"
                    ? "What are you experiencing? Include the timing and anything else that has changed."
                    : "Ask about a symptom or lab test. Try a specific term such as TSH, headache or glucose."}
              </p>
              <small>
                <ShieldCheck size={16} />
                <span>
                  Educational demo. Use fictional data only. For possible
                  emergencies, contact local emergency services immediately.
                </span>
              </small>
            </div>
          )}
          {turns.map((t, i) => (
            <Answer key={i} item={t} />
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run();
          }}
        >
          {mode === "report" && !review && (
            <label className="upload">
              <FileUp size={25} />
              <span>
                Drop a report or <strong>browse files</strong>
                <small>Text PDF, JPEG or PNG · Up to 5 MB</small>
              </span>
              <input
                aria-label="Attach file"
                type="file"
                disabled={!!busy}
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void run(file);
                  e.target.value = "";
                }}
              />
            </label>
          )}
          {review && (
            <p className="review" role="status">
              Review and correct the extracted text before you continue.
              <button type="button" disabled={!!busy} onClick={reset}>
                Start over
              </button>
            </p>
          )}
          {turns.length > 0 && (
            <label>
              <input
                type="checkbox"
                checked={context}
                onChange={(e) => remember(e.target.checked)}
              />{" "}
              Include prior questions and report topics
            </label>
          )}
          <textarea
            aria-label="Your input"
            readOnly={!!busy}
            placeholder={
              turns.length ? "Ask a follow-up question…" : examples[mode]
            }
            maxLength={mode === "report" ? 24000 : 2100}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={turns.length ? 2 : mode === "report" && review ? 5 : 3}
          />
          {mode === "symptoms" && (
            <div className="sym-fields">
              <label>
                <Clock3 size={17} />
                <input
                  aria-label="Duration"
                  placeholder="How long? (optional)"
                  value={duration}
                  maxLength={80}
                  onChange={(e) => setDuration(e.target.value)}
                />
              </label>
              <label>
                <Activity size={17} />
                <select
                  aria-label="Severity"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value)}
                >
                  <option value="">Severity (optional)</option>
                  <option>Mild</option>
                  <option>Moderate</option>
                  <option>Severe</option>
                </select>
              </label>
            </div>
          )}
          <div className="consents">
            <label>
              <input
                type="checkbox"
                checked={live}
                disabled={!!busy}
                onChange={(e) => search(e.target.checked)}
              />
              Live sources
            </label>
            <label>
              <input
                type="checkbox"
                checked={cloud}
                disabled={!available || !!busy}
                onChange={(e) => allow(e.target.checked)}
              />
              {available ? "Use Gemini" : "Gemini unavailable"}
            </label>
          </div>
          <small>
            {live
              ? "Search providers receive medical topic names. "
              : "Local library only. "}
            {cloud
              ? "Gemini receives submitted text, included context, evidence and any image you upload."
              : mode === "report"
                ? "Gemini is off. Image transcription requires it."
                : "Gemini is off."}
          </small>
          {error && (
            <p className="issue" role="alert">
              {error}
            </p>
          )}
          <div className="actions">
            {busy ? (
              <>
                <span role="status">
                  <LoaderCircle size={17} />
                  {busy}
                </span>
                <button type="button" onClick={() => abort.current?.abort()}>
                  Cancel
                </button>
              </>
            ) : (
              <>
                {!turns.length && !message && (
                  <button
                    type="button"
                    onClick={() => setMessage(examples[mode])}
                  >
                    Use example
                  </button>
                )}
                <button
                  className="solid"
                  disabled={!message.trim()}
                  type="submit"
                >
                  {review
                    ? "Confirm and analyze"
                    : mode === "report"
                      ? "Analyze"
                      : mode === "symptoms"
                        ? "Explore"
                        : "Ask"}
                  <ArrowRight size={17} />
                </button>
              </>
            )}
          </div>
        </form>
      </div>
    </dialog>
  );
}
