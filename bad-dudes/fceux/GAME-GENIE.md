# Bad Dudes (NES, USA) — Game Genie codes

Found in the game's code and tried on it (STATUS.md §11). Every code is eight letters, with the
cartridge's own byte to compare, so it changes the code only where it is meant to: over the whole
TAS, no other bank is ever where a code looks (`src/experiments/compare-banks.ts`).

**FCEUX:** Tools › Cheats… → type a code into the Game Genie field → Add (repeat for every code).
The codes are for the USA cartridge.

## Start on any level (one pair of these)

A new game begins on that level instead of the city streets (`$C902 LDA $0109` reads instead a byte
of the fixed bank that holds the level's number); the levels after it follow as in the game. Both
codes of a row go together.

| codes | the game starts on |
|---|---|
| TGEGUOPE NYEGKPPE | level 2 — the trucks |
| ITEGUOPA NYEGKPPE | level 3 — the sewers |
| ZTEGUOPA NYEGKPPE | level 4 — the forest |
| XPEGUOPA NYEGKPPE | level 5 — the train |
| VPEGUOPA NYEGKPPE | level 6 — the cave |
| KAEGUOPA NYEGKPPE | level 7 — the base |

## The Bad Dude

| code | what it does |
|---|---|
| EIEETPEY | immortal: no blow takes any of his energy (`$810E`: the `BEQ` before the blow is taken off, a `BNE`) |
| SZNKASVK | lives never run out (`DEC $02BE` at `$C578` -> `LDA`) |
| SZVYOUVK | the time stands still (`DEC $0204` at `$FB61` -> `LDA`) |

## The enemies

| code | what it does |
|---|---|
| AEKIXGTA | every enemy and every boss falls to one blow (`$DCB8` always leaves no health) |

## A weapon from the start (FCEUX's own cheats, not a Genie)

The game reads its weapon in six places, so a Genie would need eighteen codes; FCEUX holds the cell
instead: Tools › Cheats… → Address `02A2`, Value `01` (the nunchaku) or `02` (the knife) → Add.
