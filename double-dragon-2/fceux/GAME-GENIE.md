# Double Dragon II: The Revenge (NES, USA Rev 1) — Game Genie codes

Tried on the game (STATUS.md §8): each on the TAS or on a mission started from the title, on this
repository's headless NES (`src/experiments/hack-try.ts`). Most are the codes already known for the
game (fceux/KNOWN-CODES.md, from GameHacking.org), credited to their authors; "ours" were found in the
code here. Every code is eight letters, with the cartridge's own byte to compare (`src/known-codes.ts`:
on Rev 1 the compare byte is in the bank the code is meant for). The codes at `$C000-$FFFF` lie in the
fixed banks; the ones at `$8000-$BFFF` were read-hooked over the whole run (STATUS §8).

**FCEUX:** Tools › Cheats… → type a code into the Game Genie field → Add (repeat for every code).
The codes are for the USA cartridge, Rev 1 (PRG1); the known ones were made on the first release and
take on Rev 1 too.

## Missions

| code | what it does | by |
|---|---|---|
| PAUTXTAA | Start on mission 2, at the heliport | drgonzo7 |
| ZAUTXTAA | Start on mission 3, battle in the chopper | drgonzo7 |
| LAUTXTAA | Start on mission 4, undersea base | Galoob |
| IAUTXTAA | Start on mission 5, forest of death | Galoob |
| TAUTXTAA | Start on mission 6, mansion of terror | Galoob |
| YAUTXTAA | Start on mission 7, trap room (Galoob's "mission 7", PAUTXTAE, starts in its third room) | ours |
| GAUTXTAE | Start on mission 8, the double illusion | drgonzo7 |
| IAUTXTAE | Start on mission 9, final confrontation (with ZAVTNIPA: mission 9 is Supreme Master's) | ours |
| ZAVTNIPA | Supreme Master without the menu: the difficulty starts at 2 for 1 | ours |

## Billy

| code | what it does | by |
|---|---|---|
| SUOANXVS SZXAYKVS SZVESUVS | Infinite lives: none taken for energy gone, a fall or water | Mezmorize, Galoob |
| AASVETGE | Start with 8 lives | Galoob |
| AEXXOITA | Invulnerable: the energy never drops | Mezmorize |
| NNSZKTGE NNSZUVTO | Infinite health | Ramdemann |
| NYUPNTAT | Jump much further: 4 px a frame across for 2 | BigBossman |

## Enemies

| code | what it does | by |
|---|---|---|
| OXUPGLOU PEUPIULZ PAVXAILP PAOEOVYY | One hit kills: every enemy born with 1 energy for 17 | nolberto82 |
