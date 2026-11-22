# Double Dragon III: The Sacred Stones (NES, USA) — Game Genie codes

Tried on the game (STATUS.md §8): each on the TAS or on a game started from the title, on this
repository's headless NES (`src/experiments/hack-try.ts`). Most are the codes already known for the
game (fceux/KNOWN-CODES.md, from GameHacking.org), credited to their authors; "ours" were found in the
code here. Every code is eight letters, with the cartridge's own byte to compare (`src/known-codes.ts`:
the compare byte is in the bank the code is meant for). The codes at `$C000-$FFFF` lie in the fixed
banks; the ones at `$8000-$BFFF` were read-hooked over the whole run (STATUS §8).

**FCEUX:** Tools › Cheats… → type a code into the Game Genie field → Add (repeat for every code).
For the USA cartridge.

## Areas

One code (or hybrid's two) a start: a new game begins in that area instead of the dojo.

| code | what it does | by |
|---|---|---|
| PAXVALAA | Start in America — the street and the building (area 1) | ours |
| ZAXVALAA | Start in America — the warehouse (area 2) | ours |
| PEOYATAA LAXVALAA | Start in China — the forest and the wall (area 3) | hybrid |
| GAXVALAA | Start in China — Chin's room (area 4) | ours |
| ZEOYATAA IAXVALAA | Start in Japan — the white wall (area 5) | hybrid |
| TAXVALAA | Start in Japan — the house's front (area 6) | ours |
| YAXVALAA | Start in Japan — Ranzou's hall (area 7) | ours |
| LEOYATAA AAXVALAE | Start in Italy — the Colosseum (area 8) | hybrid |
| PAXVALAE | Start in Italy — the hall of statues (area 9) | ours |
| GEOYATAA ZAXVALAE | Start in Egypt — the desert (area 10) | hybrid |
| LAXVALAE | Start in Egypt — inside the pyramid (area 11) | ours |
| GAXVALAE | Start in Egypt — the room of torches (area 12) | ours |
| IAXVALAE | Start in Egypt — the hall of golden statues (area 13) | ours |
| TAXVALAE | Start in Egypt — the throne room (area 14) | ours |

## The player

| code | what it does | by |
|---|---|---|
| PAXEAENY | Invincible: the energy never drops | MasterGrand |
| NNEPXGGS | Billy and Jimmy start with 255 energy for 84 | drgonzo7 |
| AAELIGPA GZXUPUVS | Special weapons never run out | Galoob |
| LVOPKGIA | Billy, Jimmy and Chin start with 99 weapon uses for 5 | gedowski |
| OXULXGES SNULUKYE SEULKKSX OXULNKPE EEUUEKAZ SSUUXGXI AEKNPPIA | Every character on the PLAYER SELECT screen from the start | Retrocheats |

## Enemies

| code | what it does | by |
|---|---|---|
| OXKZVIEU SXNLOPSP VXKZNIGA | Enemies die by themselves | nolberto82 |

## Other

| code | what it does | by |
|---|---|---|
| YEVNPTGT | The developers' debug keys: in the pause, hold Start and press A to end the area, B to open every character | nolberto82 |

## Held RAM (FCEUX's Cheats window: address, value)

| cell | what it does | by |
|---|---|---|
| 06E2 = 05 | Chin's iron claw never runs out (GameHacking.org's "Infinite Iron Claws For Chen" holds 06E3, one past Chin's count) | ours |
