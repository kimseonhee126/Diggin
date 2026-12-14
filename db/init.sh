#!/usr/bin/env bash
# DB 를 띄우고 seed 데이터를 넣는다.
#   ./db/init.sh          DB 실행(처음이면 01_schema.sql 자동 적용) + seed
#   ./db/init.sh --reset  DB 를 지우고 스키마부터 다시 적용한 뒤 seed
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ "${1:-}" == "--reset" ]]; then
  docker compose down -v
fi
docker compose up -d --wait
node --env-file=.env.local scripts/seed.mjs
