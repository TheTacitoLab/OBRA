#!/usr/bin/env bash
# Lighthouse lab runs (mobile and desktop presets) for a list of paths on a
# local static server. Lab numbers only: field p75 needs real traffic.
#   tests/perf/lab.sh <baseUrl> <outDir> <path> [path...]
# Needs lighthouse on PATH or LH=/path/to/lighthouse; uses Playwright's Chromium.
set -euo pipefail
BASE="$1"; OUT="$2"; shift 2
LH="${LH:-lighthouse}"
CHROME_PATH="${CHROME_PATH:-/opt/pw-browsers/chromium-1243/chrome-linux64/chrome}"
export CHROME_PATH
mkdir -p "$OUT"
for path in "$@"; do
  name=$(echo "$path" | sed 's#^/##; s#/$##; s#/#_#g'); name=${name:-home}
  for preset in mobile desktop; do
    flags=(--quiet --output=json --output-path="$OUT/$name-$preset.json" \
      --only-categories=performance,accessibility,best-practices,seo \
      --chrome-flags="--headless=new --no-sandbox" --max-wait-for-load=45000)
    [ "$preset" = desktop ] && flags+=(--preset=desktop)
    "$LH" "$BASE$path" "${flags[@]}" || echo "lighthouse failed for $path ($preset)"
  done
done
node -e '
const fs=require("fs"),path=require("path");const dir=process.argv[1];
const rows=[];for(const f of fs.readdirSync(dir).filter(f=>f.endsWith(".json")).sort()){
const r=JSON.parse(fs.readFileSync(path.join(dir,f)));const a=r.audits;
rows.push({run:f.replace(".json",""),perf:Math.round(r.categories.performance.score*100),a11y:Math.round(r.categories.accessibility.score*100),bp:Math.round(r.categories["best-practices"].score*100),seo:Math.round(r.categories.seo.score*100),
LCP_ms:Math.round(a["largest-contentful-paint"].numericValue),CLS:+a["cumulative-layout-shift"].numericValue.toFixed(3),TBT_ms:Math.round(a["total-blocking-time"].numericValue),FCP_ms:Math.round(a["first-contentful-paint"].numericValue)});}
const head=Object.keys(rows[0]);const md=["| "+head.join(" | ")+" |","| "+head.map(()=>"---").join(" | ")+" |",...rows.map(r=>"| "+head.map(h=>r[h]).join(" | ")+" |")].join("\n");
fs.writeFileSync(path.join(dir,"summary.md"),md+"\n");console.log(md);' "$OUT"
