FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HF_HOME=/home/appuser/.cache/huggingface \
    PORT=7860

RUN useradd -m -u 1000 appuser
WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt

COPY --chown=appuser:appuser api.py assistant_api.py backend.py labs.py research.py ./
COPY --chown=appuser:appuser rag ./rag
COPY --chown=appuser:appuser utils ./utils
COPY --chown=appuser:appuser Data ./Data

RUN mkdir -p /home/appuser/.cache/huggingface && chown -R appuser:appuser /home/appuser/.cache
USER appuser

# Pre-download the pinned MiniLM embedding model so cold starts are fast.
RUN python -c "from rag.indexer import encoder; encoder()"

EXPOSE 7860
CMD ["sh", "-c", "uvicorn api:app --host 0.0.0.0 --port ${PORT:-7860} --no-access-log"]
