#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

npm --prefix apps/politiek ci
npm --prefix apps/politiek run build

npx --yes html-validate@8.29.1 \
  prototype/overzicht-v2.html \
  apps/politiek/dist/index.html \
  apps/politiek/dist/actueel/index.html

npx --yes pa11y@9.1.1 \
  "file://$ROOT/prototype/overzicht-v2.html" \
  --runner htmlcs \
  --standard WCAG2AA

npx --yes pa11y@9.1.1 \
  "file://$ROOT/apps/politiek/dist/index.html" \
  --runner htmlcs \
  --standard WCAG2AA

npx --yes pa11y@9.1.1 \
  "file://$ROOT/apps/politiek/dist/actueel/index.html" \
  --runner htmlcs \
  --standard WCAG2AA

echo "Static checks passed: build, HTML and WCAG2AA pa11y for the design, root and real-data pages."
