#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"
PYTHON="$BACKEND_DIR/.venv/bin/python"
UVICORN="$BACKEND_DIR/.venv/bin/uvicorn"
VITE="$FRONTEND_DIR/node_modules/.bin/vite"

API_PID=""
VITE_PID=""

cleanup() {
  local exit_code=$?
  trap - EXIT INT TERM
  if [[ -n "$VITE_PID" ]] && kill -0 "$VITE_PID" 2>/dev/null; then
    kill "$VITE_PID" 2>/dev/null || true
    wait "$VITE_PID" 2>/dev/null || true
  fi
  if [[ -n "$API_PID" ]] && kill -0 "$API_PID" 2>/dev/null; then
    kill "$API_PID" 2>/dev/null || true
    wait "$API_PID" 2>/dev/null || true
  fi
  exit "$exit_code"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

fail() {
  printf 'Showcase startup failed: %s\n' "$1" >&2
  exit 1
}

command -v curl >/dev/null 2>&1 || fail "curl is required."
command -v lsof >/dev/null 2>&1 || fail "lsof is required to avoid taking over occupied ports."
[[ -f "$BACKEND_DIR/.env" && -r "$BACKEND_DIR/.env" ]] || fail "backend/.env is missing or unreadable. Copy backend/showcase.env.example and add the Atlas URI locally."
[[ -x "$PYTHON" && -x "$UVICORN" ]] || fail "backend/.venv is missing. Follow SHOWCASE_LOCAL_SETUP.md to create it."
[[ -x "$VITE" ]] || fail "frontend dependencies are missing. Run npm ci in frontend/."

SHOWCASE_DATABASE="${SHOWCASE_DATABASE:-crediscope_staging}"
case "$SHOWCASE_DATABASE" in
  *_staging|*_showcase) ;;
  *) fail "refusing non-staging database '$SHOWCASE_DATABASE'; choose a name ending in _staging or _showcase." ;;
esac
export MONGODB_DATABASE="$SHOWCASE_DATABASE"
export CORS_ORIGINS="http://localhost:5173,http://127.0.0.1:5173"
export VITE_API_BASE_URL="http://127.0.0.1:8000"

if lsof -nP -iTCP:8000 -sTCP:LISTEN >/dev/null 2>&1; then
  fail "port 8000 is already occupied; no existing process was stopped."
fi
if lsof -nP -iTCP:5173 -sTCP:LISTEN >/dev/null 2>&1; then
  fail "port 5173 is already occupied; no existing process was stopped."
fi

printf 'Checking MongoDB access for %s; URI values are never displayed.\n' "$MONGODB_DATABASE"
cd "$ROOT_DIR"
"$PYTHON" "$ROOT_DIR/scripts/check_showcase_db.py" || fail "MongoDB preflight failed. Fix the Atlas/DNS/TLS/database issue before starting the app."

(
  cd "$BACKEND_DIR"
  exec "$UVICORN" app.main:app --host 127.0.0.1 --port 8000
) &
API_PID=$!

(
  cd "$FRONTEND_DIR"
  exec "$VITE" --host 127.0.0.1 --port 5173 --strictPort
) &
VITE_PID=$!

ready=false
for _ in {1..45}; do
  if ! kill -0 "$API_PID" 2>/dev/null; then fail "FastAPI stopped during startup."; fi
  if ! kill -0 "$VITE_PID" 2>/dev/null; then fail "Vite stopped during startup."; fi
  if curl -fsS http://127.0.0.1:8000/health/ready >/dev/null 2>&1 \
    && curl -fsS http://127.0.0.1:5173/ >/dev/null 2>&1; then
    ready=true
    break
  fi
  sleep 1
done

[[ "$ready" == true ]] || fail "services did not become ready within 45 seconds; check Atlas access and local logs."
printf '\nCrediScope local showcase is ready.\n'
printf 'Frontend: http://127.0.0.1:5173\n'
printf 'API docs: http://127.0.0.1:8000/docs\n'
printf 'Liveness: http://127.0.0.1:8000/health/live\n'
printf 'Readiness: http://127.0.0.1:8000/health/ready\n'
printf 'Database: %s\n' "$MONGODB_DATABASE"
printf 'Press Ctrl-C to stop both local services.\n\n'

while kill -0 "$API_PID" 2>/dev/null && kill -0 "$VITE_PID" 2>/dev/null; do
  sleep 1
done
fail "one of the showcase services exited."
