# Darkwing Duck (USA) — what is known, and the experiment behind each claim

Cartridge: `Darkwing Duck (USA)` (Capcom, 1992), mapper 1 (MMC1), 128 KB PRG, 128 KB CHR, read in place
from `~/roms/dendy/nes` (`src/rom.ts`, `DARKWING_ROM=` to change it; never copied here). The speedrun
is DreamYao, J.Y and aiqiyou's TAS, TASVideos publication **4739M** (10:43.11, FCEUX 2.2.2, 221 816
rerecords, published 2022-06-24, "Takes intentional damage", "Heavy luck manipulation"; it obsoletes
AnS & Randil's 951M), `fceux/dreamyao-jy-aiqiyou-darkwingduck.fm2`, 38 650 frames, pad 1 only, no four
score, no reset. It is used only for where a player goes.

**Why this run** (decided alone, 2026-11-22, the user away): it is the current any% publication, made
on FCEUX itself, and it plays all seven stages. The two "pacifist" runs (2859M, 4681M) are of another
category.

## 1. The cartridge is the TAS's

- Our `~/roms/dendy/nes` file: SHA-1 `c7b81ee2ff158a58582bc1bf508ffb1213e7a53a`, MD5
  `da86da29043284e236b5ece1c293c5ee`; a NES 2.0 header `4E 45 53 1A 08 10 10 08 00 … 01` (mapper 1,
  8 × 16 KB PRG, 16 × 8 KB CHR, standard pads).
- PRG+CHR (past the header): SHA-1 `5aad6d1022c7ea13f69056a5a64fcf4c7bb737a6`, MD5
  `eb9713d1cac3586601833d8df854114e`.
- TASVideos lists the game version as `Darkwing Duck (USA).nes`; the movie's header names
  `Darkwing Duck (U) [!]` with `romChecksum base64:65cT0crDWGYBgz2N+FQRTg==` = `eb9713d1…`: our PRG+CHR.
- FCEUX gets a copy with a plain iNES 1 header (`4E 45 53 1A 08 10 10 00` and zeros), written outside
  every repo as `~/roms/tas/Darkwing Duck (USA) (iNES).nes` (SHA-1 `7188d8ce3d8d…`), as with the other
  games. FCEUX 2.6.6 reports the cartridge MD5 `eb9713d1…`, CRC32 `5DCE2EEA` (`fceux/capture_fceux.log`).

## 2. FCEUX plays the movie to the end

- `capture.sh` (FCEUX 2.6.6, 2026-11-22, unattended, about a minute) played all 38 650 frames: the last
  `f` line is 38 650; 243 frames lagged.
- **The area cell is `$0031`** (`src/experiments/capture-rare-cells.ts`): 0-6 the seven stages, 7 the
  title, 8 and 9 the map of St. Canard where a stage is picked, the others the other screens (§4).
  **`$0036`** is the stage whose PRG bank is in place (the map screen and the last boss's room use 4).
  **`$0038`** counts the stages cleared: 1 … 6 on frames 6 156, 11 555, 17 073, 22 509, 28 053, 33 310.
- The run's order (`$31` on the frames the area's header loads, `$DD5D`): the Sewers (1 066), the
  Bridge (6 459), the City (11 868), the Woods (17 352), the Harbour (22 812), the Tower (28 292), the
  Ship (33 588); the last boss's room on 37 462 (`$36` = 4, §4).
- The ending's own screen is reached: Darkwing's portrait on the screen of the last frame
  (`runs/stills/f-38649.png`, `src/experiments/run-stills.ts`).

## 3. The run in step with FCEUX on the headless NES

`src/sync.ts --off 0 --at240` plays the movie's pads here and compares `$0010-$07FF` but the stack page
as each FCEUX frame ends: **4 frames of 38 648 differ, one cell each, and the next frame is the same
again** (26 262 `$0080`, 26 334 `$0097`, 26 624 `$0026`, 31 478 `$00E4`; `runs/sync-at240-full.txt`).
`new Run(); run.to(f)` is the game as FCEUX had it after movie frame f.

- **What stands**: DuckTales' `src/machine.ts` unchanged (Battletoads & Double Dragon's FCEUX sprite-0
  hit, open bus and `$2006` y-step, on TMNT III's FCEUX power-on and dot clock).
- Stills: `src/experiments/run-stills.ts` (`runs/stills/`), the cell by `CELL=`.

## 4. Where a stage lies in the cartridge (`src/level.ts`)

- **The screen builder** (found by `src/vram-origins.ts 1060 1120`: every nametable byte of the
  Sewers' start comes from PRG bank 2 `$BAE0-$BEFF` through the NMI's copy `$C12D`, and
  `src/experiments/rom-readers.ts 1060 1120`, the cartridge reads by instruction):
  - `$E705 JSR $EB27`: the screen number is byte `$23` of the grid at `$32/$33`
    (`src/experiments/screen-reads.ts`, `runs/screen-reads.txt`: every screen the run builds);
    `$EB27-$EB4F`: its 64 macro numbers at `$8000 + 64 (s − 1)` of PRG bank 0 (stages 0-5) or 1
    (stage 6, `$EAD7-$EAE1`), row by row, 8 × 8 macros of 32 px, the eighth row's top half only
    (`$EAC4 CMP #$38`: a screen is 256 × 240).
  - `$EA36-$EAC1`: macro `m`'s four blocks at `$B6E0 + 4 m` of the stage's bank (`$36`, `$EA4E JSR
    $FF55`), in the order top-left, top-right, bottom-left, bottom-right (`$EB0B` = 0, 2, 8, 10 into
    the buffer `$0140`); block `b`'s tiles at `$BAE0/$BBE0/$BCE0/$BDE0 + b`, its byte `$BEE0 + b`:
    the palette in bits 0-1 (→ the attribute byte `$10`), the collision kind in bits 4-7 (→ `$11/$12`).
- **The area's header** (`$DD5D-$DDC5`, `$31` in X), tables of the fixed bank: `$DF50/$DF60` the
  grid, `$DF70/$DF80` the screen flags, `$DEAA` the stage `$36`, `$DEB9` the first screen `$22`,
  `$DEC8` its row `$FB`, `$DED7` + 1 the grid's width `$2E`, `$DEE6` the sprite CHR `$1A`, `$DEF5` the
  background CHR `$1B`, `$DF13` the music, `$DF04` the background palette (`$C2F9`: 16 bytes at
  `$C35D + 16 p` to `$0300` and `$0320`), `$DF22` the sprites' (`$C319`).

  | `$31` | stage | grid | flags | width | first screen | bg CHR | palette |
  |---|---|---|---|---|---|---|---|
  | 0 | the Bridge | `$DF90` | `$E18C` | 17 | 51 (row 3) | `$10` | 0 |
  | 1 | the City | `$DFD4` | `$E1D0` | 17 | 51 (row 3) | `$11` | 1 |
  | 2 | the Sewers | `$E018` | `$E214` | 17 | 0 | `$12` | 4 |
  | 3 | the Tower | `$E05C` | `$E258` | 10 | 110 (row 11) | `$13` | 5 |
  | 4 | the Woods | `$E0D4` | `$E2D0` | 19 | 0 | `$14` | 7 |
  | 5 | the Harbour | `$E10D` | `$E309` | 19 | 0 | `$15` | 12 |
  | 6 | the Ship | `$E146` | `$E342` | 19 | 0 | `$16` | 9 |

- **The camera's screen is grid index `$FB × width + $FD`** (`$22`; `$DCA3 ADC $2E` going down,
  `$DCCB SBC $2E` going up, `$DBFD ADC #0` going right): checked on every screen the run's camera
  stood on (the capture's `$FD`, `$FB`, `$22`, `$2E`; e.g. the Sewers' 2 → 19 → 36 going down two rows
  of 17, the Tower's 112 → 102 → 92 going up rows of 10).
- **The grids overlap in the cartridge** (the Sewers' row 4 is the Tower's row 0, the Woods' rows 3-4
  the Harbour's rows 0-1 …): which cells are a stage's is said by the flags (`$34`, one byte per grid
  cell), read by the scroll code:
  - right (`$DBCE`): the next cell's flags have `$40` and its screen is not 0; left (`$DC19`): this
    cell's flags have `$40` and the left one's screen is not 0;
  - down (`$DB37`, `$DC6E`, `$DC97`): this cell's flags have bit 7 clear and low nibble 1, the screen
    below is not 0, and the player has fallen `$E8` below the camera (`$DB7A-$DB82`), so the screen's
    last block row has a block that is not wall (kind 3). Every down move of the run passes it; the
    Ship's `$0B`, flagged 1 with the title's data below it, is wall from side to side (`openBottom`);
  - up (`$DB3B`, `$DCC4`, `$DCEC`): low nibble 2;
  - `$C1`, `$C3` … `$CD` (odd) mark a restart point (`$DB27` → `$6D`; `$D461`: after a death the
    player comes back through teleport entry `$6D & $1F`);
  - `$C2`, `$C4` … `$CE` (even) are the boss's door: `$EBD2` → `$5B` = flags & `$1F`, and `$CA6E`
    teleports through entry `$5B` (`$E388`).
- **The teleport table** (`$E388`, 42 entries): `$E5E7` the stage, `$E497` the screen, `$E4C1` its row,
  `$E4EB` its column, `$E515/$E53F` the sprite and background CHR, `$E569` the background palette,
  `$E593` the sprites'. The boss rooms (entries 2 … 14): the Bridge's `$14` above its last screen, the
  City's `$34`, the Sewers' `$56`, the Tower's `$76`, the Woods' `$97` two rows above the door, the
  Harbour's `$B5` two rows below it, and the Ship's door (`$CE`) to entry 14: screen `$98` of the
  Ship's grid (row 0, column 12) drawn with stage 4's blocks and background CHR `$17` — F.O.W.L.'s
  hall where Steelbeak is fought (`runs/stills/f-38000.png`). Entries 16-41 (the even ones restart
  points again, the odd ones a stage-6 area with sprite CHR `$1D`) are not reached by the run or by
  any flag of the seven stages (flags & `$1F` < 16 everywhere): not followed.
- `level.ts stage(n)`: the cells the camera can reach from the first screen by these rules, then the
  boss room. The Bridge 20 screens, the City 20, the Sewers 22, the Tower 22, the Woods 23, the Harbour
  21, the Ship 21 (with Steelbeak's hall). Every screen the run's camera stood on is among them
  (`runs/screen-reads.txt`).
- **The background CHR** is the 4 KB bank `$1B & $1F` (the NMI's `$C050 JSR $FF3B`), `$10 + stage`;
  `src/experiments/chr-banks.ts` (`runs/chr-banks.txt`): on lines 8, 40, 120 and 200 of every frame
  the background is drawn from that one bank, never switched mid-frame (no status bar: the heart and
  the gas letters are sprites); the last boss's hall `$17`, the ending `$1E`.
- **The background palette by screen**: `$EDF1` (every frame, `$CA79`) jumps by `$31` to a routine that
  loads a palette when the camera's screen is in a range:
  - the City `$25-$27` → 2, `$28` on → 3;
  - the Sewers' dark stretch `$47-$4B` → `$11` (all but two colours black), back to 4 after it;
  - the Tower from `$69` → 6;
  - the Woods from the middle of `$8A` to `$93` → colours 13-15 of palette 7 made `30 2C 21`;
  - the Ship from `$05` → `$17`.

  The palette also cycles every 34 frames (`$988E` in bank 6: the water and lights); the maps show
  the palette as loaded. The boss rooms take their door's `$E569`.
- `src/render.ts` → `out/levels/<n>.png`: each stage's cells at their grid places, empty cells
  transparent.
- **Names**: the game shows none. The stages are named by what they show and by the boss in their
  last room, recognised on the run's stills (`runs/stills/`): the Bridge — Quackerjack, the City —
  Wolfduck, the Sewers — the Liquidator, the Tower — Megavolt, the Woods — Bushroot, the Harbour —
  Moliarty, the Ship and F.O.W.L.'s hall — Steelbeak (the cast from Wikipedia's article on the game;
  StrategyWiki and TCRF refused the fetch).

## 5. The stages against the game, every 10th frame of the run (`src/check.ts 10`)

- **The camera** (`src/camera.ts`): x = `$FD` × 256 + `$FC`, y = `$FB` × 240 + `$FA`, the line's own
  scroll (machine.ts `lineX/lineY`) placing it to the pixel.
- **In play** (`level.ts stageInPlay`): `$31` 0-6 with that area's grid in `$32/$33` (the map before a
  stage already holds the stage's `$31`).
- **The check** (`runs/check-10.txt`): every tile wholly in view, tile and palette at two points,
  against the decoded stage:

  | stage | frames | tiles differ | of | who wrote them |
  |---|---|---|---|---|
  | the Bridge | 432 | 0 | 406 548 | — |
  | the City | 443 | 4 | 417 358 | `$E8A9` (attributes of the next row, line 0 of a vertical move) |
  | the Sewers | 431 | 20 | 405 860 | `$E8A9` (the same) |
  | the Tower | 423 | 0 | 397 720 | — |
  | the Woods | 437 | 0 | 411 092 | — |
  | the Harbour | 446 | 12 | 419 904 | `$E8A9` (the same) |
  | the Ship | 504 | 2 560 | 475 626 | `$B2EB` (Steelbeak's hall, from 37 800: the fight redraws it), `$802B`/`$C1BC`/`$AB40` (the ending, from 38 600, CHR `$1E`), 16 at 35 640 (`$E716`: the row under a vertical move) |

## 6. The run on the maps (`src/take-pack.ts`, `src/maps.ts`, `src/play/`, port 4366)

- `src/maps.ts` → `out/levels/maps.json`, `out/levels/<n>.png`: the page's levels are the seven stages in
  the run's order (the Sewers, the Bridge, the City, the Woods, the Harbour, the Tower, the Ship), each
  cut to the grid cells holding its screens.
- **Darkwing's place** is object 0's: x = `$0500` × 256 + `$04F0`, y = `$0520` × 240 + `$0510` (`$DAEE`
  puts the camera's x + `$F0` there at a door; `$DB73` compares `$0520` with the camera's row `$FB` and
  `$0510 − $FA` with `$E8` before the down move; `src/experiments/cells-over.ts 1066 1600 40 4f0 500 510
  520 fc fd`: x runs with the camera's x while the screen scrolls).
- `src/take-pack.ts` → `out/levels/take.bin.gz`, `tas.json`: as Chip 'n Dale 2's (CHR ROM by 1 KB slots
  per line, the sprite memory, the palette, the nametables, the scroll by lines, the sound-chip
  writes). A frame is shown while a stage is played (`stageInPlay`), rendering is on and more than
  half of its tiles agree with the stage at the camera: **31 131 of 38 650 frames** (the Sewers 4 308,
  the Bridge 4 314, the City 4 422, the Woods 4 375, the Harbour 4 459, the Tower 4 236, the Ship
  5 017).
- `src/play/server.ts` (port 4366, launch.json `maps-darkwing-duck`; started by hand with Bash, the
  preview servers' limit being full) serves the shared page (`libs/maps-run` at `c155ca6`) with
  `src/play/player.js` (Chip 'n Dale 2's). Seen in the app's browser: the Sewers with the route and
  the camera window playing, the frame's pipes running on into the map's; the Ship with Steelbeak's
  hall at row 0, column 12.

## 7. What the stages place (`src/objects.ts`)

- **The object list** of area `$31` (`$8000-$8032`, PRG bank 4): five arrays whose addresses load into
  `$72-$7B` from `$81F3 …` — `$74` the screen column, `$72` the x in it, `$78` the screen row, `$76` the
  y in it, `$7A` the kind; in order of x, one after another, so an area's count is `$72 − $74`
  (the Bridge 51, the City 60, the Sewers 68, the Tower 54, the Woods 80, the Harbour 63, the Ship 58,
  each ending with kind `$FF`).
- **The spawner** (`$8090-$8191`, bank 4) keeps a window of entries `$70-$71` near the camera; an entry
  coming into it (`$80DA`) whose bit in `$0340 + entry / 8` is clear (`$80FC-$8110`: taken or beaten
  for good) and that no slot holds takes a free slot 15 … 5 (`$04D0,X` bit 7 clear): `$0590,X` the
  entry, `$04F0/$0500/$0510/$0520,X` the place, and from the kind's four bytes at `$8AB3 + 4 k`
  `$0400,X` (flags), `$04E0,X`, `$0420,X` (the picture) and `$0570,X`, `$8C57 + 4 k` → `$05A0,X`.
  Checked by `src/experiments/who-writes.ts 1066 1700 591 59f`: every `$0590` the run writes but `$FF`
  comes from `$8134`.
- **Slots**: 16, arrays `$0400 + s` … `$05A0 + s`; slot 0 is Darkwing. `src/experiments/boss-keys.ts`
  (`runs/boss-keys.txt`): in each boss room the boss is a list entry (the Sewers' entry 66 kind `$4D`,
  the Bridge's 49 `$4A`, the City's 58 `$4C`, the Woods' 77 `$4F`, the Harbour's 60 `$4E`, the Tower's
  49 `$47`, the Ship's 56 `$50`) whose picture changes through the fight.

## 8. The objects table (`src/objects-table.ts` → `kinds-raw.json`, `src/kinds.ts` → `kinds.json`)

- The drawer (`$8000-$802E`, bank 5; in a boss room its copy at `$9800`, bank 4) keeps the slot in
  `$96` and writes its sprites to the page `$0200` (`$81B2-$81D6`; `$99A3-$99C7`), found by
  `src/experiments/oam-writers.ts 1500 1502` and `4800 4802`. A sprite belongs to the slot in `$96`.
- A slot holding a list entry is keyed by its kind; any other by its picture `$0420,X` and the stage
  (the sprite CHR differs by stage). 81 list kinds; the run draws 67, a slot put in by hand draws 0 more
  of the rest. **Never drawn**: `$1B`, `$1D`, `$59-$63` (picture `$37`, the GO signs: two a stage,
  shown only when the game shows them — `$1C`, the Bridge's, the run shows once, frame 8 571) and
  `$68`; `$65` (one in every stage, picture `$B7`) draws a jumble when put in a slot by hand, left out.
- Names (`src/kind-names.ts`) read off the pictures (`runs/kinds-lists3.png`); the bosses by the
  stage they end. **96 rows**: Darkwing, 17 boss rows (7 villains and the parts of their fights), 32
  enemies, 13 things to pick up, 14 rings and bars to hang on, 7 hazards, 5 platforms, the GO sign, the
  gas and the arrow, 4 effects.

## 9. The things to pick up (`src/items.ts` → `out/levels/items.json`, the page's layer)

- **What each gives** (bank 6, the pickup table `$8857/$885E` by picture − `$22`, `$8842-$8853`):
  - `$22` the first-aid kit (list kind `$13`): the heart full (`$89E2`: `$05B2-$05B8` = `80 80 81 81`,
    the heart's four tiles); `$23` (left by enemies): a quarter of it (`$89F3`);
  - `$24` the gas canister (kinds `$15`, `$1E`): 10 gas (`$88F7`); `$25` (left by enemies): 1 (`$88FB`);
  - `$26` (kind `$17`): the arrow gas, letter A (`$7B` to `$05BA`), `$54` = 2, 10 gas; `$27` (`$18`):
    the heavy gas, H, `$54` = 1; `$28` (`$19`): the thunder gas, T, `$54` = 3 (`$8865-$88D8`; the
    letters drawn from the 4 KB sprite CHR banks 1 and 5);
  - the diamond (`$10`, picture `$1C`), the bonus (`$11`, `$1D`) and Darkwing's head (`$12`, `$1E`) turn
    into the “100”, “500” and “1UP” they show (`src/experiments/pickups.ts`, `runs/pickups.txt`: frames
    3 607, 1 725, 3 516) and set their entry's bit in `$0340-$034F` (taken for good).
  - The gas shown is two digit tiles `$60:$61` (`$70` + digit); the arrow costs 3 (`src/experiments/
    cells-over.ts 1530 2800 6 … 60 61`: 10, 7, 4, 1).
- The lists place **81 things to pick up and 14 GO signs**: diamonds 11, bonuses 10, 1UPs 13,
  first-aid kits 15, gas canisters 13, arrow gas 5, heavy gas 6, thunder gas 8. The run takes 18
  (a slot holding the entry going away within 24 px of Darkwing).

## 10. The known codes and the hacks (`fceux/KNOWN-CODES.md`, `src/known-codes.ts`, `src/hack-sets.ts`, `cheats.json`, `src/hacks.ts`)

- **Gathered** from GameHacking.org's page for this cartridge (https://gamehacking.org/game/29323,
  CRC32 `5DCE2EEA` = our PRG+CHR's): 44 entries, 50 Game Genie codes and 12 RAM values, read in the
  app's browser pane. The "Info/Note" texts come through a window the site serves behind its bot
  check: not read.
- **Against the cartridge** (`src/known-codes.ts`, `runs/known-codes.txt`): every one of the 50 codes
  has its compare byte at its address in some bank; 45 in one bank only, 5 in more (`$98E2` banks 2
  and 4, `$8071` 4 and 5, `$80D3` 3 and 6, and the two 6-letter ones with no compare).
- **What the RAM codes name**, read in the code they patch: the heart is four sprite tiles
  `$05B2-$05B8` (`80 80 81 81` full; a hit `$F9EA` turns `$05B4` to `$82`, then `$05B8`, `$05B6`,
  `$05B2`), the lives a digit tile `$05E6` (`$70` + n; `$CB15 DEC $05E6`; a new game's `$C95A #$73`),
  the gas the digit tiles `$60:$61` (`$05BE/$05C0` on the screen), the gas kind `$54`.
- **Measured** on the headless NES (`src/experiments/hack-try.ts`):
  - `SXNYUOSE` (VisitntX, infinite health) and `AVVNSOOG` (Galoob): the run's hit at frame 1 490
    leaves the heart `80 80 81 81` (the game's `80 82 81 81`); Darkwing is knocked back the same.
  - `GZOGSUVK` (Galoob, infinite lives): with the heart emptied by hand at 4 200, the run's hit kills
    Darkwing; the game's lives go 4 → 3 at 4 470, with the code they stay 4.
  - `TEKGULGA` (Letzter_wunsch, high jump: `$CBC2 LDA #$04 / STA $0560`, the jump's first speed 4 →
    6), from frame 1 330 standing with A held 30 frames (`--late`): the game's jump 50 px (y 180 →
    130), with the code Darkwing goes past a ledge 72 px up and stands on it.
  - `PAVUILAP` (Retrocheats, one hit kills a boss, bank 1 `$B36D` 16 → 1): the Liquidator falls after
    the first shot (frame ~4 940, the hit count `$EE` 3), the game's after 16 (`$EE` = `$10`, 5 060).
  - `IYEAKPAY` (Galoob, more gas): `$8904` is the gas set when it was empty (`$88FF`); the run's
    pickups (frame 2 369) are the same with it — not shown.
  - The others are not measured (debt).
- **cheats.json** (`src/cheats.ts`, every code in `fceux/GAME-GENIE.md`): infinite health, infinite
  lives, 9 lives to begin with, the high jump, one hit kills a boss — the known codes, credited.
- **Clips** (`src/hacks.ts` → `~/xrom/public/hacks/darkwing-duck`): the health (the game above, the
  code below, the hit at 1 490), the high jump (side by side), one hit kills the Liquidator.
- **Our own hacks: none yet** (debt). `$69` is the stages cleared as bits (`capture-rare-cells.ts`:
  `$04`, `$05`, `$07`, `$17`, `$37` as the Sewers, the Bridge, the City, the Woods, the Harbour are
  cleared) and `$38` their count: the start of a stage select.

## 11. On the local xrom (not committed)

- `src/content/games.ts`: the game after Double Dragon II with Run, Maps, Hacks and Objects, the art
  (`~/xrom-art-prep/out/darkwing-duck` for the cover, hero and logo; `src/xrom-art.ts` the font);
  a `RELEASES` row in `src/components/site/model.ts`. Developer Capcom has a bio already.
- `src/public.ts` → `public/maps/darkwing-duck` (104 of 128 CHR banks of 1 KB kept, no PRG; the take
  590 KB, the route 8 KB), `scripts/repack-maps-png.mjs`; `src/previews.ts` and
  `src/objects-preview.ts` → `public/art/darkwing-duck` (run.mp4 on the Bridge's hooks, maps.webp the
  Bridge's top row, objects.webp 21 kinds), `scripts/tile-media.mjs`; `src/hacks.ts` →
  `public/hacks/darkwing-duck`.
- Seen in the app's browser on :4100: the game's page with its four cards, the Maps chapter (the
  Sewers with the route and the items), the Objects table (the hero, the bosses …), the Hacks (the
  clips play, two groups). `tsc --noEmit` passes; ESLint and Prettier find nothing in the new entry.

## Debt (2026-11-22)

- Our own hacks (§10): a stage select through `$69`/`$38`, the GO missions, more of the known codes
  measured (44 of 50 are not); the clips are not seen by the user.
- The GO signs (`$1B-$1D`, `$59-$63`, picture `$37`): when the game shows them and where they lead (the
  bonus missions; GameHacking.org's "Infinite Time In Bonus Stage" names `$05F4`) — not followed.
  The teleport table's entries 16-41 and kind `$65` likewise.
- GameHacking.org's notes, TASVideos' resource page, Data Crystal, TCRF (bot check): not read.
- The sound in the take is not told apart into music and effects; the palette's cycling (`$988E`) is
  not on the maps; no "never seen" layer.
- Stage names are by what the maps show and their bosses; the user may rename.
- The maps page server (port 4366) was started by hand with Bash (the preview servers' limit was
  full) and left running.
