"""Personal assistant API and production Next.js export, served on the same origin."""

import json
import os
from dataclasses import asdict
from functools import lru_cache
from threading import RLock

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.cors import CORSMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware

import assistant_api
import backend
from rag.indexer import DATA, ROOT, Passage, Store, encode


def _csv_env(name: str, defaults: list[str]) -> list[str]:
    extra = [item.strip().rstrip("/") for item in os.getenv(name, "").split(",") if item.strip()]
    return list(dict.fromkeys([*defaults, *extra]))


ALLOWED_HOSTS = _csv_env("ALLOWED_HOSTS", ["localhost", "127.0.0.1", "testserver"])
ALLOWED_ORIGINS = _csv_env(
    "ALLOWED_ORIGINS", ["http://localhost:3000", "http://127.0.0.1:3000"]
)

app = FastAPI(title="DiagnoSense", version="2.0")
app.include_router(assistant_api.router)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=ALLOWED_HOSTS)
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_credentials=False,
    allow_headers=["Content-Type"],
)
LIMIT = 5 * 1024 * 1024
lock = RLock()


@app.middleware("http")
async def local_only(request: Request, call_next):
    if request.method == "POST":
        origin = request.headers.get("origin")
        if origin and origin.rstrip("/") not in [
            *ALLOWED_ORIGINS,
            str(request.base_url).rstrip("/"),
        ]:
            return JSONResponse({"detail": "Unrecognized origin"}, 403)
        length = request.headers.get("content-length", "")
        if not length.isdecimal() or int(length) > LIMIT + 131072:
            return JSONResponse({"detail": "Request exceeds the upload limit."}, 413)
    response = await call_next(request)
    if request.url.path.startswith("/api"):
        response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(RequestValidationError)
async def invalid_request(request, exc):
    return JSONResponse({"detail": "Check the input type and required fields."}, 422)


@app.get("/health")
def health():
    return {"ok": True}


@lru_cache(maxsize=1)
def personal_store(notes):
    docs = [
        Passage("MedlinePlus summary | " + d["title"], d["text"], d["url"])
        for blob in notes
        for d in json.loads(blob)
    ]
    return Store(docs, encode([doc.text for doc in docs]))


@app.post("/api/assistant/ask")
def personal_assistant(request: assistant_api.Request):
    def local(query):
        with lock:
            notes = tuple(
                (DATA / name).read_bytes()
                for name in ("lab_notes.json", "personal_notes.json")
            )
            return [
                asdict(hit.passage)
                for hit in backend.analyze(
                    personal_store(notes), query, "symptoms", linked=True
                ).hits
            ]

    return assistant_api.respond(request, local)


site = ROOT / "frontend" / "out"
if site.is_dir():
    app.mount("/", StaticFiles(directory=site, html=True), name="workspace")
