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

## 7. What the levels place (`src/objects.ts`, `src/experiments/spawns-check.ts`)

- **Slots**: 16, arrays at `$03FE + slot` (the kind, 0 none), `$040E` the sub-type, `$041E` the list
  entry it came from (`$FF` if sent), `$04AE/$04BE` x, `$04DE/$04EE` y (the cartridge's 256-high rooms),
  `$046E/$047E` the hit box, `$048E` struck, copies of the place at `$04FE/$050E/$051E`. Whatever fills a
  slot goes through `$F348` (`$F33A` a free slot, then the kind from Y and the place from `$0A-$0D`).
- **The object loop** (`$F259-$F2CB`): every slot more than 288 px from the camera is freed but kinds
  `$70`, `$73`, `$86`, `$96`; the others run their handler, the word at bank 5's `$8E51 + 2 kind`, with
  bank 6 in place (`$F29B-$F2CB`).
- **The lists** (`$F430-$F4F3`): the list of level `$C8` and room row `$09` is the word at bank 6's
  `$9424 + 2 × (6 × level + row)`; it starts `$FF, row`, then entries of three bytes — x / 8 across the
  grid, y in the room, the kind — sorted by x, ended by `$FF`. As the camera's x moves (`$F221-$F241`;
  right `$F395`, left `$F3B7`, a level's start `$F3DB`) the spawner gives each entry whose x comes into
  the strip a slot, unless a slot holds that entry or its flag is 0: one byte per entry, 40 per row, at
  `$030E + 40 row` (`$F512/$F518`; all 1 at a level's start, `$F4F6`). Kinds `$99-$9C` set the room's
  mode `$8E`, `$9D` and up `$8B` (`$F4CD-$F4F1`). A list whose second byte is `$FF` is empty
  (Scotland's row 5; the ship's rows 3-5 point at `$FF $FF` and code after it — the run never brings
  the camera to those rows: the ship's camera rows are 1 and 2).
- Niagara 91 entries, Bermuda 102, Egypt 105, Mu 102, Scotland 89, the underground 89, the ship 9.
- **Against the run** (`src/experiments/spawns-check.ts`): every time the spawner fills a slot from a
  list (`$F4BC`), the slot's kind, x and y are the entry's — **838 of 838** (Niagara 60 entries,
  Bermuda 65, Egypt 51, Mu 59, Scotland 66, the underground 35, the ship 3).

## 8. The objects table (`src/objects-table.ts` → `kinds-raw.json`, `src/kinds.ts` → `kinds.json`, `kinds/`)

- The object loop keeps the slot in `$B1`; the handlers call the drawer (`$D0C8`, `$D0D3`, `$D0DE`,
  each with its metasprite table, all through `$D0E6`; sprites written at `$D180-$D199`; the screen
  place is the object's minus the camera, `$D0EA-$D10D`). So a sprite belongs to the slot in `$B1` when
  the drawer is entered inside the loop; Scrooge is drawn from `$E8B5` before it
  (`src/experiments/draw-calls.ts 751`). Every object has a kind byte (sent ones too), the table's id.
- 106 kinds drawn by the run (Scrooge with 117 looks), 4 more by putting the kind in a slot on a frame
  of its level (`$21`, `$32`, `$5D`, `$6A`, `$85`, `$8F`, `$91`); 13 kinds the lists place are never
  drawn: `$22-$26`, `$28` (senders), `$36-$39`, `$3B` (hidden, below), `$5E` (the bosses' sender), `$95`.
- **What sends what** (`src/experiments/senders.ts`, every `$F356` over the run with the slot in `$B1`):
  `$5E` sends each level's boss (`$5F` Niagara, `$60` Bermuda, `$61` Egypt, `$62` Mu, `$63` Scotland,
  `$64` the underground) and the boss room's `$86`; `$65` is the ship's last boss (two list entries).
  Each boss at its end sends `$3A`, which becomes the chest `$6B`, which sends `$31`, the level's
  treasure: its handler (`$8500`, sub-type 3 at `$8514`) sets the level's bit in `$CA` (the run: `$01`
  at 7 612, `$03` 15 010, `$07` 21 698, `$8F` 31 326, `$9F` 39 103, `$BF` 45 298). `$22-$26` and `$28` send
  enemies (`$53`, `$50`, `$54`, `$5B`, `$57`).
- **The hidden treasures** (handler `$8941`, kinds `$32-$3B`): sub-type 0 sets a hit box of 8 × 14 and
  draws nothing; struck (`$048E`), sound `$25` and 16 frames of a sparkle (`$8CFA`), then the slot
  becomes the kind of `$89AC/$89B0` (`$F355`): `$32` → the red diamond `$2A`, `$33` → a diamond `$2B`,
  `$34` → a small diamond `$2C`, `$35` → an ice cream `$2D`, `$36-$39` → the chests `$67`, `$68`,
  `$69`, `$66`, `$3A` → the treasure's chest `$6B`, `$3B` → `$52`. The run strikes 12 of them.
- **The map pieces** (`$CB`): the big chests `$6E` (one in each of Niagara, Bermuda, Egypt, Mu, Scotland)
  hold `$2F`, whose handler (`$87BE`) sets the level's bit and `$80` in `$CB` when taken (the run: bit 0
  at 1 644, 1 at 11 838, 2 at 18 158, 3 at 28 636, 4 at 36 026). The new game sets `$CB` to `$40`
  (`$C0FC`: the piece the game starts with, "we've gotten 2 pieces of the map" after Niagara's, frame
  8 400); `$D914` sets bit 5 (`$CB | $A0`) in Scotland at 40 329, after `$D92A` counts the bits of `$C9`.
  In Niagara, taking the piece also sends `$87` at x `$178`, y `$440` (`$87E2-$87F8`). The big chest
  `$6F` holds `$30` (Egypt's is left by the run; Mu's, taken at 27 064, sets `$CA` bit 7 through
  `$84CB` and the table `$84FA`: Egypt `$40`, Mu `$80`).
- **Gyro** (`$41`, handler `$8253`): met, he sets the level's bit in `$D1` (`$8286-$828D`): the run's
  `$D1` is 1 at 3 183 (Niagara: "you can use it on things that wouldn't break"), 3 at 13 535 (Bermuda),
  `$0B` at 23 808 (Mu). `$D1` bit 1 lets the pogo break blocks `$F4-$F7` (`$F056 AND $D3A5`).
- Names (`src/kind-names.ts`) read off the pictures and from what sends what; "a guess from the
  picture" where it is one. Groups: Scrooge, 7 bosses, 17 enemies, 6 of the family (the nephews,
  Webby, Launchpad, Gyro), 18 things to open or pick up, 13 hazards, 17 never drawn, 5 effects, 36 others.
- `src/objects-preview.ts` → `objects.webp`, the chapter's card.

## 9. The items, the hidden things and the breakable blocks on the maps (`src/items.ts` → `items.json`)

- **The breakable blocks** (`$F540-$F575`, `$F03C-$F08C`): a block `$EC-$F7` struck by the cane or the
  pogo becomes block b − `$EB` (`$F0B4`, `$CD5E` writes it to the collision map and the nametable);
  `$F4-$F7` only with a bit of `$D1` (Gyro's upgrade). The run breaks 94 blocks (hooks on `$F08C`, the
  pogo, and `$F575`, the cane and the objects), all inside rooms (Niagara `$EC`, `$F0`; Mu `$EC`, `$ED`,
  `$F2-$F4`, `$F7`; …). The same blocks also make the rooms' top block row in long runs (Niagara 318
  `$EC`, Bermuda and the ship 48 `$EE`, Mu 302 `$F4` and 15 `$EF`), which the run never strikes: they
  are counted, not shown.
- On the page: "items" — the chests and big chests the lists place (Niagara 26, Bermuda 17, Egypt 20,
  Mu 19, Scotland 22, the underground 28), numbered in the order the run opens them (`taken`: the
  entry's flag at `$030E + 40 row + i` turning 0); "never seen" — the hidden treasures drawn as what
  they become (Niagara 12, Bermuda 21, Egypt 13, Mu 29, Scotland 18, the underground 9), the big chests
  with the map pieces and `$30` (7), and the breakable blocks as boxes, dashed for `$F4-$F7` (Niagara
  39, Bermuda 45, Egypt 60, Mu 308, Scotland 42, the underground 38, the ship 45).
- Checked on the page (port 4374, Niagara at 1×): the chests stand on the ledges, the hidden diamonds
  on the floors.
