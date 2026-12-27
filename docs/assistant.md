# DiagnoSense | Personal assistant

The public interface runs on the local FastAPI service and is statically exported from Next.js (`frontend/out`). Personal assistant requests are processed transiently in memory with no database storage.

## Try it with fictional data

1. Open **Analyze a report**, choose **Use example** and submit. For an upload, inspect the editable transcription and correct the measurements first. The text reader accepts selectable PDFs up to 20 pages. Scans require a JPEG or PNG and Gemini permission. Limit files to 5 MB and reports to 24,000 characters.
2. Expand a cited passage. Local passages are paraphrases with an original link. Range labels are arithmetic comparisons against a supported numeric interval printed in the input. Verify all values, units and ranges. Missing or ambiguous information can cause omissions or incorrect parsing.
3. Leave prior context enabled and ask “What does it measure?” after a single test. Uncheck the context option to omit earlier turns. Start over or close the dialog to clear the personal conversation.
4. Try **Symptoms** with a fictional headache, duration and severity. Turn on **Live sources** to search public information. Turn on **Use Gemini** separately for generated explanations. Ask explicitly about research to include relevant PubMed abstracts in the model context.

## Data flow

~~~mermaid
flowchart TD
    R["Report"] --> E["PDF text or opt-in image transcription"]
    E --> V["Review and correct"]
    V --> P["Personal FastAPI endpoint"]
    S["Symptoms and timing"] --> P
    C["Chat and optional recent context"] --> P
    P --> G{"Safety and topic checks"}
    G -->|Flagged| H["Emergency message or referral"]
    G -->|Supported| T["Research orchestrator"]
    T --> L["Local MiniLM, FAISS and BM25"]
    T -->|Live enabled| W["MedlinePlus search and selected health pages"]
    T -->|Live enabled| U["WHO and NHS guidance"]
    T -->|Live enabled| B["PubMed reviews"]
    L --> A["Relevance, deduplication and ranking"]
    U --> A
    B --> A
    W --> A
    A -->|Gemini enabled| D["Structured draft"]
    D --> F["ID, quote and language checks"]
    F --> J["Second model pass for support and conflicts"]
    J -->|Pass| Y["Cited response and next steps"]
    J -->|Reject| X["Show limitations and source material"]
    A -->|Local or insufficient evidence| X
~~~

- **GET /api/assistant/options** exposes the configured model name and key availability only.
- **POST /api/assistant/extract** extracts a single multipart file for correction. It never submits an answer. The server sends an image to Gemini for transcription only with cloud permission.
- **POST /api/assistant/ask** takes `kind`, `text`, optional `history` and the `live` and `cloud` switches. The browser retains up to four recent user inputs for context, limited to 800 characters each. It represents a previous report by its topics. Closing clears the in-memory conversation. Stopping a request in the browser cannot recall a request already sent to an external provider.
- Local retrieval uses a dedicated in-memory index of curated MedlinePlus summaries (`Data/lab_notes.json` and `Data/personal_notes.json`).
- Live search uses an English topic catalog (`research.py`). Only predefined terms leave for lookup. MedlinePlus search uses up to three topics; each other provider uses the first applicable topic. Public responses may be cached in memory for the current hour. This is a bounded search with no arbitrary URL fetching.
- The backend uses [MedlinePlus](https://medlineplus.gov/about/developers/webservices/), [PubMed](https://pubmed.ncbi.nlm.nih.gov/), [WHO](https://www.who.int/news-room/fact-sheets), [NHS](https://www.nhs.uk/symptoms/) and selected [Cleveland Clinic](https://my.clevelandclinic.org/health) pages. Research results can concern narrower populations. Source availability, search relevance and page structure can change.
- Gemini receives submitted text, the included context and selected passages. A second evaluation sends claims and evidence without resending the case. A generation can use two model calls in addition to optional transcription. Quotas and provider policies apply. Errors or rejected drafts leave evidence available for inspection.
- Warnings use a limited English pattern list informed by [MedlinePlus emergency information](https://medlineplus.gov/ency/article/001927.htm). This can miss emergencies and can flag negated or hypothetical phrases. Neither the model review nor exact-quote matching establishes correctness. This educational demonstration has no clinical validation. Use fictional data only.

## Graphics

The homepage uses a locally packaged WebGL mesh derived from [Mint's anatomical human heart](https://mint.gg/free-3d-models/anatomical-human-heart), released under CC0. The converter welds vertices and adds illustrative coronary branches. The vertex shader animates lower chambers and responds to scrolling. The fragment shader models studio reflections. A compressed static WebP fallback (`frontend/public/heart.webp`) is used for reduced motion or WebGL failure. Shader compilation is deferred by one animation frame after mesh load so the hero paints smoothly.

To reproduce the mesh, download the original GLB from Mint and run `node frontend/prepare-heart.cjs path-to-original.glb` from the project root. Fontsource supplies self-hosted Barlow Condensed and Inter.

## Verification

Run `.\.venv\Scripts\python.exe -m unittest test_rag.py test_assistant.py -v`, then `npm run build` and `npm run check` in `frontend/`. From the repository root run `.\.venv\Scripts\python.exe browser_test.py` with Chrome installed. The browser tests disable real Gemini requests.
