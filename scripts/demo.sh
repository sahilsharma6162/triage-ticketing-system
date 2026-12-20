#!/bin/sh
set -eu
if [ ! -e .env ]; then
  (
    umask 077
    set -C
    for key in JWT_SECRET DB_PASSWORD GRAFANA_PASSWORD; do
      value=$(openssl rand -hex 32)
      printf '%s=%s\n' "$key" "$value"
    done > .env
  )
fi
docker compose up --build -d
