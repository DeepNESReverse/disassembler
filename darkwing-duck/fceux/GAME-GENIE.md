# Darkwing Duck (NES, USA) — Game Genie codes

Tried on the game (STATUS.md §10): each on the TAS on this repository's headless NES
(`src/experiments/hack-try.ts`). They are the codes already known for the game (fceux/KNOWN-CODES.md,
from GameHacking.org), credited to their authors. Every code at `$C000-$FFFF` lies in the fixed bank,
so it takes only where it is meant; `PAVUILAP` (`$B36D`) has a compare byte only PRG bank 1 holds there
(`src/known-codes.ts`).

**FCEUX:** Tools › Cheats… → type a code into the Game Genie field → Add (repeat for every code).
The codes are for the USA cartridge.

## Darkwing

| code | what it does | by |
|---|---|---|
| SXNYUOSE | Infinite health: a hit never empties a quarter of the heart | VisitntX |
| GZOGSUVK | Infinite lives: a life lost is not counted | Galoob |
| AYSKXPLN | Start with 9 lives (8 in the corner, as 3 shows 3 for the game's) | Galoob |
| TEKGULGA | High jump: higher than a ledge 72 px up, for the game's 50 px | Letzter_wunsch |

## The bosses

| code | what it does | by |
|---|---|---|
| PAVUILAP | One hit kills a boss: the Liquidator falls at the first shot | Retrocheats |
