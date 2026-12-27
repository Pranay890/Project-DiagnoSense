# DiagnoSense

**Explore lab reports, symptoms and health questions with inspectable sources.**

![DiagnoSense homepage with the animated chrome heart](docs/screenshots/heart.png)

Open the personal assistant to try a fictional report, describe symptoms or ask a question. Local answers use a curated MedlinePlus summary library. Enable **Live sources** to search public health guidance and PubMed, and **Use Gemini** for generated explanations with linked citations and a second entailment check.

See [the assistant guide](docs/assistant.md) for the data flow, provider coverage, animation details, privacy controls and limitations.

> [!IMPORTANT]
> **Use synthetic data only.** This educational project has no clinical validation. It cannot diagnose conditions, assess emergencies or recommend treatment.

## What you can do

| Workflow | What DiagnoSense does |
| --- | --- |
| Analyze reports | Accepts pasted text, selectable-text PDFs (up to 20 pages), and JPEG or PNG images (with Gemini enabled). Extracts labelled values, units, printed ranges and arithmetic range comparisons for nine common lab tests. |
| Explore symptoms | Lets you describe symptoms, duration and severity, flags urgent phrases for immediate emergency guidance, and retrieves supporting sources. |
| Ask AI with context | Keeps recent session turns (up to four) in browser memory so follow-up questions work naturally. Toggle context off or start over at any time. |
| Live evidence search | Optionally queries predefined medical topic names across MedlinePlus, PubMed, WHO, NHS and Cleveland Clinic. Private text and identifiers never leave in search URLs. |
| Verify every claim | Optional Gemini drafts require numbered citations and verbatim quotes of at least 24 characters, followed by a second model pass checking entailment and source conflicts. |

## Screenshots

![DiagnoSense feature preview stage](docs/screenshots/features.png)

![DiagnoSense assistant showing cited evidence](docs/screenshots/assistant.png)

## Quick start

Tested on Windows with Python 3.11, Node.js 24, npm 11 and Git. Chrome is required for the automated browser test. Local search works without a Gemini API key.

```powershell
git clone https://github.com/Pranay890/Project-DiagnoSense.git DiagnoSense
Set-Location DiagnoSense
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\run.cmd
```

Open [DiagnoSense](http://127.0.0.1:8000/) or [interactive API docs](http://127.0.0.1:8000/docs). The launcher builds the Next.js export if missing, then starts FastAPI on loopback. Stop it with **Ctrl+C**.

<details>
<summary><strong>Enable Gemini for image transcription and cited explanations</strong></summary>

Copy the blank template once:

```powershell
if (-not (Test-Path -LiteralPath .env)) { Copy-Item .env.example .env }
```

Edit `.env` locally to set `GOOGLE_API_KEY` and optionally `GEMINI_MODEL`. Run `.\.venv\Scripts\python.exe check_models.py` to list models available to your account. Restart the server and turn on **Use Gemini** inside the assistant.

</details>

<details>
<summary><strong>Run the frontend in development mode</strong></summary>

Keep FastAPI running on port 8000. In a second PowerShell window:

```powershell
Set-Location frontend
npm ci
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). After editing the frontend, run `npm run build` and `npm run check` to update the static export served by FastAPI.

</details>

<details>
<summary><strong>Deploy the frontend on Vercel</strong></summary>

Import this repository into Vercel and set **Root Directory** to `frontend`. Vercel automatically runs `npm run build` (`next build --webpack`) and serves the static export (`output: 'export'`).

Because Vercel does not run the Python FastAPI + FAISS + SentenceTransformer backend (`api.py`), deploy the backend separately (e.g., Render, Railway, Fly.io or Hugging Face Spaces), set `NEXT_PUBLIC_API_URL` in Vercel's Environment Variables to that backend URL, and add your Vercel domain to `CORS` and `TrustedHostMiddleware` in `api.py`.

</details>

## Architecture

- **Frontend (`frontend/`):** Next.js static export (`output: 'export'`), React 19, TypeScript, Lenis smooth scroll, Lucide icons, self-hosted Barlow Condensed and Inter fonts, and a custom WebGL heart shader (`Heart.tsx` + `heart.bin` + `heart.webp` fallback).
- **Backend (`api.py`, `assistant_api.py`, `research.py`):** FastAPI server handling safety guardrails, PDF/image text extraction, lab measurement parsing (`labs.py`), local hybrid RAG retrieval (`rag/`), allowlisted live source search, and two-pass Gemini citation verification.
- See [ARCHITECTURE.md](ARCHITECTURE.md) and [docs/assistant.md](docs/assistant.md) for full details.

## Verification

```powershell
.\.venv\Scripts\python.exe -m unittest test_rag.py test_assistant.py -v
Set-Location frontend; npm run build; npm run check; Set-Location ..
.\.venv\Scripts\python.exe browser_test.py
```

## License

MIT License — see [LICENSE](LICENSE).
