#!/bin/sh
set -eu
cd "$(dirname "$0")"
node tools/build.cjs
node --test tools/test.cjs
