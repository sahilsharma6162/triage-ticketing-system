#!/bin/sh
set -eu
export COMPOSE_FILE=compose.yaml:checks/ai.compose.yaml COMPOSE_PROFILES=ai,monitoring
export COMPOSE_PROJECT_NAME=triageai$(openssl rand -hex 6)
export DB_PASSWORD=$(openssl rand -hex 32) JWT_SECRET=$(openssl rand -hex 32) GRAFANA_PASSWORD=$(openssl rand -hex 32)
export GEMINI_API_KEY='' AI_URL=http://ml:8000 ALLOWED_ORIGINS=http://127.0.0.1:3100
echo "Isolated project $COMPOSE_PROJECT_NAME"
sh scripts/fetch-model.sh
docker compose up -d --build
curl -fsS --retry 30 --retry-all-errors --retry-delay 2 http://127.0.0.1:3100/ready
docker compose exec -T ollama ollama pull qwen3:4b >/dev/null 2>&1 || { echo 'Ollama pull failed'; exit 1; }
docker compose exec -T worker node - <<'JS'
async function ready(){
  const warm=await fetch('http://ollama:11434/api/generate',{method:'POST',body:JSON.stringify({model:'qwen3:4b',stream:false,keep_alive:'10m'})})
  if(!warm.ok)throw Error('Ollama unavailable')
  await warm.json()
  const ml=await fetch('http://ml:8000/health').then(r=>r.json())
  const prom=await fetch('http://prometheus:9090/api/v1/targets').then(r=>r.json())
  if(!ml.distilbert||!ml.ollama_configured||!prom.data.activeTargets.some(t=>t.health==='up'&&t.labels.job==='relay'))throw Error('ML or scrape unavailable')
  console.log('Models ready and Prometheus scraping')
}
ready().catch(e=>{console.error(e);process.exitCode=1})
JS
curl -fsS http://127.0.0.1:3101/api/health
node checks/ai.cjs
if [ "${REPLAY_INQUIRY:-0}" = 1 ]; then
  python3 checks/replay_inquiry.py
fi
if [ "${TIME_INFERENCE:-0}" = 1 ]; then
  sh scripts/time-inference.sh "$COMPOSE_PROJECT_NAME"
fi
