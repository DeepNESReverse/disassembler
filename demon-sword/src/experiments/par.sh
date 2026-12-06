#!/bin/bash
# Run rng-offset.ts over D ranges in parallel: par.sh <tag> <extra args...>; ranges split in 8.
tag=$1; shift
cd "$(dirname "$0")/../.."
for a in -128 -96 -64 -32 0 32 64 96; do
  node --experimental-strip-types --no-warnings src/experiments/rng-offset.ts --from $a --to $((a+31)) "$@" > runs/rngoff_${tag}_$a.txt 2>&1 &
done
wait
