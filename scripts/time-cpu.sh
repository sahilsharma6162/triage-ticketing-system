#!/bin/sh
set -eu
project=${1:?Pass the project printed by scripts/verify-ai.sh}
case "$project" in triageai*) ;; *) echo 'Use the isolated AI project'; exit 1;; esac
test "$(uname -s)" = Darwin || { echo 'This benchmark requires macOS'; exit 1; }
printf 'Chip: %s\n' "$(sysctl -n machdep.cpu.brand_string)"
docker info --format 'Docker Engine {{.ServerVersion}} / VM RAM limit in bytes {{.MemTotal}}'
for service in ml ollama; do
  id=$(docker ps -q --filter "label=com.docker.compose.project=$project" --filter "label=com.docker.compose.service=$service")
  test -n "$id" || { echo "Missing running $service container"; exit 1; }
  docker inspect --format '{{.Config.Image}} / container RAM limit in bytes (0 inherits VM) {{.HostConfig.Memory}}' "$id"
  if [ "$service" = ml ]; then ml="$id"; fi
done
docker exec "$ml" sha256sum /models/model.safetensors
docker exec -i "$ml" python - < checks/cpu_benchmark.py
