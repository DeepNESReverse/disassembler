#!/bin/bash
# The hacks of src/hack-sets.ts tried in FCEUX itself (STATUS §12), one unattended pass each through
# the game skill's capture.sh with CAPTURE_GENIE (and CAPTURE_RAM for a set's held cells): the level codes on start-only.fm2 (the run's title
# presses, then nothing), the others on the whole TAS. Each pass's capture goes to fceux/hack/<sets>/.
#   fceux/hack/try-all.sh [set,… …]
set -euo pipefail
cd "$(dirname "$0")/../.."
cap=~/"battletoads_mega_hack copy"/.claude/skills/game/fceux/capture.sh
rom="$HOME/roms/tas/RoboCop 3 (USA) (iNES).nes"
sets=("$@")
[ ${#sets[@]} -gt 0 ] || sets=(level2 level3 level4 level5 immortal,fuel weapons,ammo)
for s in "${sets[@]}"; do
  movie=fceux/dragonxyk-robocop-3.fm2
  [[ $s == level* ]] && movie=fceux/hack/start-only.fm2
  codes=$(node --experimental-strip-types --no-warnings src/experiments/genie-letters.ts "$s")
  ram=$(node --experimental-strip-types --no-warnings src/experiments/genie-letters.ts "$s" --ram)
  echo "== $s: $codes ${ram:+(RAM $ram)}"
  CAPTURE_GENIE=$codes CAPTURE_RAM=$ram "$cap" "$rom" "$movie" "fceux/hack/$s" 5 | tail -1
done
