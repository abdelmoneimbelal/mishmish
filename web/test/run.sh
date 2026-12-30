#!/bin/bash
# Builds the test with the same bundler the app uses, then runs it on node.
set -e
ES=/usr/lib/node_modules/tsx/node_modules/esbuild/bin/esbuild
cd "$(dirname "$0")/.."
$ES test/placement.test.ts --bundle --outfile=/tmp/placement.test.js --platform=node --format=cjs --jsx=automatic >/dev/null
node /tmp/placement.test.js
