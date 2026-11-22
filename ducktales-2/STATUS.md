# DuckTales 2 (USA) — what is known, and the experiment behind each claim

Cartridge: `DuckTales 2 (USA)` (Capcom, 1993), mapper 2 (UxROM), 128 KB PRG, 8 KB CHR-RAM, read in place
from `~/roms/dendy/nes` (`src/rom.ts`, `DUCKTALES2_ROM=` to change it; never copied here). The
speedrun is McBobX's "best ending" TAS, TASVideos publication **7098M** (13:19.999, FCEUX 2.2.3,
14 088 rerecords, published 2026-04-26, "Best ending", "Uses intentional deaths", "Takes intentional
damage", "Uses hardest difficulty"), `fceux/mcbobx-ducktales2-bestending.fm2`, 48 079 frames, pad 1
only, no four score, no reset rows. It is used only for where a player goes.

**Why this run** (decided alone, 2026-11-22, the user away): the site has two DuckTales 2 (NES)
publications. 2424M (feos and MESHUGGAH, 08:41, FCEUX's `.fm3`) skips the map pieces ("does not get
the best (100%) ending"); 7098M takes all seven map pieces and so plays the secret underground of
Scotland as well, in FCEUX's own `.fm2`: every level of the game is seen.

## 1. The cartridge is the TAS's

- Our `~/roms/dendy/nes` file: SHA-1 `b27c4b68c0ee991c3debea493111b4fc6d3f1251`; a NES 2.0 header
  `4E 45 53 1A 08 00 21 08 20 00 00 07 00 00 00 01` (mapper 2, 8 × 16 KB PRG, no CHR ROM, 8 KB CHR-RAM,
  vertical mirroring).
- PRG (past the header, the whole cartridge): SHA-1 `f85da3a5a252567f3905b112830b0f1c297cf34c`, MD5
  `b8592879590cddec02fe077217562d00`.
- The movie's header names `Duck Tales 2 (U) [!]` and holds the MD5 FCEU took of what it ran
  (`romChecksum base64:uFkoeVkM3ewC/gdyF1YtAA==` = `b8592879…`): ours.
- FCEUX gets a copy with a plain iNES 1 header (`4E 45 53 1A 08 00 21 00` and zeros), written outside
  every repo as `~/roms/tas/DuckTales 2 (USA) (iNES).nes` (SHA-1 `76093ea07a16…`, MD5 `ee092394b1e6…`),
  as with the other games.

## 2. FCEUX plays the movie to the end

- `capture.sh` (FCEUX 2.6.6, 2026-11-22, unattended, about four minutes) played all 48 079 frames: the
  last `f` line is 48 079; 757 frames lagged (`src/experiments/capture-areas.ts`).
- **The level cell is `$00C8`** (`src/experiments/capture-rare-cells.ts`,
  `src/experiments/level-cell-scan.ts 3000 12000 19000 27000 36000 43000 47000`, then
  `src/experiments/level-poke.ts 400 c8 <n>`: the value poked on the world map, before the first
  level loads, starts that level): **0 Niagara, 1 Bermuda, 2 Egypt, 3 Mu, 4 Scotland, 5 the secret
  underground of Scotland, 6 the last level, the ship**. The run plays them in that order: 0 from
  the start, 1 at 8 556, 2 at 15 966, 3 at 22 634, 4 at 32 374, 5 at 41 007, 6 at 45 984 (each change is
  the pick on the world map; the level itself starts a few hundred frames later).
- `$00C9` collects a bit per finished level (`src/experiments/level-cell-scan.ts`): 0, 1, 3, 7, 15,
  31, 63 over the seven.
- The ending's own screen is reached: on the movie's last frames (`src/experiments/run-stills.ts`,
  `runs/stills/f-48078.png`) the last level's villain speaks on the ship ("I'll sink this ship and
  all of the treasures onboard").

## 3. The run in step with FCEUX on the headless NES

`src/sync.ts --off 0 --at240` plays the movie's pads here and compares `$0010-$07FF` but the stack page
as each FCEUX frame ends: **7 frames of 48 077 differ, one cell each, and the next frame is the same
again** (8 288 `$0577`, 8 682, 31 998 `$0067`, 36 486 `$0028`, 40 262 `$0067`, 42 234 `$02E8`,
42 762 `$006D`). `new Run(); run.to(f)` is the game as FCEUX had it after movie frame f.

- The machine is Battletoads & Double Dragon's `src/machine.ts` as DuckTales took it, unchanged:
  TMNT III's FCEUX power-on and dot clock, FCEUX's sprite-0 hit model. No random seed had to be put
  in place.
- **The engine is not DuckTales's.** Of the 1 024 sixteen-byte windows of DuckTales's fixed bank none
  is anywhere in DuckTales 2's PRG; the vectors differ (NMI `$C651`, reset and IRQ `$C088`; DuckTales:
  `$C000`, `$FEE0`). Every address below is found again on this cartridge.

## 4. Where a level lies in the cartridge (`src/level.ts`)

- **The header** (`src/experiments/level-header.ts`, the loader's copy hooked over the whole run): at
  a level's start `$C180-$C1BE` takes the word at bank 0's `$AE1F + X` (X = 27 × level: `$00`,
  `$1B`, `$36`, `$51`, `$6C`, `$87`, `$A2`) and copies 20 bytes from there, in PRG bank 4, to
  `$4B-$5E`:

  | level | header | grid `$4B` | macros `$4D/$4F/$51/$53` | tiles `$55/$57/$59/$5B` | palettes `$5D` |
  |---|---|---|---|---|---|
  | 0 Niagara | `$8002` | `$9C2A` | `$8D3A $8E09 $8ED8 $8FA7` | `$807A-$837A` | `$847A` |
  | 1 Bermuda, 6 the ship | `$8016` | `$9C5A` | `$9076 $9139 $91FC $92BF` | `$807A-$837A` | `$847A` |
  | 2 Egypt | `$802A` | `$9C8A` | `$9382 $942B $94D4 $957D` | `$84BA-$87BA` | `$88BA` |
  | 3 Mu | `$803E` | `$9CBA` | `$9626 $96D6 $9786 $9836` | `$84BA-$87BA` | `$88BA` |
  | 4 Scotland | `$8052` | `$9CEA` | `$98E6 $99B7 $9A88 $9B59` | `$88FA-$8BFA` | `$8CFA` |
  | 5 the underground | `$8066` | `$9D1A` | as Scotland | as Scotland | as Scotland |

  So the ship of the last level is Bermuda's map, with other things in it; the secret underground is
  Scotland's blocks with a grid of its own. Mu enters the loader three times in the run (22 726,
  26 333, 29 259: the run's deaths) with the same header.
- **The grid** (`$CA7A-$CA88`, `$C92A-$C938`): 8 columns × 6 rows of room numbers, `$0D` the room row
  (below 6), `$0B` the room column; 0 is no room, drawn as block `$A0` throughout (`$CA8A-$CA91`).
- **A room** (`$CA96-$CAE7`): 64 macro numbers, row by row, at `$8000 + word($8000) + 64 r` of bank 4,
  the read going on in bank 5 past `$BFFF` (`$CAD4-$CAE7`). A macro is 32 × 32 px, so a room holds
  256 × 256 px; macro `($0C >> 5) × 8 + ($0A >> 5)` for the place (`$0A`, `$0C`) in the room.
- **A macro** (`$CB06-$CB2F`, `$C98E-$C9B1`): its four blocks of 16 × 16 from the tables `$4D` (top-left),
  `$4F` (top-right), `$51` (bottom-left), `$53` (bottom-right), indexed by the macro number.
- **A block**: its four tiles from `$55` (top-left), `$57` (top-right), `$59` (bottom-left), `$5B`
  (bottom-right) (`$CBBD-$CC0E` with `$CDC2-$CDE3`: a column's even tile column takes `$55/$59`, its
  odd one `$57/$5B`), its palette the two bits `2 (b & 3)` of `$5D[b >> 2]` (`$C9B4-$C9CC`). Blocks
  `$A0` and up set the room's collision bit at `$052E` (`$C8A4`): they are solid.
- **The screen shows 240 of a room's 256 lines**: the column writer draws 15 blocks of a column
  (`$CB4C-$CB84`), and from one room row to the next the picture skips 16 px (§5). The maps draw a
  room 256 × 240.
- **The background's CHR** is unpacked into the CHR-RAM by the game through the byte-stream reader
  `$D093-$D0AE` (`$67/$68` the address, `$69` the bank; banks 1-3 are read at a level's start,
  `src/experiments/rom-readers.ts 400 470`). The unpacking is not decoded: `src/level-chr.ts` takes
  each level's pattern table `$1000-$1FFF` (the split sets PPUCTRL's background bit, `$C6FB ORA #$10`)
  and palette `$3F00-$3F0F` from the PPU on the run's first frame in play 200 frames into the level
  (`runs/chr/`, gitignored).
- `src/render.ts` → `out/levels/<n>.png`: each level 2 048 × 1 440 (8 × 6 rooms of 256 × 240), empty
  cells transparent. Niagara 33 rooms, Bermuda and the ship 34, Egypt 32, Mu 30, Scotland 33, the
  underground 32.

## 5. The levels against the game (`src/camera.ts`, `src/check.ts 50`)

- **The camera** (`src/experiments/camera-probe.ts 1000 3000 6000 12000`: for field lines, the world
  place whose decoded tiles match the nametable row the PPU drew, by a search over the whole level —
  32 of 32 tiles on every line tried): `$18:$17` is the x across the grid, `$1B:$1A` the y (`$1B` the
  room row). The NMI's split (`$C6EC-$C776`): the status bar on lines 0-47, sprite 0's hit
  (`$C70B-$C713`), lines 48-50 blank (PPUMASK without the background), the field from line 51 with
  the x of `$1C` (a copy of `$17`) and the nametable of `$1D & 1`. A line's map y is the room row ×
  240 + the line's nametable y mod 240, the room row the one of `$1B − 1 … $1B + 1` whose tiles agree
  best with the stretch of lines (frame 6 000: lines 51-87 in room row 1, the rest in row 2, the 16 px
  of row 1's bottom skipped).
- **In play** (`level.ts` `inPlay`): `$8A` = 1 (0 on the title and the world map), sprite 0 placed
  (`$0200` below `$F0`), `$C8` a level.
- **The check** (`src/check.ts 50`, every 50th frame of the run): every tile wholly in view on lines
  drawn with one scroll, tile and palette at two points, against the decoded level; a mismatch is
  tagged with the instruction that last wrote the byte (through the NMI's buffer copy `$C699-$C6C1`:
  the buffer's filler).

  | level | frames | tiles differ | of | who wrote them |
  |---|---|---|---|---|
  | Niagara | 143 | 314 | 103 385 | `$CDB5/$CDBB` |
  | Bermuda | 124 | 14 | 89 562 | `$CDB5/$CDBB` |
  | Egypt | 114 | 8 | 82 432 | `$CDB5/$CDBB` |
  | Mu | 160 | 2 272 | 115 414 | `$CDB5/$CDBB` |
  | Scotland | 135 | 84 | 97 681 | `$CDB5/$CDBB` |
  | the underground | 89 | 16 | 64 446 | `$CDB5/$CDBB` |
  | the ship | 36 | 16 | 26 174 | `$CDB5/$CDBB` |

  `$CDA7-$CDBF` puts one block (`$4A`, its tiles from `$55-$5B`) into the column buffer: a block the
  game redraws over the map's (what Scrooge breaks, or a block that moves, §7). Everything else on
  screen is the cartridge's map.

## 6. The run on the maps (`src/take-pack.ts`, `src/maps.ts`, `src/play/`, port 4374)

- `src/maps.ts` → `out/levels/maps.json`: the page's levels are the seven in the game's order (`$C8`
  0-6), each the level's whole grid (`out/levels/<n>.png`).
- `src/take-pack.ts` → `out/levels/take.bin.gz`, `tas.json` (DuckTales's packer and layout): per movie
  frame the page level, the field's place on the map (the camera of §5 at line 51), PPUCTRL and
  PPUMASK, the field's scroll by lines, the sprite memory, the palette, the two nametables and the
  8 KB of CHR-RAM (the game's own unpacked tiles: no ROM is needed to draw a frame), and the frame's
  sound-chip writes. A frame is shown on the map when the level is in play (§5), the background is on
  and more than half of the field's tiles agree with the map there: **40 082 of 48 079 frames**
  (Niagara 7 176, Bermuda 6 152, Egypt 5 730, Mu 8 049, Scotland 6 742, the underground 4 466, the ship
  1 767). Line 51 is never blank on a frame in play (the packer counts: 0).
- **Scrooge's place** (the route, `src/experiments` one-off in node over frames 751-42 000): `$97:$96`
  is his x across the grid (his sprites' middle: screen x 128 ± 2 with the camera `$18:$17` 128 behind),
  `$9A:$99` his y in the cartridge's world of 256-high rooms, 2 px above his sprites' bottom line
  (frames 751, 2 000, 9 000, 17 000: `$99` 191, the sprites end on line 193 with the camera at a room's
  top). **Objects keep the 256-high rooms**: on screen an object is at its world y less the camera's
  world y (`$1B:$1A`), so on the map (240-high rooms) it lies 16 px higher per room row of the camera:
  map y = world y − 16 × `$1B` (frame 6 000, mid-way down a vertical scroll: the map's row 2 offset 57
  is where his sprites end, `$99` = 41 in row 2: 553 − 16 = 537 = 2 × 240 + 57).
- `src/play/server.ts` (port 4374, launch.json `maps-ducktales-2`) serves the shared page
  (`libs/maps-run` at `c155ca6`, as DuckTales) with `src/play/player.js` (DuckTales's: the field from
  line 51 drawn as the PPU draws it). Checked in the browser at 2× on Niagara's start (frame 751): the
  window's tiles sit on the map's, the route runs along Scrooge's feet.
