# DiagnoSense Architecture

DiagnoSense is a transient, evidence-backed personal health information assistant built with a static Next.js frontend and a FastAPI backend.

## Components

| Layer | Files | Responsibility |
| --- | --- | --- |
| Landing & motion UI | `frontend/app/page.tsx`, `Heart.tsx`, `home.css` | Hero experience with deferred WebGL chrome heart shader, WebP fallback, interactive feature preview, source disclosures and privacy FAQ. |
| Assistant UI | `frontend/app/Assistant.tsx`, `assistant.css`, `model.ts` | Modal workflow for report uploads, symptom exploration and follow-up Q&A with explicit **Live sources** and **Use Gemini** toggles. Supports `NEXT_PUBLIC_API_URL` for split static/backend deployment (e.g., Vercel). |
| API & security | `api.py`, `assistant_api.py` | FastAPI endpoints (`/api/assistant/options`, `/api/assistant/extract`, `/api/assistant/ask`), CORS/TrustedHost/upload-size limits, `no-store` caching, emergency/restricted guardrails and two-pass citation validation. |
| Lab parser | `labs.py` | Extracts labelled numeric values, units and printed ranges for hemoglobin, HbA1c, TSH, WBC, RBC, platelets, hematocrit, fasting glucose and glucose. |
| Retrieval & research | `rag/`, `research.py`, `Data/` | Local MiniLM + FAISS + BM25 hybrid retrieval over curated MedlinePlus summaries (`lab_notes.json`, `personal_notes.json`), plus allowlisted live search across MedlinePlus, PubMed, WHO, NHS and Cleveland Clinic. |
| Document parsing | `utils/pdf_utils.py`, `utils/ocr.py` | Selectable-text PDF extraction via `pypdf` (up to 20 pages, 5 MB) and opt-in Gemini transcription for JPEG/PNG images. |

## Safety & Verification

- **No persistent patient storage:** All inputs stay in memory for the current request/session. Closing the assistant dialog clears conversation history.
- **Topic-only live search:** `research.py` maps input text against a fixed catalog of medical topic names; raw text, lab values and identifiers are never placed in external search URLs.
- **Two-pass Gemini grounding:** When Gemini is enabled, every draft note must reference a valid `source_id` and include a verbatim quote (`>= 24` chars) present in the cited passage, pass unsafe-claim regex checks, and survive a second entailment/conflict-check call that does not receive the original case text.
- **Local fallback:** Any provider error, invalid citation, or abstention falls back to showing the retrieved source passages without generated interpretation.

See [docs/assistant.md](docs/assistant.md) for the end-to-end data flow diagram and verification commands.
