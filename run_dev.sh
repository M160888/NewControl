#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
export NEWCONTROL_CONFIG_PATH="${NEWCONTROL_CONFIG_PATH:-$ROOT/config.example.json}"
cd "$ROOT/backend"
exec ./venv/bin/uvicorn newcontrol.main:app --host 0.0.0.0 --port 8765 --reload
