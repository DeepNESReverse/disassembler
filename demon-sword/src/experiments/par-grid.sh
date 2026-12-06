#!/bin/bash
# d-grid.ts for each variant (name=json lines in file $1) in parallel; output runs/grid_<tag>.txt sorted.
file=$1; tag=$2; shift 2
cd "$(dirname "$0")/../.."
rm -f runs/grid_${tag}_*.part
while IFS='=' read -r name json; do
  [ -z "$name" ] && continue
  node --experimental-strip-types --no-warnings src/experiments/d-grid.ts --name "$name" --flags "$json" "$@" > runs/grid_${tag}_$name.part 2>&1 &
done < "$file"
wait
cat runs/grid_${tag}_*.part > runs/grid_$tag.txt; rm -f runs/grid_${tag}_*.part
