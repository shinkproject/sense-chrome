#!/bin/sh
# Sense Chrome fork: build and test both extension formats with Node.js.
set -eu
cd "$(dirname "$0")"
node tools/build.cjs
node --test tools/test.cjs
