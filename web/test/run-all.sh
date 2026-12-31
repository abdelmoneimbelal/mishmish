#!/bin/bash
# Every suite the app ships with, on the real data.
set -e
ES=/usr/lib/node_modules/tsx/node_modules/esbuild/bin/esbuild
cd "$(dirname "$0")/.."
fail=0
for t in test/meaning.test.ts test/placement.test.ts test/leveltest.test.ts test/sentence.test.ts; do
  name=$(basename "$t" .test.ts)
  $ES "$t" --bundle --outfile="/tmp/$name.test.js" --platform=node --format=cjs --jsx=automatic >/dev/null
  if node "/tmp/$name.test.js"; then :; else echo "SUITE FAILED: $name"; fail=1; fi
done
if [ "$fail" = 0 ]; then echo "ALL SUITES GREEN"; else echo "SUITES RED"; exit 1; fi
