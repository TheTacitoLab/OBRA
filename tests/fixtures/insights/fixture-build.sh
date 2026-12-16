#!/usr/bin/env bash
# Private fixture build: builds the site against a test snapshot and moves
# the export to <dest>, leaving out/ free for the real build.
#
#   tests/fixtures/insights/fixture-build.sh <snapshot.json> <dest> [legacy-off]
set -euo pipefail
snapshot="$1"; dest="$2"; legacy="${3:-}"
export INSIGHTS_SNAPSHOT="$snapshot"
if [ "$legacy" = "legacy-off" ]; then export INSIGHTS_LEGACY=off; fi
unset CONTEXT
npm run build > "${dest%/}.build.log" 2>&1 || { tail -40 "${dest%/}.build.log"; exit 1; }
rm -rf "$dest"
mv out "$dest"
tail -3 "${dest%/}.build.log"
