#!/usr/bin/env bash
set -euo pipefail

export API_HOST=127.0.0.1
export API_PORT=3187
export JWT_SECRET="$(node -e "process.stdout.write(require('crypto').randomBytes(48).toString('hex'))")"
export CORS_ORIGINS="https://allowed.example"

LOG_FILE="$(mktemp)"
HEALTH_FILE="$(mktemp)"
TASK_FILE="$(mktemp)"
node server.js >"$LOG_FILE" 2>&1 &
SERVER_PID=$!
cleanup() {
  kill "$SERVER_PID" 2>/dev/null || true
  wait "$SERVER_PID" 2>/dev/null || true
  rm -f "$LOG_FILE" "$HEALTH_FILE" "$TASK_FILE"
}
trap cleanup EXIT

ready=0
for _ in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:${API_PORT}/health" >"$HEALTH_FILE"; then
    ready=1
    break
  fi
  if ! kill -0 "$SERVER_PID" 2>/dev/null; then
    cat "$LOG_FILE"
    exit 1
  fi
  sleep 1
done
if [ "$ready" -ne 1 ]; then
  cat "$LOG_FILE"
  echo "Server did not become healthy"
  exit 1
fi

node -e "const h=require(process.argv[1]); if(h.status!=='ok') process.exit(1)" "$HEALTH_FILE"

ALLOWED_ORIGIN="$(curl -sS -D - -o /dev/null -H 'Origin: https://allowed.example' "http://127.0.0.1:${API_PORT}/health" | tr -d '\r' | grep -i '^access-control-allow-origin: https://allowed.example$' || true)"
[ -n "$ALLOWED_ORIGIN" ]

DENIED_ORIGIN="$(curl -sS -D - -o /dev/null -H 'Origin: https://attacker.example' "http://127.0.0.1:${API_PORT}/health" | tr -d '\r' | grep -i '^access-control-allow-origin:' || true)"
[ -z "$DENIED_ORIGIN" ]

curl -fsS -X POST "http://127.0.0.1:${API_PORT}/register" \
  -H 'Content-Type: application/json' \
  -d '{"username":"ci-smoke-user","password":"CiSmokePassword2026!"}' > /dev/null

LOGIN="$(curl -fsS -X POST "http://127.0.0.1:${API_PORT}/login" \
  -H 'Content-Type: application/json' \
  -d '{"username":"ci-smoke-user","password":"CiSmokePassword2026!"}')"
TOKEN="$(node -e "const x=JSON.parse(process.argv[1]); if(!x.token) process.exit(1); process.stdout.write(x.token)" "$LOGIN")"

TASK_STATUS="$(curl -sS -o "$TASK_FILE" -w '%{http_code}' -X POST "http://127.0.0.1:${API_PORT}/api/task" \
  -H "Authorization: Bearer ${TOKEN}" -H 'Content-Type: application/json' -d '{"url":"http://127.0.0.1:6379/"}')"
[ "$TASK_STATUS" = "410" ]

echo "Startup, health, CORS, registration, login, JWT auth, and disabled URL-task checks passed."
