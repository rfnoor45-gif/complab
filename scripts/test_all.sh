#!/usr/bin/env bash
# Runs the project's tests.   bash scripts/test_all.sh [unit|db|web|all]   (default: all)
#  unit : assistant logic (Edge Function modules), network / logic-gate simulators, 3-D data checks     — needs node 22+, python3
#  db   : the full migration chain + RLS / grants on a throwaway LOCAL PostgreSQL 16 (never a real project) — needs postgresql-16 binaries
#  web  : the web app in a phone-sized Chromium (400×800) incl. the assistant / auth / progress against a LOCAL mock server
#         — needs `npm install` (playwright) + `npx playwright install chromium`, and `npm run build` first
set -uo pipefail
cd "$(dirname "$0")/.."
WHAT=${1:-all}; FAILED=(); PASSED=0
LOGS="$PWD/test-logs"; mkdir -p "$LOGS"   # full output of every test (git-ignored)
run() { local name="$1"; shift; local out; out=$("$@" 2>&1); local rc=$?; printf "%s\n" "$out" > "$LOGS/$name.log"
  if [ $rc -eq 0 ] && ! grep -qE "^FAIL|FAILED [1-9]|[1-9][0-9]* failed" <<<"$out"; then PASSED=$((PASSED+1)); echo "  ok   $name"; else FAILED+=("$name"); echo "  FAIL $name"; tail -15 <<<"$out" | sed 's/^/       /'; fi; }

if [[ $WHAT == unit || $WHAT == all ]]; then
  echo "== unit"
  for f in supabase/functions/study-assistant/*.test.mjs; do run "$(basename "$f")" bash -c "cd supabase/functions/study-assistant && node --experimental-strip-types --no-warnings $(basename "$f")"; done
  for f in mobile/assets/logic/gatex.test.js mobile/assets/logic/logic.test.js mobile/assets/net/nethub.test.js mobile/assets/net/netsim.test.js; do run "$(basename "$f")" node "$f"; done
  run alu_test.mjs node tools/test3d/alu_test.mjs
  run verify_tech.py bash -c "cd tools && python3 verify_tech.py"
fi

if [[ $WHAT == db || $WHAT == all ]]; then
  echo "== db (local PostgreSQL 16 on socket \${PGT:-/tmp/pgt}, port 5433)"
  if psql -h "${PGT:-/tmp/pgt}" -p 5433 -U postgres -Atc 'select 1' >/dev/null 2>&1; then
    run full_chain.sh bash supabase/tests/full_chain.sh
    run grants_rls.sh bash supabase/tests/grants_rls.sh
  else echo "  skip (no local PostgreSQL: see README «الاختبارات»)"; fi
fi

if [[ $WHAT == web || $WHAT == all ]]; then
  echo "== web (phone viewport 400×800)"
  [ -f tools/web_preview/out/site/index.html ] && [ -f tools/web_preview/out/pwa/index.html ] || { echo "  run: npm run build first"; exit 1; }
  python3 -m http.server 8770 -d tools/web_preview/out/site >/dev/null 2>&1 & S1=$!
  python3 -m http.server 8790 -d tools/web_preview/out/pwa  >/dev/null 2>&1 & S2=$!
  trap 'kill $S1 $S2 2>/dev/null' EXIT; sleep 1
  cd tools/web_preview
  for t in $(cat tests/SUITE.txt | grep -v '^#'); do run "$t" timeout 600 node "tests/$t"; done
  cd ../..
fi
echo; echo "passed: $PASSED   failed: ${#FAILED[@]} ${FAILED[*]:-}"
[ ${#FAILED[@]} -eq 0 ]
