FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    RESUMELENS_DB_PATH=/data/resumelens.db

# Run as a non-root user; the only writable path it needs is /data.
RUN useradd --create-home --uid 10001 appuser && mkdir -p /data && chown appuser:appuser /data

WORKDIR /app

COPY backend/pyproject.toml /app/backend/pyproject.toml
COPY backend/app /app/backend/app
COPY examples /app/examples
COPY benchmarks /app/benchmarks

WORKDIR /app/backend
RUN pip install --no-cache-dir -e . && chown -R appuser:appuser /app

USER appuser

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
