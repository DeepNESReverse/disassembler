# DuckTales (USA) — what is known, and the experiment behind each claim

Cartridge: `DuckTales (USA)` (Capcom, 1989), mapper 2 (UxROM), 128 KB PRG, 8 KB CHR-RAM, read in place
from `~/roms/dendy/nes` (`src/rom.ts`, `DUCKTALES_ROM=` to change it; never copied here). The
speedrun is Aglar and MESHUGGAH's TAS, TASVideos publication **2441M** (07:04.73, FCEUX 2.2.1, 8 059
rerecords, published 2013-08-15, "Uses hardest difficulty", "Takes intentional damage"),
`fceux/aglar-meshuggah-ducktales.fm2`, 25 526 frames, pad 1 only, no four score. It is used only
for where a player goes.

**Why this run** (decided alone, 2026-11-22, the user away): the site has three DuckTales (NES)
publications. 2441M is the current Standard one and the only one in FCEUX's own `.fm2`; it plays the
whole game with the good ending: the five lands (Amazon, Transylvania, African Mines, Himalayas,
Moon) and the return to Transylvania for the race up the rope. 6052M ("bad ending", BizHawk `.bk2`,
28 107 frames) ends without the treasures. 2424M and 7098M are DuckTales 2.

## 1. The cartridge is the TAS's

- Our `~/roms/dendy/nes` file: SHA-1 `e2004d265e44e851f3c6053314af62a05fc4a595`, MD5
  `2672343a1f33a2766050f8dfd405906f`; a NES 2.0 header `4E 45 53 1A 08 00 21 08 20 00 00 07 …`
  (mapper 2, submapper 2, 8 × 16 KB PRG, no CHR ROM, 8 KB CHR-RAM, vertical mirroring).
- PRG (past the header, the whole cartridge): SHA-1 `6e700e8f72f767918b096f6a5f17f8cd1e2d0866`, MD5
  `b480855fff883b20ba403a2009a7f13c`.
- TASVideos lists the run's ROM as `DuckTales (USA).nes`; the movie's own header holds the MD5 FCEU
  took of what it ran (`romChecksum base64:tICFX/+IOyC6QDogCafxPA==` = `b480855f…`): ours.
- FCEUX gets a copy with a plain iNES 1 header (`4E 45 53 1A 08 00 21 00` and zeros), written outside
  every repo as `~/roms/tas/DuckTales (USA) (iNES).nes` (SHA-1 `4b5720bc6e05…`, MD5 `34fd4014afd1…`),
  as with the other games. FCEUX 2.6.6 reports the cartridge MD5 `b480855f…`, CRC32 `EFB09075`
  (`fceux/capture_fceux.log`).

## 2. FCEUX plays the movie to the end

- `capture.sh` (FCEUX 2.6.6, 2026-11-22, unattended, about a minute) played all 25 526 frames: the last
  `f` line is 25 526; 274 frames lagged. Row 0 of the movie is `|2|…` (a hard reset on the power-on).
- **The level cell is `$00F6`** (`src/experiments/capture-rare-cells.ts`, then
  `src/experiments/capture-areas.ts`): 0 Amazon, 1 Transylvania, 2 African Mines, 3 Himalayas,
  4 Moon (the stills of §3). The run goes Amazon (71), Transylvania (5 148), African Mines (8 858),
  Transylvania again (9 275, straight from the mines with no map between), African Mines
  (9 989), Himalayas (13 627), Moon (17 746), Transylvania for the last race (21 684).
- `$00A0` collects a bit per treasure: `$01` (4 253), `$03` (7 959), `$07` (12 706), `$0F` (16 849),
  `$1F` (20 253).
- The ending's own screen is reached: `src/experiments/run-stills.ts` on this NES (§3) shows Scrooge on
  the rope at the top of Transylvania's last room on the movie's last frame (`runs/stills/f-25525.png`).

## 3. The run in step with FCEUX on the headless NES

`src/sync.ts --off 0 --at240` plays the movie's pads here and compares `$0010-$07FF` but the stack page
as each FCEUX frame ends: **2 frames of 25 524 differ, one cell each, and the next frame is the same
again** (70 `$03F1`, 9 294 `$041D`, both bytes of the screen builder's buffers).
`new Run(); run.to(f)` is the game as FCEUX had it after movie frame f.

- The game is Capcom's task scheduler, as Chip 'n Dale's: tasks at `$80-$8F`, the idle scan
  `$FF38-$FF50` until the NMI makes one ready (`$C0AC-$C0C8`).
- With Chip 'n Dale's machine (TMNT III's FCEUX power-on and dot clock, kept as
  `runs/machine-cnd.ts`) the run parted at frame 2 402: the random number `$C0-$C3` (stepped once a
  frame at `$C2FA`) was a step behind and frame 2 403 lagged here alone
  (`src/experiments/lag-frames.ts 2380 2420`).
- **Why**: the NMI waits for the sprite-0 flag under the status bar (`$C0D9 BIT $2002 / BVC`). A trace
  capture (`CAPTURE_TRACE=2400:2403`, `fceux/trace/`) beside this NES
  (`src/experiments/trace-compare.ts`) parts on frame 2 400, line 46: FCEUX left the loop one pass
  (7 cycles) sooner.
- **What stands**: Battletoads & Double Dragon's `src/machine.ts`, unchanged: FCEUX's sprite-0 hit
  model (the flag raised as the hit's pixel is drawn, `sprite0HitDot`), its open bus and the `$2006`
  y-step, on top of TMNT III's power-on and dot clock.
- Stills: `src/experiments/run-stills.ts` (`runs/stills/`), the level cell by `CELL=`.

## 4. Where a level lies in the cartridge (`src/level.ts`)

- **The screen builder** (fixed bank; found by `src/vram-origins.ts 120 160` — every nametable byte of
  a level's start goes through the NMI's buffer copy `$C151` from tables of PRG bank 1 `$BB00-$BFFF` —
  and `src/experiments/rom-readers.ts 100 160`, the cartridge reads by instruction):
  - `$C7B0`, the level `$F6` in X: `$CE57,X` the grid's rows (`$2A`), `$CE61,X` its columns (`$2B`),
    `$CF7F/$CF89,X` the grid's address (`$20/$21`, in the fixed bank). A cell holds a room number,
    `$FF` none. Amazon is 8 × 7 rooms, Transylvania 8 × 8, the mines, the Himalayas and the Moon 8 × 6
    (`$F6` 5-9 are 1 × 1 to 6 × 1: the title and the other screens).
  - `$CE2C`: the room's data at `$8000 + 72 r` (`r × 8 + r × 64`, `$22/$23`), read with PRG bank 4 in
    place (`$CDAF`).
  - `$CDAF-$CDE1`: 64 macro numbers, row by row (`$10` = row × 8 + column, from the counter `$26`
    with its halves swapped, `$CCBD-$CCCF`), and 8 bytes at `+$40`, one per row: bit `$80 >> column`
    (`$CE20`) is the macro number's ninth bit. The macro's address is `$B300 + 4 m` (`ADC #$B3`).
  - `$CCD8`: the level's tile bank `$F7` at `$8000`; `$CCF6-$CD95`: the macro's four blocks (places
    `$CE28` = 0, 2, 8, 10: top-left, top-right, bottom-left, bottom-right), block `b`'s tiles
    `$BB00/$BC00/$BD00/$BE00 + b`, its byte `$BF00 + b`: the palette in the low two bits (into the
    attribute byte `$27`), bits 4-5 its kind (into `$28` → `$0580 + …`, the collision map).
    `$CCE9-$CCF3`: the eighth macro row keeps only its top blocks: a room is 7½ macros = 240 px high.
  - `$D9CA` starts a level: `$DA10,L` → `$F7` (Amazon 1, Transylvania 2, mines 2, Himalayas 3, Moon 3),
    `$DA19,L` → `$2D` (the first room column), `$DA22,L` → `$F1` (the first room row), 16 bytes from
    `$DA34 + 16 L` → the background palette (`$0300`), from `$DAC4` the sprites'.
- **The game's own block swaps** (`$CD24-$CD7C`): on the Himalayas (`$F6` 3) with `$A2` set, room
  `$28`'s macros at places `$21` and `$29` become block `$88`, kind 0; on the Moon (`$F6` 4) with
  `$A1` bit 7, room `$27`'s macros of rows 3-4 become blocks `$D6/$D7` (every other quarter). Which
  flags these are is in §7.
- **The background's CHR** (`$C301`, the level in X): a list at `$C358/$C363,X` of three-byte entries
  (PRG bank << 4 | pages − 1, the source page, the PPU page) copied to the CHR-RAM. The background's
  pattern table is PPU `$1000` (the NMI writes `$90 | …` to PPUCTRL, `$C102-$C108`): every level has
  bank 1 `$8000-$82FF` at `$1000-$12FF` and 13 pages of its own at `$1300-$1FFF` (Amazon bank 1
  `$9000`, Transylvania bank 1 `$9D00`, mines bank 2 `$8000`, Himalayas bank 2 `$8D00`, Moon bank 2
  `$9A00`). `src/experiments/chr-check.ts 50` against the PPU's CHR-RAM over the run: of 496 frames sampled in
  play 45 differ in pages `$13-$1F` (frames before a level's copy is done) and 11 in page `$12` alone
  (the mines and Transylvania; not followed: the maps show the copy's).
- **The palette**: the level's start palette holds in every room
  (`src/experiments/bg-palettes.ts 20`: the run shows no other background palette in play but fades).

## 5. The levels against the game, every 10th frame of the run (`src/check.ts 10`)

- **The camera** (`src/camera.ts`): `$F3:$F2` the x across the grid, `$F1` the room row. The status
  bar takes lines 0-46 (the NMI's sprite-0 wait); from line 47 or 48 each line shows a nametable row
  `lineY` of a room row. A vertical move between room rows turns `$F1` at its first frame and then
  scrolls 4 px a frame for 60 frames (`$30` counts them, `src/experiments/vertical-move.ts`: the
  mines' row 0 → 1 at frames 10 572-10 632), so the room row each stretch of lines shows is the one of
  `$F1 − 1`, `$F1`, `$F1 + 1` whose tiles agree best with the nametable. With `$F1` alone 26 846 tiles
  of the mines' 295 178 differed; with this, 58.
- **In play**: `$EA` is `$40` while the status bar is split off (`$C006`, `$C0CE`), 0 on the map, the
  "LAND CLEAR" and the title screens; `$F6` 0-4. The boss room's scroll (`$CFCC-$D03F`, reached at
  `$D04D,L`/`$D052,L`, the room row and column) sets `$F6` to 5 for its 117 frames while the picture
  is the level's (frames 7 161, 11 637, 16 087, 19 526, 23 694).
- `src/render.ts` → `out/levels/<n>.png`, the grid with empty cells transparent.
- **The check** (`src/check.ts 10`, `runs/check-10.txt`): every tile wholly in view on lines drawn
  with one scroll, tile and palette at two points, against the decoded level; a mismatch is tagged
  with the instruction that last wrote the byte (through the NMI's buffer copies: the buffer's filler).

  | level | frames | tiles differ | of | who wrote them |
  |---|---|---|---|---|
  | Amazon | 472 | 660 | 355 608 | `$F69C-$F6BC` (one block redrawn), `$C229` (the nametable cleared at the level's end) |
  | Transylvania | 724 | 598 | 546 256 | `$F69C-$F6BC`, `$C8BE` |
  | African Mines | 357 | 58 | 269 834 | `$F69C-$F6BC` |
  | Himalayas | 367 | 110 | 276 624 | `$F69C-$F6BC` |
  | Moon | 297 | 182 | 224 393 | `$F69C-$F6BC` |

  `$F69C-$F6BC` puts a single block (`$BB00-$BF00 + Y`) into the column buffer: what Scrooge breaks
  or opens (§7). The maps show the cartridge's own blocks.
