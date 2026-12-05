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
- 106 kinds drawn by the run (Scrooge with 117 looks), 7 more by putting the kind in a slot on a frame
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

## 10. The known codes (`fceux/KNOWN-CODES.md`, `src/known-codes.ts`, `src/experiments/hack-try.ts`)

- **Gathered** from GameHacking.org's page for this cartridge (https://gamehacking.org/game/29476,
  CRC32 `73C7FCF4` = our PRG's): 31 entries, read in the app's browser pane. The page's notes, the
  Galoob book scans, TASVideos' resources, Data Crystal and TCRF were not read (debt).
- **Against the cartridge** (`src/known-codes.ts`): all 27 Game Genie codes patch the fixed bank and
  each one's compare byte is there: they take only where they are meant.
- **Measured** on the headless NES (`src/experiments/hack-try.ts <set> …`, the game beside the game
  with the code; energy `$CF`, `$10` a dot, its most `$D0`; lives `$CE`; the blink `$AF`):

  | code | by | patch | measured |
  |---|---|---|---|
  | SZONTZSA | VisitntX | the hit's `$F21E STA $CF` → `LDA` | Niagara, the run's hit at 7 100: the game `$30` → `$20`, with it `$30` (and at 7 402 again) |
  | GAONPXAA / ZAONPXAA / APONPXAA | Galoob | the hit's `SBC #$08` at `$F218` → 4 / 2 / 16 | the run's two hits (7 100, 7 402): the game `$30` → `$10`; with them `$20` / `$28` / `$00` after the first |
  | ESOTVAEY | VisitntX | the blink `$E894 LDA $AF / BEQ` → `BNE` | from 7 070: `$AF` is `$FF` throughout, the energy stays `$30` through both hits |
  | SGXGZGVG / GZXGZGVG | VisitntX / Galoob | a life lost `$C422 DEC $CE` → `CMP` / `BIT` | the run's death in Mu (29 240): the game 2 → 1, with them 2 |
  | AAEKAPZA / IAEKAPZA / AAEKAPZE | Galoob | the new game's `$C107 LDA #$02 / STA $CE` → 0 / 5 / 8 | the run from frame 1: lives 2 at 460; with them 0 / 5 / 8 |
  | AONKPAAL / ASNKPAAL | Galoob | the new game's `$C0F8 LDA #$30 / STA $D0` → `$10` / `$50` | energy at 460 `$30/$30`; with them `$10/$10` / `$50/$50` |
  | SXXTVLVG | Cyperium | `$EBA6 DEC $A0` → `LDA` | Niagara from 595, A 20 frames on and 8 off three times: the second jump goes on rising (y 810 at 640 for the game's 844) |
  | AEOVELLA | Cyperium | `$EB98` | the same pads: higher jumps (y 796 at 680 for 821) |
  | PXVVPOVP ZKVVGOGK ENVVIPNP XOVVTPXT | nolberto82 | `$E1E9-$E1EE` | the same pads: a jump in midair at 630 (y 820 for 833, then 814 for 844) |

- **Bank-checked only** (debt): "Walk On Endless Pits", "Walk Through Walls", the three money codes,
  "Skip Intro Screens"; the RAM codes (Ugetab's all items `$D2-$D5`, all equipment `$D1` = `$0B`, the
  land money `$0306`, Rune's level select `$C8` — which §2 proves on its own: the map's pick).

## 11. Our own hacks (`src/hack-sets.ts`, `cheats.json`, `fceux/GAME-GENIE.md`, `src/hacks.ts`)

- **All seven map pieces from the start** (`YNNKIAAK`): the new game's `$C0FC LDA #$40 / STA $CB` → `#$7F`
  (bits 0-6, §8). With it the run's `$CB` is `$7F` at frame 300 and still at 8 420 (the run parts from
  the movie by then: Scrooge stays in Niagara). The game's own check for all the pieces is `$DA6B LDA
  $CB / CMP #$7F / BEQ`; the map's "we've gotten N pieces" line is left out with `$CB` = `$7F` (frame
  8 300 with `$CB` poked: the map goes straight to "where to, Uncle Scrooge?").
- **The hidden treasures show at once** (`XTSENPAV`): the hidden things' sub-type that waits for a strike
  (`$895A LDA $048E,X / BNE $8960 / $895F RTS`, §8) gets `NOP` for its `RTS`: they turn at once. No other
  bank holds `$60` at `$895F` (banks 0-5: `$C0 $86 $03 $29 $48 $08`). Over Niagara's first 3 000 frames
  the game turns one hidden thing (a small diamond `$2C`), with the code a diamond `$2B` at 817, the red
  diamond `$2A` at 829 and more chests.
- `src/cheats.ts` → `cheats.json`: 13 cheats, 16 codes, ROM `f85da3a5…` (the PRG's SHA-1: no CHR ROM);
  every code is in `fceux/GAME-GENIE.md` (the build fails otherwise).
- `src/hacks.ts <dir>` → the Hacks chapter: 7 hacks, 5 clips (infinite energy beside the game at the
  run's hit 7 100; less and more damage on the status bar; invincibility at the second hit 7 402; the
  three jump codes side by side from Niagara's start; the hidden treasures coming out at 817-829). The
  clips are not yet seen by the user.

## 12. On the local xrom (not pushed)

- `~/xrom/src/content/games.ts`: the game with Run, Maps, Hacks and Objects chapters (credit: McBobX,
  TASVideos 7098M), `art` (the logo off the title screen by `~/xrom-art-prep` recipe `ducktales-2.json`,
  committed there; the cover, the hero and the font by `src/xrom-art.ts` from the run: the map's
  letters and the status bar's digits, no Q, X or Z in the cartridge's text); a `RELEASES` row
  (2026-11-22) in `src/components/site/model.ts`. Capcom's bio was already there.
- Files: `public/maps/ducktales-2` (`src/public.ts`, then `repack-maps-png.mjs`; the run packed to
  708 KB), `public/art/ducktales-2` (`src/previews.ts`: Scrooge's pogo breaking Mu's blocks for the run's
  card, Niagara's falls for the maps'; `src/objects-preview.ts`, `src/xrom-art.ts`, `tile-media.mjs`),
  `public/hacks/ducktales-2` (`src/hacks.ts`).
- Checked on :4100 (2026-11-22): the game page with its four cards, Run playing with the route and the
  camera window, Hacks with the clips and the groups, the Objects table. tsc and eslint have nothing on
  the changed files; the entry is prettier-clean.

## 13. The debt closed (2026-12-05)

- **The item shop** (`src/experiments/map-cursor.ts`, `src/experiments/pads-try.ts`): the screen is
  nametable data in bank 3 at `$B77F` (an RLE with an escape byte, `$CE6B-$CEB0`: escape, count, value;
  escape, 0 the end) and comes up **after every level's tally**, before the world map: the run loads it at
  8 292 (frame 8 300: "ITEM SHOP", the cursor on EXIT, $1 011 000) and leaves at once. The world map's
  cursor goes round the five places only (left/right/up/down ×1-4 from 8 420: Niagara, Bermuda, Egypt,
  Mu, Scotland). The shop's code (`$D7AF-$D914`): up/down move the cursor `$C3` in a column, left/right
  change the column (`EOR #$04`); the six places hold a thing's number at `$BB + n` (the run: `00 02 0C FF
  04 06 08`/`0A FF`); A buys: the price (bank 0 `$BD55,X`, five BCD digits of thousands, `$D27A`
  compares, `$D258` subtracts from `$0300-$0304`) and the thing (`$D8DC,X`):

  | place | thing | price | buying it (`$D8E8-$D91A`) | refused when (`$D83E-$D86C`) |
  |---|---|---|---|---|
  | 0 | CAKE | $150 000 | item 8 into the pocket `$D3 + $D2` | three things carried (`$D2` ≥ 3) |
  | 1 | SAFE | $50 000 | item `$0A` into the pocket | the same |
  | 4 | GOOD MOJO DOLL | $800 000 | a life (`INC $CE`) | 9 lives |
  | 5 | CONTINUE GLOBE | $500 000 | item 9 into the pocket | three carried |
  | 6 | SPECIAL ENERGY | $750 000 | one more dot (`$D0` + `$10`) | five dots (`$D0` ≥ `$50`) |
  | 6, then | a piece of the map | $1 000 000 | `$CB` bit 5 (`$D914`) | the piece had |

  The run buys twice (money drops, the FCEUX capture): SPECIAL ENERGY twice after Mu (32 062, 32 114:
  `$D0` `$30` → `$40` → `$50`) — then place 6 sells the map piece (`$BB+6` = `$0A` at 40 300) — and **the
  seventh piece of the map after Scotland** (40 329, $3 571 000 → $2 571 000, `$CB` `$CF` → `$FF`): the
  `$CB | $A0` of §8 is this purchase. Place 2 is EXIT (`$C4` = 2 returns, `$D7F4-$D7FA`).
- **The CHR's unpacking** (`src/chr.ts`): a level's list (bank 0's `$AE07 + 27 × level`, bank 5 `$BB28 +
  8 × level`) gives eight chunk ids, one per KB of the CHR-RAM; bank 1's `$8000,X` gives each chunk's
  bank and address; the chunk is an RLE with its own escape byte (`$CF3A-$CF8E`, `$D093-$D0AE`). Two
  patch lists follow (`$AE19`, `$AE1B + 27 × level`; `[address / 16, chunk]`, the first into the
  background's table: Egypt's and Mu's tiles `$70-$7F`). A chunk shorter than 1 KB leaves the screen
  before it under it: before every level that is list `$BB18`, whose tiles `$A0-$BF` the underground's
  short seventh chunk leaves. With these, `src/level-chr.ts` against the PPU 200 frames into each level:
  **0 bytes differ, every level**. The palette is the cartridge's too (bank 0's `$AE09 + 27 × level`,
  `$C212` → `$C7D0`, the fade-in's target): it differs from the PPU's only where the game cycles palette
  3 (`$BF8F-$BF9E`, every 8 frames: Bermuda's, Egypt's and the ship's entries 13-15). The maps are now
  drawn from the cartridge alone (`src/render.ts`): the same tiles; Bermuda's, Egypt's and the ship's
  palette 3 at the cycle's start; `src/check.ts 200` as before.
- **Music and effects apart** (`src/experiments/sound-writers.ts`, `src/take-pack.ts`): the driver (PRG bank
  0) writes every voice from `$8159/$8168/$818F/$8198` with the stream in X — 0-3 the music (pulse 1, pulse
  2, triangle, noise), 4-5 the effects (on pulse 2 and the noise); `$834D` silences the noise as an effect
  starts; `$8233-$8252` clears the chip as a song starts. The take tags them: music 201 177 writes,
  effects 66 790, 24 others (the reset's). The page's music and effects switches now take them apart.
- **`$CA` and the key `$30`** (`$8AD0-$8B2A`, the big chests' handler): struck, `$6C` becomes the red
  diamond `$2A`, `$6D` `$2E`, `$6E` the map piece `$2F` — or a diamond `$2B` when the level's piece is
  had (`$CB`) — and `$6F` the key `$30` — or a diamond when its `$CA` bit is set (`$84FA`: Egypt `$40`,
  Mu `$80`). The game reads `$CA` only by the level (`$8371`, `$8391`, `$87A1`, `$8520`, `$854D`: `AND
  $D3A4,Y` with Y = `$C8`): bit 6 is also the ship's own (level 6); bit 7 is read by nothing but Mu's chest.
- **The kinds left unclear** (`src/experiments/kind-moves.ts`): the arrow blocks `$7C-$82` are switches
  — pressed, they go down 16 px (`$82`: 12) and `$7D-$7F` send the trapdoor `$89`; `$98` rolls 101 px (a
  cart); `$73` and the hook's ring `$96` live together (12 371-12 930); `$3B` turns into `$52`, which
  runs 131 px (the rat). The names (src/kind-names.ts) say so.
- **The rooms' hidden 16 px** (`src/experiments/hidden-strip.ts`): every room's strip holds blocks of its
  own (it differs from the block row above it in 33 of Niagara's 33 rooms; 134 breakable `$EC` there), no
  list entry is ever placed in it, and the screen never shows it: on the map a room is its top 240.
- **What the run never shows** (`src/run-seen.ts` → `out/levels/unseen.json`, the page's "not in the
  run" layer, hatched): the field's window over every shown frame, 16 × 16 cells: Niagara 24.6 % of its
  rooms' cells never on screen, Bermuda 28.7 %, Egypt 40.2 %, Mu 31.2 %, Scotland 22.3 %, the underground
  58.0 %, the ship 85.3 % (it uses only two room rows). Each room's **top 48 px** are among them: with
  the camera at a room's top, the status bar and the split cover lines 0-50.
- **The developers' debug mode** (`src/experiments/debug-mode.ts`): the game reads `$D8` in three places
  and no instruction of the cartridge writes it. Held at 1: the run's hits at 7 100 and 7 402 take
  nothing (`$F211`); pad 2's A goes to the next level and B to the one before (`$C298-$C2C7`: from frame
  1 000, presses at 1 200, 1 400, 1 600 → `$C8` 1, 2, 1, each level restarted); Select freezes the game
  (`$C059-$C073`, `$D9`): from 2 000 to 2 100 Scrooge stays at x 430 (100 frames held at `$C075`) where
  the game takes him to 577. A RAM cheat in cheats.json and GAME-GENIE.md ("debug").
- **The known codes measured** (`src/experiments/hack-try.ts`):

  | code | by | measured |
  |---|---|---|
  | ESKTNPSZ EIXTXZSZ | Cyperium | Niagara, Right from 2 000: the game stops at x 501 by 2 120, with them 548 (into the wall) |
  | APOTOGZK SZEVVGVA | Cyperium | the run's fall into Mu's pit (29 144, `$9F` → `$42`): the game loses a life (2 → 1); with them Scrooge stands at the pit's bottom (y 1535, `$9F` 2), 2 lives |
  | IEKSPLPA / PEKSPLPE | Galoob | the run's first small diamond (1 253): the level's money `$0309` 0 → 1, with them 5 / 9 |
  | PAXSPZAA | Galoob | the new game's money cells `$0300-$0306` all 1 (the game's 0) |
  | AEEGTEVP OZESYTEN | nolberto82 | from power-on with no pads: the screen after the copyright comes at frame 43 for 179 |
  | `$00AF` = 2 | VisitntX | the run's hits at 7 100 and 7 402 take nothing (`$30` stays) |
  | `$00CE` = 9 | Ugetab, Rune | Mu's death (29 240): the game's lives 2 → 1; held, they read 9 |
  | `$00CF` = `$30`, `$00D0`/`$00CF` = `$48` | Rune, Ugetab | the hits: the energy reads `$30` / `$48` throughout |

  The page's notes (the "Info/Note" buttons, read 2026-12-05 in the browser pane): the land money's
  ("turn it off to pass the score tallying"), the RAM invincibility's ("character flickers"), the pits'
  ("rarely you fall through and wrap to the top; quicksand can trap you") and the walls' ("you need the
  cane to push against walls"). Ugetab's items (`$D2-$D5` = 3, 8, 9, `$0A`) and equipment (`$D1` = `$0B`)
  are the shop's pocket and Gyro's bits (above, §8); not clipped.
- **cheats.json** (`src/cheats.ts`): 18 cheats, 23 Genie codes and the debug mode's RAM cell; the Hacks
  chapter (`src/hacks.ts`): 12 hacks, 7 clips (walls and pits new).
- **xrom**: the title as the game plays it (`src/title-art.ts`: from power-on, Start at 300, frames 350-709,
  48 different, 7 KB, `art.title`); the share picture `og.png` (`src/og.ts`: the logo, Scrooge, Niagara's
  falls and Scotland's castle); the logo's cut keeps no line of the title's border (`src/xrom-art.ts`).

## Debt (2026-12-05)

- **Sources not read**: TCRF's and Data Crystal's pages for the game answer the app's browser with a
  bot check ("Just a moment…", 403, 2026-12-05): not got round; the user can open
  https://tcrf.net/DuckTales_2_(NES) and https://datacrystal.tcrf.net/wiki/DuckTales_2 in the browser pane
  so they can be read. The Galoob code book's scans are not read.
- **The hack clips** are not yet seen by the user (§11, the new walls and pits clips too).
- **Names**: several are still "a guess from the picture" (src/kind-names.ts).
