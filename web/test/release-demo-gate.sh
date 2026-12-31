#!/bin/bash
# No sample progress in a release build: every demo route must land on the real app.
#   bash test/release-demo-gate.sh /workspace/mishmish-repo/android/assets/www
set -e
WWW=${1:-/workspace/mishmish-repo/android/assets/www}
fail=0
for q in "" "?demo=test" "?demo=testresult" "?demo=home" "?demo=result"; do
  dom=$(google-chrome --headless=new --no-sandbox --disable-gpu --user-data-dir="$(mktemp -d)" \
        --virtual-time-budget=5000 --dump-dom "file://$WWW/index.html$q" 2>/dev/null)
  demo=$(printf '%s' "$dom" | grep -c 'mmt-result\|mmh-root\|mmt-intro' || true)
  if [ "$demo" != "0" ]; then echo "LEAK: '$q' rendered demo markup"; fail=1; else echo "clean: '$q'"; fi
done
[ "$fail" = 0 ] && echo "DEMO GATE GREEN" || { echo "DEMO GATE RED"; exit 1; }
