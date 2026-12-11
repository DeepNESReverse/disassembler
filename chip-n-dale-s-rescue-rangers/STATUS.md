# Chip 'n Dale Rescue Rangers (USA) — what is known, and the experiment behind each claim

Cartridge: `Chip 'n Dale - Rescue Rangers (USA)` (Capcom, 1990), mapper 1 (MMC1), 128 KB PRG, 128 KB
CHR, read in place from `~/roms/dendy/nes` (`src/rom.ts`, `CHIPNDALE_ROM=` to change it; never copied
here). The speedrun is Aglar's one-player TAS, TASVideos publication **1816M** (submission 3166S,
09:54.37, FCEU 0.98.28, 22 212 rerecords), `fceux/aglar-chipndalerescuerangers-1p.fm2`, 35 721 frames,
pad 1 only, no four score. It is used only for where a player goes.

**Why this run** (decided alone, 2026-11-22, the user away): no published or submitted run on the site
goes through every zone. Both current publications (1816M, one player; 6036M, two players, BizHawk)
take the shortest way, 8 zones of 11: 0, B, D, F, G, H, I, J — A, C and E are left out. The
one-player run was taken: FCEUX's own `.fm2` (no conversion), one hero on the maps. Zones A, C and E
are drawn from the cartridge all the same (§4); a run through them is in the debt list.

## 1. The cartridge is the TAS's

- Our `~/roms/dendy/nes` file: SHA-1 `8f99e72354ed75469290d3f997cff6c9e393a781`, MD5
  `5b36cb8f2ebaac205b9b72e5c8a80dec`; a NES 2.0 header `4E 45 53 1A 08 10 10 08 00 … 01` (mapper 1,
  8 × 16 KB PRG, 16 × 8 KB CHR, default expansion device 1 = standard pads).
- PRG+CHR (past the header): SHA-1 `bd21b1c548f183a136b1357a283e46f73702d08d`, MD5
  `f0ed8c6d65164f761908bc892c01c65a`. PRG alone `28ddca5d299e…`, CHR alone `37a729021173…`.
- TASVideos lists the run's ROM as `Chip 'n Dale Rescue Rangers (U) [!]`. The movie's own header holds
  the MD5 FCEU took of the PRG+CHR it ran (`romChecksum base64:8O2MbWUWT3YZCLyJLAHGWg==` =
  `f0ed8c6d…`): ours.
- FCEUX gets a copy with a plain iNES 1 header (`4E 45 53 1A 08 10 10 00` and zeros), written outside
  every repo as `~/roms/tas/Chip 'n Dale - Rescue Rangers (USA) (iNES).nes` (SHA-1 `39a5fdb7efd4…`,
  MD5 `785b8003d146…`), as with the other games: the emulator the TAS was made on knew no NES 2.0.
  FCEUX 2.6.6 reports the same cartridge MD5 `f0ed8c6d…` (`fceux/capture_fceux.log`).

## 2. FCEUX plays the movie to the end

- `capture.sh` (FCEUX 2.6.6, 2026-11-22, unattended, 40 s) played all 35 721 frames: the last `f` line
  is 35 721; 388 frames lagged. Row 0 of the movie is `|2|…` (a hard reset on the power-on).
- **The zone cell is `$0031`** (`src/experiments/capture-rare-cells.ts`, then
  `src/experiments/capture-areas.ts`): `$00`-`$0A` the zones 0, A … J; `$0B` the map of zones 0-G,
  `$0C` the second map (H, I, J), `$0D` the "ZONE x CLEAR! GET READY!" card. The run goes 0 (85),
  B (5 050), D (9 407), F (14 212), G (17 061), G again after the map (21 948: a scene with Gadget, `runs/stills/f-22025.png`), H (22 892), I (26 116), J (30 960) — the eight zones of the
  author's notes.
- **The zones cleared** are bits in `$0038/$0039` (zone n = bit n of `$0038`, n − 8 of `$0039`):
  `$01, $05, $15, $55, $D5`, then `$0039` `$01, $03`; **`$0037`** is the last zone cleared (2, 4, 6, 7, 8,
  9, `$0A` on frame 34 760).
- The ending's own screen is reached: `src/experiments/run-stills.ts` on this NES (§3) shows the
  Rescue Rangers' picture with "THE RESCUE RANGERS! – END" on the movie's last frame
  (`runs/stills/f-35720.png`).

## 3. The run in step with FCEUX on the headless NES

`src/sync.ts --off 0 --at240` plays the movie's pads here and compares `$0010-$07FF` but the stack page
as each FCEUX frame ends: **2 frames of 35 719 differ, one cell each, and the next frame is the same
again** (19 490 `$0370`, a byte of the nametable buffer; 31 048 `$0024`). `new Run(); run.to(f)` is
the game as FCEUX had it after movie frame f.

- With RoboCop 3's machine (the other MMC1 game here; `runs/rc/`) the run kept step for 18 737 frames
  and parted for good at 18 738, where this NES lagged a frame FCEUX did not
  (`src/experiments/lag-frames.ts 18700 18760`).
- **Why**: the game is a scheduler of four tasks (`$80-$8F`, four bytes each: state, frames to wait, the
  stack pointer). A task yields with `JSR $FF04` (wait a frame); `$FE90-$FEA5` scans the tasks until
  one is ready, and only the NMI (`$C0A1-$C0BD`) makes one ready. The main task's work is flagged by
  `$9A` (`$C843` 0, `$C848` 1); an NMI that finds it set skips the picture's update (a lag frame).
  - The trace capture (`CAPTURE_TRACE=18736:18737`, `fceux/trace/`) beside this NES
    (`src/experiments/trace-segments.ts`: both stepped from the NMI, the idle scan skipped) agrees
    instruction for instruction outside the scan; but where the NMI interrupts the scan sets where it
    starts again, so after it the work runs up to one scan (−61 … +32 cycles) apart. On frame 18 737
    the work ended on line 240 here, in time in FCEUX: the next frame lagged here alone.
  - From the power-on (`CAPTURE_TRACE=1:30`, `fceux/trace0/`) the scan's exit moved one cycle a frame
    against FCEUX's (−32 276, −32 275, −32 274 …): this NES's CPU sat against the PPU otherwise than
    FCEUX's.
- **What stands**: TMNT III's `src/machine.ts`, `run.ts`, `sync.ts`, `movie.ts`, unchanged but for the
  movie's name — FCEUX's power-on (the CPU starts at its line 240, no reset sequence, the PPU dead for
  two frames) and its dot clock for the NMI and the `$2002` flag (TMNT III's STATUS §3). Its MMC3
  parts do nothing on the MMC1 (no `scanline`, no `irq`).
- Stills of every zone change + 120 frames: `src/experiments/run-stills.ts` (`runs/stills/`).

## 4. Where a zone lies in the cartridge (`src/level.ts`)

- **The screen builder** (`$DF8A`, fixed bank; found by `src/vram-origins.ts 84 400` — every
  nametable byte goes through the NMI's buffer copy `$C12D` from `$0360-$03FF` — and
  `src/experiments/rom-readers.ts 84 140`, the cartridge reads by instruction):
  - `$E06B`: a screen number from the zone's grid, `($32),Y`, made a pointer `$7FC0 + 64 × screen`
    (`$26/$27`); `$E01B` puts PRG bank 0 at `$8000` for tile sets 0-5, bank 1 for set 6.
  - `$E033`: `($26),Y` with Y = `$24` (0-63) a macro number `m` → `$B6E0 + 4 m`;
    `$DF92` then puts the tile set's bank (`$36`) at `$8000`.
  - `$DFAA`: the macro's four blocks (`$E04F` = buffer places 0, 2, 8, 10: top-left, top-right,
    bottom-left, bottom-right); `$DFE9-$DFFB`: block `b`'s four tiles from `$BAE0/$BBE0/$BCE0/$BDE0 + b`;
    `$DFAD`: `$BEE0 + b`, whose low two bits are shifted into the attribute byte `$10` (`$DFD8-$DFE5`)
    and whose high nibble goes to `$11/$12` (the blocks' kinds; `$E008`: the screen's eighth macro
    row keeps only its top half: a screen is 7½ macros = 240 px high).
  - `src/experiments/rom-readers.ts 5114 5130` (zone B, set 1) and `22908 22930` (zone H, set 6):
    the macros and blocks come from bank 1 and bank 6, the screens from bank 0 and bank 1.
  - **The palette is `$BEE0`'s low two bits**: `src/experiments/attr-probe.ts 17300 17600` lists
    the palette the PPU shows per block byte and place in the macro — always `attr & 3`
    (bits 4-5 or 6-7 gave 50-90 % of tiles wrong in §5).
- **The zone's tables** (`$E096`, indexed by `$31`; 15 entries: the 11 zones, the maps, the
  "clear" card): `$E287/$E296` → `$32/$33` the grid of screen numbers, `$E2A5/$E2B4` → `$34/$35` a flag
  byte per grid cell, `$E1F1` → `$36` the tile set, `$E200` → `$22/$23` the first cell, `$E21E` → `$2C`
  the grid's width − 1, `$E23C` → `$1B` the background's CHR bank (NMI `$C050`: `$1B & $1F` to the
  MMC1's CHR 1, 4 KB at PPU `$1000`; `src/experiments/mapper-writers.ts 4960 5130` shows `$FF4B` write
  `$13` for zone B), `$E24B` the first palette (`$E0F8 JSR $C2F7`: 16 bytes from `$C344 + 16 p` to
  `$0300/$0320`).
- **The grid**: zone 0 is 7 screens wide and 6 high; the others 8 wide (A: 3), 3-5 high. A cell 0 is
  empty. The camera's cell is `$22` (§5).
- **Transitions**: a flag's low five bits, when not 0, name an entry of the tables at `$E662`
  (the cell it leads to, `$22`), `$E67A` (`$FB`), `$E692` (`$FD`), `$E6AA` (sprite CHR `$1A`),
  `$E6C2` (background CHR `$1B`), `$E6DA` (palette), `$E6F2` (sprite palette) … (`$E590-$E5F1`). The
  run's palette loads (`src/experiments/palette-loads.ts`) are all at a zone's start (`$E0F8`) or
  at a transition (`$E5E9`): zone 0's cell 13 (flag `$C1`) leads to cell 0 (the laboratory row,
  frame 2 809), cell 5 (`$C2`) to cell 20 (3 674) and cell 20 (`$98`, entry `$18`, read one past the
  24-byte tables) to cell 18, the boss's room (palette 19, frame 3 913).
- The flags' high bits are about the camera, not about which screens join: the pairs of cells the
  run scrolls between (`src/experiments/scroll-pairs.ts`) have every combination of them (zone F's
  shaft is four cells with flags `$99, 0, 0, 0`).

## 5. The zones against the game, every 10th frame of the run (`src/check.ts 10`)

- **The camera** (`src/camera.ts`): the cell `$22` (the left screen sideways, the top one up and down)
  at (cell % width) × 256, ⌊cell / width⌋ × 240, plus the scroll. `src/experiments/camera-probe.ts
  150 4400 97` matched the screen against the zone at `$22` and ± a screen with the PPU's own
  scroll: 98-100 % of tiles at offset 0 on every frame. The RAM's `$22/$FC/$FA` are the *next*
  frame's (frame 1 470: `$22` 22 and `$FC` 255 while the picture showed cell 23 at x 1), so the
  camera is the point nearest the RAM's whose x mod 256 and y mod 240 are the first line's scroll.
- **The looks** (`src/looks.ts` → `out/levels/looks.json`): the look (palette, background CHR bank)
  the camera had most often on each cell. The run shows every screen of zones 0, B, F, G, H, I, J
  and 26 of D's 27; zones A, C and E (never played by the run) take the zone start's and the
  transitions' own looks, spread to neighbouring screens along the rows, then the columns.
- `src/render.ts` → `out/levels/<zone>.png`, the grid with empty cells transparent.
- **The check** (`src/check.ts 10`, `runs/check-10.txt`): every tile wholly in view on lines drawn
  with one scroll, tile and palette at two points, against the decoded zone; frames skipped while
  `$31` is not a zone in play (`level.ts inPlay`: its bit in `$38/$39` not yet set — the scene with
  Gadget after G, frames 21 948-22 891, and the ending) or before the zone's start has loaded
  its palette (`$E0F8`: the map still on screen, e.g. 5 050-5 114). A mismatch is tagged with the
  instruction that last wrote the byte (through the `$0360` buffer: its filler).

  | zone | frames | tiles differ | of | who wrote them |
  |---|---|---|---|---|
  | 0 | 436 | 780 | 410 060 | `$E8A2-$E8B4` (one block redrawn) |
  | B | 366 | 4 742 | 344 310 | `$87B5`, `$FAD1-$FADD` (the taps' water), `$E8A2-$E8B4` |
  | D | 416 | 1 440 | 367 126 | `$E8A2-$E8B4` |
  | F | 222 | 2 162 | 209 640 | `$E8A2-$E8B4`, `$DDFD` (palette) |
  | G | 393 | 2 904 | 369 240 | `$E8A2-$E8B4` |
  | H | 265 | 3 264 | 248 904 | `$E8A2-$E8B4`, `$DDCE` |
  | I | 418 | 2 458 | 393 510 | `$E8A2-$E8B4` |
  | J | 465 | 66 173 | 438 950 | `$802A`, `$C1E0`, `$9441`: Fat Cat's room, the boss drawn in the background (cell 7, frames 34 180 on) |

  `$E89F-$E8B7` redraws a single block from the tables at `$BAE0-$BFDF`
  (`src/experiments/rom-readers.ts 14380 14420 bae0 bfdf`): a crate or a flower taken leaves the
  empty block behind; the maps show the cartridge's own blocks.

## 6. The run on the maps (`src/take-pack.ts`, `src/maps.ts`, `src/play/`, port 4352)

- `src/maps.ts` → `out/levels/maps.json`: the page's levels are the 11 zones in the game's order,
  each the zone's whole grid (`out/levels/<zone>.png`).
- `src/take-pack.ts` → `out/levels/take.bin.gz`, `tas.json`: per movie frame the page level, the
  frame's place on the map (the camera, `src/camera.ts`), the PPU's state at line 140, the CHR banks
  line by line, the sprite memory, the palette, the nametables and the frame's sound-chip writes. A
  frame is shown on the map when the zone is in play (`inPlay`), its start has loaded the palette
  and more than half of the frame's tiles agree with the map there: **28 866 of 35 721 frames**
  (zone 0 4 363, B 3 658, D 4 164, F 2 219, G 3 933, H 2 643, I 4 179, J 3 707).
- **Chip's place** (the route): `$0500:$04F0` is his x across the zone's grid and `$0520` × 240 +
  `$0510` his y down it (`src/experiments/cells-over.ts 150 400 25 …`: `$04F0` grows by 45 px every
  25 frames as he walks right from x 65 at the start, `$0500` counts the screens 0, 1, 2; `$0520` is
  5 on zone 0's bottom row, `$0510` = `$B4`, the street's floor line). On the page the route runs
  under his sprite in the camera window (checked by eye at 1× on zone 0's street, frame ~480).
- `src/play/server.ts` (port 4352, launch.json `maps-chip-n-dale-s-rescue-rangers`) serves the shared
  page (`libs/maps-run`, at `c155ca6` — the commit every other game here uses; it is not on the
  xrom-maps-run remote yet, so the submodule was fetched from TMNT II's clone) with
  `src/play/player.js`: the whole frame (240 lines, no status bar) drawn as the PPU draws it.
- `src/public.ts <dir>` → the static folder for xrom (no ROM: 92 of 128 CHR banks, the run packed
  to 511 KB, the route to 8 KB); `src/previews.ts <dir>` → `run.mp4`/`run.png` (Chip on the wires,
  frames 2 000-2 300) and `maps.webp` (zone 0's wires over its street).
- **Not done yet** (debt): the sound's writes are not told apart as music and effects (the page's
  two switches play the same); zones A, C and E have no run.

## 7. What the zones place (`src/objects.ts`)

- **Slots**: 16, arrays at `$0400 + slot` (`$0400` flags, `$0420` picture, `$0440/$0450` screen y/x,
  `$04D0` live (bit 7), `$04E0` handler, `$04F0/$0500` x, `$0510/$0520` y, `$0570`, `$0590` the list
  entry). Slot 0 is Chip, 1 Dale, 2-5 what they carry or throw, 6-15 what the lists place
  (`src/experiments/cells-over.ts` and a RAM dump of frames 2 150-2 170; `src/who-writes.ts 100 700
  596 59f` / `4e6 4ef`: `$C23E` clears `$0590-$059F` to `$FF` at a zone's start, `$8163` of PRG bank 4
  writes the handler).
- **The lists** (bank 4, `$8000`): per zone six pointers — x high (the screen across the grid,
  `$8193/$81A2`), x low (`$81B1/$81C0`), y high (the grid row, `$81CF/$81DE`, compared with the
  camera's row `$FB`), y low (`$81ED/$81FC`), kind (`$820B/$821A`) and one byte per grid row
  (`$8229/$8238`). Each zone's lists lie one after another (x high, x low, y high, y low, kind), so
  a list is (x low − x high) long, its last entry `$FF` everywhere (the end mark). Zone 0 75 entries,
  A 30, B 72, C 56, D 96, E 73, F 40, G 82, H 52, I 44, J 70.
- `$80FA-$818F`: an entry not already in a slot takes a free one of 6-15 (kind `$53` always slot
  2), its place to `$04F0-$0520`, and the kind's record of four bytes at bank 4's `$9028 + 4 kind`:
  flags (`$0400`, bit 6 to `$04D0`), handler (`$04E0`), picture (`$0420`), `$0570`.
- **Against the run** (`src/experiments/spawns-check.ts`, the FCEUX capture): every time a slot
  takes an entry its place is the list's and its handler the kind's record's — 515 of 515 in the
  eight zones played, but for 10 at frames 1-6 (the power-on RAM, before the game runs).
- **Starting any zone** (`src/experiments/zone-start.ts`): the game's start sets the zone with
  `$C60A LDA #$00 / STA $31`; the value at `$C60B` (Game Genie, compare `$00`) is the zone. A, C, E
  and J started from the title: `$31` 1, 3, 5, `$0A`, Chip in the zone's first screen
  (`runs/zone-start/`).

## 8. The objects table (`src/objects-table.ts` → `out/levels/kinds.json`, `kinds/`)

- The sprite drawer `$8100` (bank 5) is called with the slot in X; it writes the slot's sprites to
  `$0200` at `$819A-$81BE`. So a sprite belongs to the slot whose drawer last wrote its tile (exec
  hook at `$8100`, until its `RTS` at `$8135` or `$81D7`). A slot from a list is keyed by its entry's
  kind; one that came from no entry (thrown, carried, sent) by its handler (`h` + hex).
- The run draws 94 of the kinds; the rest (zones A, C and E, never played) are drawn by putting the
  kind's record in slot 15 in the middle of the screen of the zone started from the title. `$3D` and
  `$3E` (zone E) draw nothing that way.
- Names (`src/kind-names.ts`) read off the pictures: 96 rows — Chip, 26 enemies, 17 bosses and their
  parts, 21 things to pick up, 17 hazards, 9 shots, 5 others. The table's offsets of each picture
  from its slot's place (`$0450/$0440`) go to `out/levels/kinds-raw.json` for the items layer.
- `src/objects-preview.ts` → `objects.webp`, the chapter's card.

## 9. The items on the maps (`src/items.ts` → `out/levels/items.json`, the page's layer)

- **Crates hold things**: every entry of the kinds `$0B-$0F` (handler `$3B`) lies on a block of the
  map whose kind (the high nibble of `$BEE0 + b`) is `$F` — the crate blocks, 208 of 208
  (`src/experiments/under-entries.ts`). So the lists
  place what lies under a crate: `$0B` flower (118), `$0C`/`$0F` star, `$0D`/`$0E` acorn. The
  crates themselves are blocks of the map; the loose flowers too (picked up through `$E89F`, the
  single-block redraw of §5).
- The other items: `$09` apple (14), `$0A`/`$1A` star, `$10-$18` big red crates (19, each kind its
  own handler `$55-$5C`), `$53` the red ball (one in most zones). 288 in all.
- `taken`: the frame its slot let it go with Chip's middle within 24 px and it never came back
  (the FCEUX capture). The speedrun takes almost nothing: one flower, one star, one acorn, one big
  crate.

## 10. The known codes (`fceux/KNOWN-CODES.md`, `src/known-codes.ts`, `src/experiments/hack-try.ts`)

- **Gathered** from GameHacking.org's page for this cartridge (https://gamehacking.org/game/29235,
  CRC32 `8BF29CB6` = FCEUX's for ours): 136 entries, read in the app's browser pane (scripts get a
  403). The page's notes were not opened; the Galoob book scans, TASVideos' resources, Data Crystal
  and TCRF were not read (debt).
- **Against the cartridge** (`src/known-codes.ts`, `runs/known-codes.txt`): of 121 Game Genie
  codes 120 have their compare byte at their address in this cartridge — the fixed bank for
  `$C000-$FFFF`, one or more of banks 0-6 for `$8000-$BFFF`. Galoob's "Freeze ditz" `ATSOYKSL`
  (`$945F` = `$60` if `$BD`) matches no bank. Banked codes whose compare is in two banks:
  "Infinite/Less Zipper Time" (`$895F`, `$891D`: banks 2 and 6), "X-Ray Vision" `ENKESLEI`
  (`$8BCD`: banks 4 and 6); Dave Allwein's six-letter `VITALE` takes in every bank at `$8063`.
- **Measured** on the headless NES (`src/experiments/hack-try.ts <set> …`, the game beside the game
  with the code; hearts are the sprites `$0208/$020C/$0210` at y `$18`, `$F8` once lost — the hit
  routine `$D07A` hides the last one shown, `$D131,X` its place):

  | code | by | patch | measured |
  |---|---|---|---|
  | AOEITEEN | Galoob | `$D085 LDA #$F8` → `#$18`: the lost heart stays on its row | run 1 900-4 600: the game 3 → 2 (2 042) → 1 (2 242) → 0 hearts, with it 3 throughout |
  | ESSEZAEY | VisitntX | bank 5 `$80DA BEQ` → `BNE`: the blinking timer `$5E,X` (60 after a hit, `$D0C7`) is never counted down | run 1 900-4 300: 3 hearts throughout |
  | GAOITXOO | Ramdemann | `$D216 STA $05A0,Y` → `NOP`: the life count `$05B6` (a tile, `$82` = 2) is not lowered | zone 0 from its start with one heart, Right held: the game `$82` → `$81` at the death (~540), with it `$82` |
  | ZEXKNPTE | Galoob | `$C9AE LDA #$06 / STA $0560,X` (the jump's speed) → `#$0A` | zone 0's start, A 20 frames: up 146 px for 67 |
  | AAKGSGPA SXXKEOZA | Abystus | `$CC44 LDA #$01 / STA $54,X` → `#$00`; `$C9A8` | A again in the air: up 60 px more from the first jump's way down |
  | EIEVVTEY EIUVVTEY | Mezmorize | the wall tests `$EE0E`, `$EE3E` (`BEQ` → `BNE`) | zone 0's start, Right held: the game stops at x 216 (crates), with it x 453 by frame 480 |
  | ENUGZAEI | Mezmorize | the NMI's task counters `$C0B2` (`BNE` → `BEQ`) | Right held: 27 px in 30 frames for 53 |
  | ESOAGAEY | Mezmorize | bank 4 `$8094` (`BEQ` → `BNE`): the spawner never walks the list | run 100-2 100: no slot 6-15 live, for 2-8 in the game |
  | GEKTTIAA VVKVASTU TUKVGSVV SXKVPISA | Letzter_wunsch | `$E5C6-$E5CC`: the boss's hit count `$EE` starts at 4 | zone 0's boss: `$EE` 4 at the fight's start, the zone cleared on 4 270 for 4 510 |

  Bank-checked over the whole run (`src/experiments/addr-reads.ts 80da 8094`): `$80DA` reads `$F0`
  only in its own bank (8 KB bank 10), `$8094` `$F0` only in bank 8 — the two banked codes take
  nowhere else.
- **Tried without a visible effect** (debt): "Hit Anywhere" (Abystus, three codes) changes nothing in
  zone 0's boss fight; "X-Ray Vision (alt)" `ENSEXLEI` shows nothing different at zone 0's start
  (`src/experiments/hack-still.ts xray 260 --zone 0`); "Select Button Shows Debug Mode" `PEOAXOGA`
  adds the letters `BCD RST UVE` to the Select screen (`runs/hack-still/debug-on-300.png`) — what they
  do is not explored.
- The other ~100 known codes are bank-checked only (`runs/known-codes.txt`), not measured.

## 11. Our own hacks (`src/hack-sets.ts`, `cheats.json`, `fceux/GAME-GENIE.md`, `src/hacks.ts`)

- **Start in any zone**: `$C60A LDA #$00 / STA $31` is the game's start (§7); the value at `$C60B`
  (compare `$00`) is the zone — `PAEKLTAA` … `ZAEKLTAE` for A … J. The same byte as hybrid's
  template `?AEKLTA?` on GameHacking.org (its second code, `?AEGGVL?` at `$C604`, the map's
  `LDA #$0B`, is not needed); found again here and credited to him.
- **Runs faster**: a step sets the speed `$0540:$0530` to 1.`$CC` px a frame (`$C909-$C910`); `$F21E`
  adds it to the x each frame (`src/who-writes.ts 250 254 4f0 4f0`). `$C90F` 1 → 2 (`ZAEKNPPA`,
  2.8 px) or 3 (`LAEKNPPA`, 3.8 px). Zone 0's start, Right held: x 24 → 191 in 45 frames for 24 →
  103; the camera follows (`$FC` moves from frame 285).
- `src/cheats.ts` → `cheats.json`: 21 cheats, 26 codes, ROM `bd21b1c5…`; every code is in
  `fceux/GAME-GENIE.md` (the build fails otherwise).
- `src/hacks.ts <dir>` → the Hacks chapter: 10 hacks, 8 clips (energy, invincible, jumps, walls,
  run, slow, no enemies, boss at one hit) and ten stills of the zone starts. The clips are not yet
  seen by the user.

## Debt (2026-11-22)

- **A run through zones A, C and E**: no TAS goes there (§1). Their maps are drawn and their looks
  inferred (§5); the page has no run on them.
- **Music and effects apart** on the maps page: the sound's writes are not tagged by the driver's
  slot yet (§6).
- **Known codes**: the notes on GameHacking.org, the Galoob book, TCRF, Data Crystal not read; ~100
  codes bank-checked only; "Hit Anywhere", "X-Ray Vision", the debug mode's letters to explore; the
  Lua-script group is empty.
- **The `$0E` "acorn in a crate"** is drawn grey (flashing) — another picture may suit it; `$3D/$3E`
  (zone E) were never drawn.
- **The big red crates' handlers `$55-$5C`**: what each gives is not read.
- **xrom**: no title animation (`art.title`), no share image for the maps; the Capcom bio is unchecked.

## 12. On the local xrom (not pushed)

- `~/xrom/src/content/games.ts`: the game with Run, Maps, Hacks and Objects chapters (credit: Aglar,
  TASVideos 1816M), `art` (logo, cover and heroes from `~/xrom-art-prep/out/chip-n-dale`, the recipe
  `chip-n-dale.json`; the font from the cartridge by `src/xrom-art.ts`: the "ZONE x CLEAR!" card's
  tiles, digits `$80-$89`, A-Z `$8A-$A3`, `!` `$A9` in CHR bank `$1D`, ink colour 1); a `RELEASES` row
  (2026-11-22) in `src/components/site/model.ts`; Capcom's bio in `src/components/site/bios.ts`
  (two Wikipedia sources, `checked: false`).
- Files: `public/maps/chip-n-dale-s-rescue-rangers` (`src/public.ts`, then `repack-maps-png.mjs`),
  `public/art/chip-n-dale-s-rescue-rangers` (`src/previews.ts`, `src/objects-preview.ts`,
  `src/xrom-art.ts`, `tile-media.mjs`), `public/hacks/chip-n-dale-s-rescue-rangers` (`src/hacks.ts`).
- Checked on :4100 (2026-11-22): the game page with its four cards, Run playing with the route and
  the camera window, Maps, the Objects table (zones counted 1-11 by the table: its intro says which
  is which), Hacks with the clips and the zone stills, `/studios/capcom`. Prettier, eslint and tsc
  have nothing on the changed lines.

## 13. The zones joined as a player walks them (`src/compose.ts`, the page's "rooms joined" switch)

The cartridge lays a zone out as a grid of screens, and a door or a gap takes the player to a screen
far off in it (zone 0: the end of the wires, cell 13, to the laboratory's first screen, cell 0,
three rows up and six screens left). The page now shows either: the grid as the cartridge has it, or
the zone joined — each room a door leads to laid right of the door's screen (the user, 2026-12-11:
"входишь в щель, и дальше экран должен стоять справа … через переключатель").

- **Rooms, from the camera's own tests** (fixed bank): right `$DA02-$DA09` — from cell `$22` only if
  the flag of `$22 + 1` has bit 6; left `$DA5C-$DA62` — while the flag of its left cell `$22` has
  bit 5; down `$DAAF-$DAC1` — whenever the cell below holds a screen; up `$DB23-$DB27` — not across
  out of a cell whose flag has bit 7. Down has no flag (the player's fall drives it: `$DB50`/`$DB6F`
  test no place), so two cells one above the other are one room unless the lower one's flag has
  bit 7. (§4's "the high bits are about the camera" stands: these are its scroll stops.)
- **Against the run** (`src/experiments/rooms-check.ts`, the FCEUX capture): 149 pairs of cells the
  camera scrolls between, 148 in one room; the one apart is zone D's cell 0 and the empty cell 1
  (frame 13 098: the dark boss room, which `$D9F6` lets scroll on its own terms). All 23 jumps of
  `$22` that are not a scroll (the doors) go from one room to another.
- **Doors** (a flag's low five bits, §4): the start's room keeps its place; breadth-first from it,
  the room of each door's target is laid with the target right of the door's screen, and moved up or
  down by pixels so that the holes line up (the user, 2026-12-11, zone H: "надо выровнять
  отверстия"): where Chip comes out — the transition's own `$E73B,X` (x) and `$E723,X` (y),
  `$E5D8`/`$E5CF` — lies level with where he goes in.
  - **Where he comes out**: `src/experiments/door-points.ts` (every jump of his place of more than 64
    px in a frame of the capture: 19 doors) — his first place after each door is the tables' x and y,
    19 of 19.
  - **Where he goes in**: the door's own blocks — kind 5 (`$BEE0` high nibble) in the door's screen;
    he stands 12 px above the top of the block under them (at 18 of the 19 doors the run takes, his
    place before the jump is 12 px above the first solid block under him; the 19th was mid-jump). At
    16 of the 17 doors with such blocks the run goes in at exactly that height; at zone G's door 23 the
    run goes in mid-jump 8 px above it. Without door blocks (zone 0's door 20, zone I's door 5) where
    the run went in (`out/levels/doors.json`); for a door neither has, a hole in the wall at x 200,
    else a floor there. Zones A, C and E (no run) all have door blocks.
  - Only if the room would lie over another there and the target is the door's neighbour in the grid
    already does it take the grid's own place beside the door's room (zone J: the door at the bottom
    row's end leads to the screen right above it, and that room runs left from there over the
    start's). Else a room that would lie over another moves down a screen at a time. (First the
    grid's place won whenever the target was a neighbour: zone G's slot machine stood over the casino
    with no way to it — the user, "а чего тут так?"; now it is right of its door, and so is J's Fat
    Cat.)
  - The joined map is as big as its rooms. Zone 0: wires → laboratory (cells 0-5) → the room with the
    big crate (20) → the boss (18), the floors level at each door; B, C, D, E, G, H, I likewise, F's
    shaft right of the factory floor, J as in the grid but Fat Cat right of his door.
- **Out**: `out/levels/compose.json` (per zone the rooms and their moves), `out/levels/<zone>-joined.png`;
  `maps.json` gives each zone's `joined` picture; the take has the frame's place on the joined map at
  bytes 92-95 (`take-pack-layout.ts JOINED`: moved with the room under the frame's middle);
  `out/levels/tas-joined.json` the route moved with the room of each point's screen; `items.json`
  `jx`, `jy`.
- **The page** (`src/play/player.js`): the switch "rooms joined" (on when the page opens, the
  viewer's choice kept in the browser) swaps the picture, the route (`reloadTrail` of the shared
  page with the other file), the items and the frame's place at once. Checked on local xrom
  (2026-12-11): zone 0 joined, the run past the door at frame ~2 809 has its window in the
  laboratory right of the wires' end; off, the same frame in the grid's top row; the route on the
  joined laboratory; zone G at the boss (frame ~20 650): Chip at the dark doorway, the slot machine's
  room right of it; zone H past its door (frame ~24 400): the two holes on one floor line, the frame's
  window on the joined room with no step.
- **The workshop's page on port 4352** did not answer once started from the app (2026-12-11): its
  process sat in `open()` on the cartridge — `~/roms` is now a link to `/Volumes/Work`, and macOS
  holds a process the app starts until access to that volume is allowed. The same server started
  from a shell serves at once. The public page (no ROM) works.
