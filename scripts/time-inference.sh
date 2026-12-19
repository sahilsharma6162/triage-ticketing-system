#!/bin/sh
set -eu
project=${1:?Supply the isolated project name printed by verify-ai.sh}
case "$project" in triageai*) ;; *) echo 'Expected a triageai project'; exit 1;; esac
container=$(docker ps -q --filter "label=com.docker.compose.project=$project" --filter "label=com.docker.compose.service=ml")
test -n "$container" || { echo 'Start the isolated AI stack first'; exit 1; }
docker exec -i "$container" python - < checks/inference.py
