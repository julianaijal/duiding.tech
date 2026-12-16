#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

PA11Y_CONFIG=()
RUN_PA11Y=1
if [ "${CI:-}" = "true" ]; then
  PA11Y_CONFIG=(--config "$ROOT/pa11y-ci.json")
fi
if [ "${SKIP_PA11Y:-}" = "true" ]; then
  RUN_PA11Y=0
fi

npm --prefix apps/politiek ci
npm --prefix apps/politiek run build
npm --prefix apps/politiek run check:data
npm --prefix apps/politiek run check:links

npx --yes html-validate@8.29.1 \
  prototype/overzicht-v2.html \
  apps/politiek/dist/index.html \
  apps/politiek/dist/actueel/index.html \
  apps/politiek/dist/overzicht/index.html

if [ "$RUN_PA11Y" -eq 1 ]; then
  npx --yes pa11y@9.1.1 \
    "${PA11Y_CONFIG[@]+"${PA11Y_CONFIG[@]}"}" \
    "file://$ROOT/prototype/overzicht-v2.html" \
    --runner htmlcs \
    --standard WCAG2AA

  npx --yes pa11y@9.1.1 \
    "${PA11Y_CONFIG[@]+"${PA11Y_CONFIG[@]}"}" \
    "file://$ROOT/apps/politiek/dist/index.html" \
    --runner htmlcs \
    --standard WCAG2AA

  npx --yes pa11y@9.1.1 \
    "${PA11Y_CONFIG[@]+"${PA11Y_CONFIG[@]}"}" \
    "file://$ROOT/apps/politiek/dist/actueel/index.html" \
    --runner htmlcs \
    --standard WCAG2AA

  npx --yes pa11y@9.1.1 \
    "${PA11Y_CONFIG[@]+"${PA11Y_CONFIG[@]}"}" \
    "file://$ROOT/apps/politiek/dist/overzicht/index.html" \
    --runner htmlcs \
    --standard WCAG2AA

  echo "Static checks passed: build, HTML and WCAG2AA pa11y for the design, root, real-data and recent-motions pages."
else
  echo "Static checks passed: build and HTML. Pa11y skipped (CI uses the axe job)."
fi
