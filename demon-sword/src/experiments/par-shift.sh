#!/bin/bash
# rng-shift.ts over several --ats in parallel, one process per frame: par-shift.sh <tag> "<ats space-separated>" <extra args...>
tag=$1; ats=$2; shift 2
cd "$(dirname "$0")/../.."
for t in $ats; do
  node --experimental-strip-types --no-warnings src/experiments/rng-shift.ts --ats $t "$@" > runs/shift_${tag}_$t.txt 2>&1 &
done
wait
