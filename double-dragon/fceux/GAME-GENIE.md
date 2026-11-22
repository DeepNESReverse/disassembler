# Double Dragon (NES, USA) — Game Genie codes

Tried on the game (STATUS.md §9-§10): each on the TAS on this repository's headless NES
(`src/experiments/known-try.ts`). Most are the codes already known for the game (fceux/KNOWN-CODES.md,
from GameHacking.org), credited to their authors. Every code at `$C000-$FFFF` lies in the fixed bank,
so it takes only where it is meant; the ones at `$8000-$BFFF` have a compare byte only one PRG bank
holds there (`src/known-codes.ts`).

**FCEUX:** Tools › Cheats… → type a code into the Game Genie field → Add (repeat for every code).
The codes are for the USA cartridge.

## Billy

| code | what it does | by |
|---|---|---|
| OSOLIAEI | Infinite energy: a blow never takes Billy's energy | rimsky82 |
| AAEXUTZA | Invincible: a blow neither hurts nor knocks Billy back | MasterGrand |
| SXSTPTVG | Infinite lives | rimsky82 |
| SZKYAUSE | Infinite time: the clock stays | rimsky82 |
| TEVLNSAE + TENLXSAE | Higher jump | Retrocheats |

## Hearts

| code | what it does | by |
|---|---|---|
| VKKYXLVT | Hearts very quickly: 3 hearts within a few blows | Tony Hedstrom |
| EKINNL | A heart every scoring hit | drgonzo7 |
| RAM `0040:06` (FCEUX: Cheats → address 0040, value 06) | Seven hearts, every move | ours, after Phil The Hammer's `0040:07` (8: past the game's top) |

## Missions

| code | what it does | by |
|---|---|---|
| PEXVGYAA + PAVNLGAA | A new game starts at mission 2 | ours, after gedowski |
| ZEXVGYAA + PAVNLGAA | A new game starts at mission 3 | ours, after gedowski |
| LEXVGYAA + PAVNLGAA | A new game starts at mission 4 | ours, after gedowski |

gedowski's Stage Select (`*EXVGYAA + *AVNLGAA`, the same letter twice) starts mission 2 with P, but
mission 3 in its third area (Z) and mission 4 in a fourth area the game has no table entry for (L: a
room with a bed and a sofa, STATUS §10); ours keeps the second letter P.
