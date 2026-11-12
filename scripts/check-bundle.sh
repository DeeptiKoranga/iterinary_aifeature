#!/usr/bin/env bash
# Milestone 0 gate: no secret may appear in the built client bundle.
set -uo pipefail

DIST="dist"
if [ ! -d "$DIST" ]; then
  echo "No $DIST/ directory. Run 'npm run build' first." >&2
  exit 1
fi

# Names of secrets, and the VITE_ prefix pattern that would inline them.
PATTERNS=(
  "MAKE_SHARED_SECRET"
  "MAKE_EXTRACT_WEBHOOK_URL"
  "MAKE_PERSONALIZE_WEBHOOK_URL"
  "GEOAPIFY_KEY"
  "GEMINI_API_KEY"
  "VITE_GEMINI"
  "x-goog-api-key"
  "generativelanguage.googleapis.com"
  "OPENTRIPMAP_KEY"
  "VITE_MAKE"
  "VITE_GEOAPIFY"
  "VITE_OPENTRIPMAP"
  "hook.eu[0-9]*.make.com"
  "hook.us[0-9]*.make.com"
)

FAILED=0
for p in "${PATTERNS[@]}"; do
  if grep -rIlE "$p" "$DIST" >/dev/null 2>&1; then
    echo "FAIL: '$p' found in $DIST/" >&2
    grep -rIlE "$p" "$DIST" | sed 's/^/       /' >&2
    FAILED=1
  fi
done

if [ "$FAILED" -eq 0 ]; then
  echo "PASS: no secret names, webhook URLs or VITE_-inlined credentials in $DIST/"
fi
exit "$FAILED"
