# Circus Charlie (Famicom, Japan) — Game Genie codes

Each tried on the TAS on this repository's NES and in FCEUX itself (`capture.sh` with
`CAPTURE_GENIE`, `src/experiments/genie-sync.ts`: the RAM the same on all 12 101 frames) — STATUS.md
§8. Every code is eight letters, with the cartridge's own byte to compare. The cartridge is NROM-128,
one bank, and each address is read only by the instruction the code is meant for.

**FCEUX:** Tools › Cheats… → type a code into the Game Genie field → Add (repeat for every code).
The codes are for the Japanese cartridge, Circus Charlie (J).

## Known codes (fceux/KNOWN-CODES.md), checked

| code | what it does |
|---|---|
| SXOKYZVG | Lives never run out |
| SZETEPSA AEETSVZA AAUNLPPA | No hit kills: the rings and pots, the monkeys, the balls and the obstacles pass through Charlie (use all three); a fall still kills |
| AOXKEPAI | The bonus never counts down, so time never runs out |

## Ours

| code | what it does |
|---|---|
| IEXSXLGA IEXSVLGA IEUIELGA | Jumps higher: ×1.7 on stages 1, 3 and 4 (use all three) |
| ZENYNYPA ZENNOYPA | Start on stage 2, the tightrope (use both) |
| LENYNYPA LENNOYPA | Start on stage 3, the balls |
| GENYNYPA GENNOYPA | Start on stage 4, the horse |
| IENYNYPA IENNOYPA | Start on stage 5, the trapeze |
