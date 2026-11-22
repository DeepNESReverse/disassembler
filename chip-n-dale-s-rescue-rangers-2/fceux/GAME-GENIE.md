# Chip 'n Dale Rescue Rangers 2 (NES, USA) — Game Genie codes

Tried on the game (STATUS.md §10-§11): each on the TAS or on a stage started from the title, on this
repository's headless NES (`src/experiments/hack-try.ts`). Most are the codes already known for the
game (fceux/KNOWN-CODES.md, from GameHacking.org), credited to their authors; "ours" were found in
the code here. Every code is eight letters, with the cartridge's own byte to compare: the ones at
`$C000-$FFFF` lie in the fixed bank, and the ones at `$8000-$BFFF` have a compare byte that only PRG
bank 2 has at that address (`src/known-codes.ts`), so they take nowhere else.

**FCEUX:** Tools › Cheats… → type a code into the Game Genie field → Add (repeat for every code).
The codes are for the USA cartridge.

## Chip

| code | what it does | by |
|---|---|---|
| SUXLLEVS | Infinite hearts: a hit never takes a heart away | Letzter_wunsch |
| ESXZXAEY | Invincible: hits do no harm (pits and falls still do) | Ugetab |
| SXKZKTVI SXXUAAVI OUKIPSOO | Infinite lives, whatever took the life (use all three) | Ramdemann |
| LANLPATA | Jump twice as high: 124 px for 67 | Cyperium |
| GUELAEEK PEELZAAZ PEELTAPO | Jump in mid-air (use all three) | Cyperium |
| XTKVVVON OZKVNVEK AASTETLA | One hit kills, bosses too (use all three) | Letzter_wunsch |

Not here, though GameHacking.org lists them: `OUXLLEVS` (Galoob) and `SSXLLEVS` (VisitntX) keep the
hearts but take a **life** at every hit instead (STATUS §10); `EYUKSAEI` (Mezmorize, walk through
walls) lets Chip through the floor too.

## The stages

| code | what it does | by |
|---|---|---|
| PEEYPIAA | Start on stage 2, the pipes | ours |
| ZEEYPIAA | Start on stage 3, the ship | ours |
| LEEYPIAA | Start on stage 4, the warehouse | ours |
| GEEYPIAA | Start on stage 5, the mansion | ours |
| IEEYPIAA | Start on stage 6, the clock tower | ours |
| TEEYPIAA | Start on stage 7, the mine | ours |
| YEEYPIAA | Start on stage 8, the future city | ours |
| AEEYPIAE | Start on stage 9, Fat Cat’s fortress | ours |
