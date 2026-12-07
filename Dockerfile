# KGX Storage: the React page in web/ served by the Flask server in server.py

# Stage 1: build the page. The tests run here, so a page whose tests fail is never deployed.
FROM node:22.23.5-slim AS web

WORKDIR /web

# The dependencies get their own layer, so a change to the page alone does not reinstall them
COPY web/package.json web/package-lock.json ./
RUN npm ci

COPY web/ ./
RUN npm test && npm run build

# Stage 2: runtime
FROM python:3.12.3-slim

WORKDIR /app

RUN useradd --create-home --uid 1000 appuser

# Every pin in requirements.txt ships a Linux wheel, so this stage needs no compiler
COPY requirements.txt .
RUN pip install --no-cache-dir --root-user-action=ignore -r requirements.txt

# The code and the page stay owned by root, so the server cannot change them
COPY server.py .
COPY --from=web /web/dist ./web/dist

# PORT and the GUNICORN_* variables are defaults. The Helm values may override them.
ENV PYTHONUNBUFFERED=1 \
    GUNICORN_WORKERS=4 \
    GUNICORN_THREADS=2 \
    GUNICORN_TIMEOUT=120 \
    PORT=5000

USER appuser

EXPOSE 5000

# /health makes no S3 call, so a slow S3 does not mark the container unhealthy
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD python -c "import os, urllib.request; urllib.request.urlopen('http://localhost:' + os.environ['PORT'] + '/health')"

# A shell expands the variables above. exec then makes gunicorn PID 1, so it gets the SIGTERM a pod stop sends.
CMD ["/bin/sh", "-c", "exec gunicorn \
    --bind 0.0.0.0:${PORT} \
    --workers ${GUNICORN_WORKERS} \
    --threads ${GUNICORN_THREADS} \
    --timeout ${GUNICORN_TIMEOUT} \
    --access-logfile - \
    --error-logfile - \
    --log-level info \
    'server:create_app()'"]
