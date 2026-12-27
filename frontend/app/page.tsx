"use client";
import "@fontsource-variable/inter";
import "@fontsource/barlow-condensed/latin-300.css";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import "./home.css";
import "./assistant.css";
import { useState, useEffect, lazy, Suspense } from "react";
import {
  Plus,
  ArrowUpRight,
  ArrowRight,
  ChevronDown,
  Menu,
  X,
  FileText,
  MessagesSquare,
  Stethoscope,
  BookOpen,
  Globe2,
  Hospital,
  Microscope,
  ShieldCheck,
} from "lucide-react";
import Heart from "./Heart";
import type { Task } from "./Assistant";
const Assistant = lazy(() => import("./Assistant"));

const modes = ["Reports", "Symptoms", "Ask AI"] as const;
const icon = [FileText, Stethoscope, MessagesSquare];
const sample = [
  [
    "Hemoglobin",
    "13.4 g/dL",
    "12.0–16.0",
    "Hemoglobin is a protein in red blood cells that carries oxygen. This example falls inside the range printed on this report.",
    "Complete blood count",
    "complete-blood-count-cbc",
  ],
  [
    "HbA1c",
    "5.3%",
    "4.0–5.6",
    "A1C gives a picture of average blood glucose over roughly two to three months. The printed range belongs to this sample lab.",
    "Hemoglobin A1C",
    "hemoglobin-a1c-hba1c-test",
  ],
  [
    "TSH",
    "2.1 mIU/L",
    "0.4–4.0",
    "TSH helps clinicians check thyroid function. The number on its own cannot tell you what caused a change.",
    "Thyroid function",
    "tsh-thyroid-stimulating-hormone-test",
  ],
];
const sources = [
  [
    "MedlinePlus",
    "Lab tests and health topics",
    "The local library contains short summaries linked to the original pages. Live search can retrieve additional patient information.",
    "https://medlineplus.gov/",
  ],
  [
    "World Health Organization",
    "Public health guidance",
    "For covered topics, the assistant checks WHO fact sheets and shows the relevant passage when available.",
    "https://www.who.int/news-room/fact-sheets",
  ],
  [
    "NHS",
    "Symptom information",
    "Selected NHS pages offer patient information. Local services and emergency numbers vary by country.",
    "https://www.nhs.uk/symptoms/",
  ],
  [
    "Cleveland Clinic",
    "Patient education",
    "Selected health library articles provide context on common symptoms. Open the linked passage to see what was used.",
    "https://my.clevelandclinic.org/health",
  ],
  [
    "PubMed",
    "Published medical research",
    "Searches for relevant review articles. A study may apply to a particular population. Indexing does not imply endorsement.",
    "https://pubmed.ncbi.nlm.nih.gov/",
  ],
];
const questions = [
  [
    "Can I use my own report?",
    "Use fictional data only in this local demonstration. You can paste text or upload a text PDF, JPEG or PNG. Confirm the extracted text, units and ranges before analyzing. A scanned PDF needs to be exported as an image.",
  ],
  [
    "Where does my information go?",
    "The personal assistant processes files in memory and does not save them to a database. Live search sends predefined medical topics to external research providers. Enabling Gemini sends your submitted text, included context and evidence to Google. Image transcription sends the image too. Provider retention terms apply.",
  ],
  [
    "What happens if there isn’t enough evidence?",
    "You’ll see when a search fails or a source is missing. An answer that fails citation checks is withheld. You can inspect the retrieved passages and bring your questions to a clinician.",
  ],
  [
    "Can DiagnoSense diagnose me?",
    "No. This educational demo can make health information easier to read. It cannot diagnose, prescribe or assess emergencies. For a possible emergency, contact your local emergency service immediately.",
  ],
];
function Brand() {
  return (
    <a className="brand" href="#top">
      <Plus strokeWidth={3} />
      DiagnoSense
    </a>
  );
}
const sourceIcons = [BookOpen, Globe2, Stethoscope, Hospital, Microscope];
function Info({ items }: { items: string[][] }) {
  return (
    <div className="info-list">
      {items.map(([title, description, info, href], i) => {
        const Icon = sourceIcons[i];
        return (
          <details key={title}>
            <summary>
              {info && <Icon size={21} />} <span>{title}</span>
              {info && <small>{description}</small>}
              <ChevronDown size={18} />
            </summary>
            <div>
              {info || description}{" "}
              {href && (
                <a href={href} target="_blank" rel="noreferrer">
                  Visit source <ArrowUpRight size={14} />
                </a>
              )}
            </div>
          </details>
        );
      })}
    </div>
  );
}
function Globe() {
  return (
    <svg className="globe" viewBox="0 0 340 242" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="atmosphere" cx=".34" cy=".32" r=".71">
          <stop stopColor="#ff9c55" stopOpacity=".34" />
          <stop offset=".73" stopColor="#f24c00" stopOpacity=".05" />
          <stop offset="1" stopColor="#ff8136" stopOpacity=".6" />
        </radialGradient>
        <pattern id="points" width="5" height="5" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r=".95" fill="#ffad72" />
        </pattern>
      </defs>
      <g
        transform="translate(162 121) rotate(16)"
        stroke="#ff965d"
        strokeWidth=".65"
      >
        <circle r="102" fill="url(#atmosphere)" />
        <g opacity=".52">
          {[23, 45, 65, 82, 95].map((r) => (
            <ellipse key={r} rx={r} ry="102" />
          ))}
          {[-86, -64, -34, 0, 34, 64, 86].map((y) => (
            <ellipse
              key={y}
              cy={y}
              rx={Math.sqrt(10404 - y * y)}
              ry={10 * (1 - Math.abs(y) / 104)}
            />
          ))}
        </g>
        <path
          fill="url(#points)"
          stroke="none"
          d="M-95 -28L-78 -60 -48 -82 -10 -65 -28 -56 -13 -39 -40 -22 -45 -1 -26 8 -10 0 12 13 -2 44 -15 75 -28 85 -32 47 -49 28 -47 12 -66 -8 -76 -32ZM1 -79L32 -88 45 -73 29 -51 22 -33 8 -61ZM45 -40L77 -54 93 -32 82 -19 58 -25 49 -10 68 -9 90 17 77 55 62 64 58 32 31 22 30 1 45 -12 38 -28Z"
        />
      </g>
      <g transform="translate(162 121) rotate(-19)">
        <ellipse rx="161" ry="38" stroke="#ff955b" strokeOpacity=".56" />
        <ellipse
          className="satellite"
          rx="161"
          ry="38"
          pathLength="100"
          stroke="#fff3df"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray=".28 36 .28 63.44"
        />
      </g>
      <path
        d="M92 62Q150 0 225 105Q183 67 128 143Q131 93 92 62"
        stroke="#ffbc86"
        strokeWidth=".9"
      />
      {[
        [92, 62],
        [225, 105],
        [128, 143],
      ].map(([x, y]) => (
        <circle
          key={x}
          cx={x}
          cy={y}
          r="4"
          stroke="#ff6200"
          fill="white"
          strokeWidth="2"
        />
      ))}
    </svg>
  );
}
function Example({ open }: { open: (task: Task, sample?: boolean) => void }) {
  const [mode, set] = useState(0),
    [row, choose] = useState(0);
  const [test, value, , description, title, path] = sample[row];
  return (
    <section id="features" className="feature wrap">
      <div className="feature-head">
        <div>
          <h2>What DiagnoSense can do</h2>
          <p>Explore a fictional example, then try the assistant.</p>
        </div>
        <div className="switch" role="group" aria-label="Preview a feature">
          {modes.map((m, i) => {
            const Icon = icon[i];
            return (
              <button key={m} aria-pressed={i === mode} onClick={() => set(i)}>
                <Icon size={17} />
                {m}
              </button>
            );
          })}
          <i style={{ transform: "translateX(" + 100 * mode + "%)" }} />
        </div>
      </div>
      <div className="stage">
        <div className="example" key={mode}>
          <div className="paper">
            {mode === 0 ? (
              <>
                <div className="stamp">
                  <FileText size={17} />
                  Sample lab report
                </div>
                <div className="sample-line labels">
                  <span>Test</span>
                  <span>Result</span>
                  <span>Range</span>
                </div>
                {sample.map(([name, v, range], i) => (
                  <button
                    className="sample-line"
                    key={name}
                    aria-pressed={row === i}
                    onClick={() => choose(i)}
                  >
                    <strong>{name}</strong>
                    <span>{v}</span>
                    <span>{range}</span>
                  </button>
                ))}
              </>
            ) : (
              <>
                <div className="stamp">
                  {mode === 1 ? (
                    <Stethoscope size={17} />
                  ) : (
                    <MessagesSquare size={17} />
                  )}
                  Sample conversation
                </div>
                <p className="bubble">
                  {mode === 1
                    ? "I’ve had a headache since yesterday."
                    : "What does this test measure?"}
                </p>
                <p className="reply">
                  {mode === 1
                    ? "How intense is the pain, and did it come on suddenly or gradually?"
                    : "Your sample includes hemoglobin, HbA1c and TSH. Which result would you like to explore?"}
                </p>
              </>
            )}
          </div>
          <div className="sample-copy" key={row}>
            <h3>
              {mode === 0
                ? test + " · " + value
                : mode === 1
                  ? "Describe what changed"
                  : "Continue from a report"}
            </h3>
            <p>
              {mode === 1
                ? "Describe the timing, severity and any other symptoms. Get questions to discuss with a clinician and see where the information comes from."
                : mode === 2
                  ? "Keep the report in context or start fresh. Ask what a term means and open the supporting source alongside the answer."
                  : description}
            </p>
            {mode === 0 && (
              <details>
                <summary>
                  <BookOpen size={15} />
                  MedlinePlus · {title}
                  <ChevronDown size={15} />
                </summary>
                <p>
                  Local summary based on{" "}
                  <a
                    href={"https://medlineplus.gov/lab-tests/" + path + "/"}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {title} ↗
                  </a>
                  . Ask your clinician which range applies to you.
                </p>
              </details>
            )}
            <button
              className="solid"
              onClick={() =>
                open((["report", "symptoms", "chat"] as const)[mode], true)
              }
            >
              Try a sample <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const [task, setTask] = useState<{ kind: Task; sample: boolean } | null>(
    null,
  );
  const [menu, toggle] = useState(false),
    [compact, setCompact] = useState(false),
    [active, setActive] = useState("");

  function open(kind: Task, sample = false) {
    toggle(false);
    setTask({ kind, sample });
  }
  useEffect(() => {
    if (task) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let scroll: Lenis | undefined;
    function sync() {
      scroll?.destroy();
      scroll = reduced.matches
        ? undefined
        : new Lenis({
            autoRaf: true,
            lerp: 0.125,
            anchors: true,
            syncTouch: false,
          });
    }
    sync();
    reduced.addEventListener("change", sync);
    return () => {
      reduced.removeEventListener("change", sync);
      scroll?.destroy();
    };
  }, [task]);
  useEffect(() => {
    const hero = document.getElementById("top")!;
    const appear = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) {
            entry.target.classList.add("reveal");
            appear.unobserve(entry.target);
          }
      },
      { threshold: 0.08 },
    );
    document
      .querySelectorAll(".stage, .info")
      .forEach((el) => appear.observe(el));
    const sections = ["features", "sources", "faq"].map((id) =>
      document.getElementById(id)!,
    );
    let threshold = 0,
      offsets: number[] = [];
    let current = "",
      condensed = false;
    function update() {
      const y = scrollY;
      const next = y > threshold;
      if (next !== condensed) {
        condensed = next;
        setCompact(next);
      }
      let section = "";
      offsets.forEach((top, i) => {
        if (y >= top - 150) section = sections[i].id;
      });
      if (section !== current) {
        current = section;
        setActive(current);
      }
    }
    function measure() {
      threshold = hero.offsetHeight * 0.54;
      offsets = sections.map((el) => {
        let top = 0;
        for (
          let parent: HTMLElement | null = el;
          parent;
          parent = parent.offsetParent as HTMLElement | null
        )
          top += parent.offsetTop;
        return top;
      });
      update();
    }
    function close(e: KeyboardEvent) {
      if (e.key === "Escape") toggle(false);
    }
    const sizes = new ResizeObserver(measure);
    [hero, ...sections].forEach((el) => sizes.observe(el));
    measure();
    addEventListener("scroll", update, { passive: true });
    addEventListener("keydown", close);
    return () => {
      appear.disconnect();
      removeEventListener("scroll", update);
      sizes.disconnect();
      removeEventListener("keydown", close);
    };
  }, []);
  return (
    <main className="sense">
      <header
        className={
          "navigation" + (compact ? " compact" : "") + (menu ? " expanded" : "")
        }
      >
        <div>
          <Brand />
          <nav id="links" onClick={() => toggle(false)}>
            <button onClick={() => open("report")}>Reports</button>
            <button onClick={() => open("symptoms")}>Symptoms</button>
            <button onClick={() => open("chat")}>Ask AI</button>
            {compact && (
              <a
                aria-current={active === "features" ? "location" : undefined}
                href="#features"
              >
                Features
              </a>
            )}
            <a
              aria-current={active === "sources" ? "location" : undefined}
              href="#sources"
            >
              Our sources
            </a>
            {compact && (
              <a
                aria-current={active === "faq" ? "location" : undefined}
                href="#faq"
              >
                FAQ
              </a>
            )}
          </nav>
          <a
            className="login"
            href="#faq"
            onClick={(e) => {
              e.preventDefault();
              open("chat");
            }}
          >
            Ask AI <ArrowUpRight size={17} />
          </a>
          <button
            className="burger"
            aria-label="Menu"
            aria-controls="links"
            aria-expanded={menu}
            onClick={() => toggle(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <section className="hero" id="top">
        <div className="marks" aria-hidden="true">
          <Plus />
          <Plus />
          <Plus />
          <Plus />
        </div>
        <h1 aria-label="Curiosity meets clarity">
          <span>Curiosity</span>
          <i>meets</i>
          <span>Clarity</span>
        </h1>
        <div className="orbit" aria-hidden="true" />
        <Heart />
        <div className="hero-bottom">
          <div>
            <p>Understand your reports.</p>
            <button className="solid" onClick={() => open("report")}>
              <FileText size={19} /> Analyze a report <ArrowUpRight size={18} />
            </button>
          </div>
          <svg
            className="pulse"
            viewBox="0 0 600 72"
            fill="none"
            aria-hidden="true"
          >
            <path
              id="beat"
              pathLength="100"
              d="M0 38H212 Q219 38 225 32 T239 38H265L276 46 289 3 303 68 316 26 327 38H352 Q365 15 379 38H600"
            />
            <use href="#beat" />
          </svg>
          <div>
            <p>Explore your symptoms.</p>
            <button className="solid" onClick={() => open("symptoms")}>
              <Stethoscope size={19} /> Check symptoms{" "}
              <ArrowUpRight size={18} />
            </button>
          </div>
        </div>
        <a className="discover" href="#features">
          Explore features <ChevronDown size={16} />
        </a>
      </section>
      <div className="journey">
        <Example open={open} />
        <div className="research">
          <section id="sources" className="info wrap">
            <div>
              <h2>Sources and evidence</h2>
              <p>
                See what supports each answer, from local summaries to published
                reviews.
              </p>
              <Globe />
            </div>
            <Info items={sources} />
          </section>
        </div>
        <section id="faq" className="info wrap">
          <div>
            <ShieldCheck className="shield" size={42} />
            <h2>Privacy and limits</h2>
            <p>What to know before you start.</p>
          </div>
          <Info items={questions} />
        </section>
        <footer className="wrap">
          <Brand />
          <span>Educational demo · Fictional data only</span>
          <button onClick={() => open("report")}>Reports</button>
          <button onClick={() => open("symptoms")}>Symptoms</button>
          <button onClick={() => open("chat")}>Ask AI</button>
          <a href="#sources">Sources</a>
        </footer>
      </div>
      {task && (
        <Suspense
          fallback={
            <div className="waiting" role="status">
              Opening assistant…
            </div>
          }
        >
          <Assistant
            kind={task.kind}
            sample={task.sample}
            close={() => setTask(null)}
          />
        </Suspense>
      )}
    </main>
  );
}
