#!/bin/sh
set -eu
case "$(git branch --show-current)" in
  feature/placement-triage|feature/frontend-upgrade) ;;
  *) echo "Use a clean Triage feature branch"; exit 1 ;;
esac
test -z "$(git status --porcelain)"
for path in .env node_modules checks/node_modules web/node_modules auth/node_modules .venv; do
  if test -e "$path"; then echo 'Use a fresh clone for isolated verification.'; exit 1; fi
done
docker info --format '{{.ServerVersion}}'
git rev-parse HEAD
uname -m
export COMPOSE_PROJECT_NAME="relayverify$(openssl rand -hex 8)"
export GEMINI_API_KEY='' AI_URL='' COMPOSE_PROFILES=''
unset JWT_SECRET DB_PASSWORD GRAFANA_PASSWORD COMPOSE_FILE
export npm_config_cache="$PWD/.verify-cache"
export PLAYWRIGHT_BROWSERS_PATH="$PWD/.verify-browsers"
echo "Local project $COMPOSE_PROJECT_NAME"
sh scripts/demo.sh
curl --retry 30 --retry-all-errors --retry-delay 2 -fsS http://127.0.0.1:3000/ready
npm ci --no-audit
npm test
npm ci --prefix web --no-audit
npm run build --prefix web
python3 -m venv .venv
if [ -f /etc/ssl/cert.pem ]; then export PIP_CERT=/etc/ssl/cert.pem; fi
.venv/bin/pip install fastapi pytest httpx
.venv/bin/python -m pytest -q ml
.venv/bin/python -m unittest discover -s experiments/kaggle
docker compose exec -T api sh -ec 'cd checks && npm ci --no-audit && ./node_modules/.bin/jest --runInBand'
npm ci --prefix checks --no-audit
npm install --prefix checks --no-save --no-audit playwright
checks/node_modules/.bin/playwright install chromium
api=$(docker compose ps -q api)
test -n "$api"
burst=0
docker run -i --network "container:$api" -e BURST=1 grafana/k6:latest run - < ops/load.js || burst=$?
node checks/browser.cjs
printf 'Browser checks passed. Burst exit code %s. Stop this isolated stack with COMPOSE_PROJECT_NAME=%s docker compose stop\n' "$burst" "$COMPOSE_PROJECT_NAME"
exit "$burst"
