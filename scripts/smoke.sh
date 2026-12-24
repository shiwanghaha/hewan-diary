#!/bin/bash
set -eu
export HEWAN_SMOKE_DIR="$PWD/work/${1:-smoke}"
mkdir -p "$HEWAN_SMOKE_DIR"
export HEWAN_SMOKE_SCRIPT="${2:-}"
export TMPDIR="${TMPDIR:-/tmp}"
./node_modules/.bin/electron dist/desktop/main.cjs
