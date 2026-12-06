#!/bin/bash
# course.ts with several --shifts sets in parallel: par-course.sh <flags-json> <until> <every> name=shifts …
flags=$1; until=$2; every=$3; shift 3
cd "$(dirname "$0")/../.."
for p in "$@"; do
  n=${p%%=*}; s=${p#*=}
  node --experimental-strip-types --no-warnings src/experiments/course.ts --flags "$flags" --shifts "$s" --until $until --every $every > runs/c_$n.txt 2>&1 &
done
wait
