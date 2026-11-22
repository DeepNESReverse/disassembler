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
  B (5 050), D (9 407), F (14 212), G (17 061), G again after the map (21 948: the scene where Gadget
  joins, `runs/stills/f-22025.png`), H (22 892), I (26 116), J (30 960) — the eight zones of the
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
  `$31` is not a zone in play (`level.ts inPlay`: its bit in `$38/$39` not yet set — the scene where
  Gadget joins after G, frames 21 948-22 891, and the ending) or before the zone's start has loaded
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
