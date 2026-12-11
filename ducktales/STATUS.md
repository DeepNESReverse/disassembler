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
- **The grid's empty cells (`$FF`) are never shown, and falling into one loses a life.** The
  camera does not go there: a vertical move starts only if the target cell is not `$FF`
  (`$E8B0-$E8B4`), the horizontal one stops at the edge of such a cell (`$F07A-$F08B`,
  `$F09E-$F0A8`), and the room builder skips it (`$DDA2-$DDA6`).
  `src/experiments/fall-into-empty.ts 1650 1710`: Scrooge put between the Amazon's statues of room
  row 3, column 6, where row 4 holds no room, falls out of the screen's bottom while `$F1` stays 3. A
  life is lost 200 frames later (`$0361` 2 → 1, the level restarts). Stills: `runs/fall/`. The maps
  leave such cells empty: the cartridge has nothing there to draw.
- **Sideways, an empty cell is a wall.** The camera's step right (`$F067-$F08E`) stops when the next
  cell is `$FF`, past the grid's last column or above its first row (`$F06A-$F07E`), and then holds
  Scrooge's x within the room at `$F0` (`$F084-$F08B`: screen x 240); the step left (`$F091-$F0B2`)
  does the same at `$10` (screen x 16) for the grid's first column or an `$FF` cell — one branch for
  both. `src/experiments/wall-at-empty.ts 5240 64 180`: Left held from Transylvania's start, the
  camera stops at 0 and Scrooge at x 16 from frame 5 376 on. The run never walks into an `$FF`
  cell's side (a scan of the capture for a pad held against one finds none).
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

## 6. The run on the maps (`src/take-pack.ts`, `src/maps.ts`, `src/play/`, port 4356)

- `src/maps.ts` → `out/levels/maps.json`: the page's levels are the five lands in the game's order
  (`$F6` 0-4), each the level's whole grid (`out/levels/<n>.png`).
- `src/take-pack.ts` → `out/levels/take.bin.gz`, `tas.json`: per movie frame the page level, the
  field's place on the map (its first line, the line after the status bar's split, through the
  camera of §5), PPUCTRL and PPUMASK, the field's scroll by lines, the sprite memory, the palette, the
  two nametables and the 8 KB of CHR-RAM (the tiles are the game's own copies: no ROM is needed to
  draw a frame), and the frame's sound-chip writes. A frame is shown on the map when the level is in
  play (`levelOf`: the boss rooms' scroll too), the background is on and more than half of the
  field's tiles agree with the map there: **22 463 of 25 526 frames** (Amazon 4 721, Transylvania
  7 204, the mines 3 663, the Himalayas 3 781, the Moon 3 094).
- **Scrooge's place** (the route): slot 0's `$0730:$0720` is his x across the grid (`$AF6A-$AF71`
  puts a list entry's x there for every slot, §7; at the Amazon's start, frame 150, x 140 with the
  camera at 12 and his sprites at screen x 115-132), `$0640` the screen line of his feet (frame 500:
  `$B4` = 180, his sprites on lines 160-184). His y on the map is the camera's + `$0640`.
- `src/play/server.ts` (port 4356, launch.json `maps-ducktales`) serves the shared page
  (`libs/maps-run` at `c155ca6`, fetched from Chip 'n Dale's clone: not on the remote yet) with
  `src/play/player.js` (after Battletoads & Double Dragon's: the CHR-RAM in the take): the field from
  line 46 drawn as the PPU draws it. Checked in the browser at 2× on the Amazon's start: the window's
  tiles sit on the map's.
- `src/public.ts <dir>` → the static folder for xrom (no ROM); `src/previews.ts <dir>` →
  `run.mp4`/`run.png` (Scrooge's pogo across the Moon, frames 18 000-18 300) and `maps.webp` (the
  Amazon's two bottom room rows).
- **Not done yet** (debt): the sound's writes are not told apart as music and effects.

## 7. What the levels place (`src/objects.ts`)

- **Slots**: 16, arrays at `$0600 + slot` and `$0700 + slot` (`$0700` bit 7 live, `$0710` the handler,
  `$0620` the picture, `$0720/$0730` x, `$0740` and `$0640` y, `$0650` the screen x, `$07F0` the list
  entry). Slot 0 is Scrooge.
- **The lists** (bank 6, `$AE20`, the level `$F6` in X): `$B050/$B059` x high (the room column),
  `$B062/$B06B` x low, `$B074/$B07D` the first entry of each room row, `$B086/$B08F` y in the row,
  `$B098/$B0A1` the kind. Each level's lists lie one after another, so a list is (x low − x high)
  long; a row's entries end with an `$FF` mark in every list. Amazon 174 entries, Transylvania 149,
  the mines 120, the Himalayas 113, the Moon 176.
- `$AF2B-$AFBD` (who-writes on `$0600-$060F`, frames 120-3 000: `$AFA9` writes the flags): an entry whose
  bit in `$0120` is clear (byte entry / 8, bit `$B048 + (entry & 7)`) and that no slot holds takes a
  free slot (`$F7BE`); its x to `$0730/$0720`, its y to `$0740` and `$0640`, the kind's record at bank
  6's `$BE16 + 4 kind`: the flags (high nibble to `$0700` and `$0600`, low to `$06B0`), the picture
  `$0620`, the handler `$0710` (dispatched by bank 6's `$8000`, table `$802C/$806F`), `$07D0`.
- **Against the run** (`src/experiments/spawns-check.ts`, the run on this NES in step with FCEUX):
  every time the spawner fills a slot (`$AFBD`), the slot's x, y, picture and handler are the
  list's and its kind's record's — **412 of 412** (Amazon 98 entries, Transylvania 78, the mines 37,
  the Himalayas 41, the Moon 60).

## 8. The objects table (`src/objects-table.ts` → `out/levels/kinds-raw.json`, `src/kinds.ts` → `kinds.json`, `kinds/`)

- The drawer loop `$8070-$8089` / `$809C-$80AF` (bank 5) keeps the slot in `$96` and its routine
  `$80BE` writes the slot's sprites to `$0200` (`$81E4-$8219`, `src/experiments/oam-writers.ts 300 301`).
  So a sprite belongs to the slot in `$96` when its tile was written. A slot filled by the spawner is
  keyed by its entry's kind; one whose handler someone else wrote, by the handler (`h` + hex).
- **Bit 4 of the flags hides a slot** from the drawer (`$810E-$8113`: `LDA $0700,X / AND #$10 /
  BEQ` → draw): the blocks, rocks and ice blocks stay tiles of the map until struck, and the things
  of handlers `$14` and `$15` show with a white flash when their handler clears the bit (the run's
  stills at frames 201 and 289: the flash beside Scrooge).
- Most keys are drawn by the run; the rest are drawn by putting the kind's record in slot 15 in the
  middle of the screen on a frame of the run in their level (400 frames after its start, the state
  kept in `runs/states/`), bit 4 cleared, for 90 frames: 122 rows, one (`$5D`, handler `$0A`, the
  Himalayas) drawing nothing.
- Names (`src/kind-names.ts`) read off the pictures, with "a guess from the picture" where it is one:
  Scrooge, 25 enemies, 6 bosses (the five lands' and the caped duck of the last race), 13 of the
  family and friends (Launchpad and his helicopter, the nephews, Gizmoduck), 47 things to strike or
  pick up, 9 places never drawn, the rest. The way-out places (kinds `$37-$3D`, handler `$2F`) have
  picture 0, Scrooge's own: they are never drawn (`$9065`: touched, `$7E` ← `$80 | n`), the table
  shows a dashed square for them.
- `src/objects-preview.ts` → `objects.webp`, the chapter's card.

## 9. The items on the maps (`src/items.ts` → `out/levels/items.json`, the page's two layers)

- The kinds of the groups `gear` and `sign`: 571 entries — 207 stone blocks, 76 chests, 5 big chests,
  47 rocks, 33 ice blocks, 20 bone piles, 18 striped drums, and the hidden ones: 117 diamonds, 11 red
  diamonds, 16 medallions, 10 others, 2 lives, 7 way-out places and 2 more places never drawn.
- **"Never seen"**: the things of handlers `$14`/`$15` (hidden until Scrooge comes by) and the places
  never drawn — Amazon 32, Transylvania 52, the mines 32, the Himalayas 26, the Moon 23. The rest go
  to the "items" layer.
- `taken`: the first frame the entry's bit in `$0120` is set in the FCEUX capture: the spawner never
  takes it again (`$AF2B-$AF3F`). The run uses up 56 (Amazon 13, Transylvania 20, the mines 11, the
  Himalayas 8, the Moon 4).
- On the page (port 4356, checked at 2× in the Amazon's top rooms): the stone-block pile stands on
  the dark room's floor; the way-out square on its vine.

## 10. The known codes (`fceux/KNOWN-CODES.md`, `src/known-codes.ts`, `src/experiments/hack-try.ts`)

- **Gathered** from GameHacking.org's page for this cartridge (https://gamehacking.org/game/29473,
  CRC32 `EFB09075` = FCEUX's for ours): 102 entries with their five folded groups (audio, the Indian
  enemies, "Remove … from gameplay", the skeleton enemies, time), read in the app's browser pane
  (non-essential cookies refused). The page's notes were not opened; the Galoob book scans,
  TASVideos' resources, Data Crystal and TCRF were not read (debt).
- **Against the cartridge** (`src/known-codes.ts`, `runs/known-codes.txt`): of 100 Game Genie codes
  98 have their compare byte at their address in this cartridge — the fixed bank for `$C000-$FFFF`,
  one or more of banks 0-6 for `$8000-$BFFF`. "Instant Swing" `PAKTNPIA` (`$E947` = `$01` if `$05`)
  and "You Have Lots Of Time" `NYXSKVIE` (`$DE2C` = `$FF` if `$0D`) match no bank. Two banked codes
  have their compare in two banks: "More Enemies" `ESNLPAEY` (`$B0F1`: banks 2 and 6) and "All Blocks
  Broken By Skeleton Enemies Contain Food Or Diamonds" `EIOAZYEY` (`$8712`: banks 1 and 6).
- **Measured** on the headless NES (`src/experiments/hack-try.ts <set> …`, the game beside the game
  with the code; HP is the status sprites `$0342/$0346/$034A`, 0 = a full dot; lives `$0361`):

  | code | by | patch | measured |
  |---|---|---|---|
  | ATVVXLEZ | Galoob | `$EB6A` (the hit: marks the first full HP dot lost, `$EB7E STA $033E,Y`) → `RTS` | Amazon from 200, Right held (`--pads 1200:128 --ahead 50`): the game 3 → 2 → 1 → 0 dots and a life lost (~1 150), with it 3 throughout; the run's own hits on the Moon (18 634, 19 025): 3 → 2 → 1, with it 3 |
  | SXUIEKVK | Galoob | `$DCB0 DEC $0361` → `LDA $0361` | the same death: lives 2 → 1, with it 2 |
  | AAESULZE | Galoob | the new game's count `$DB0A LDA #$02` → `#$08` | the run from frame 2: `$0361` 2 at frame 82, with it 8 |
  | ZEOVYGPA / GEOVYGPA | nolberto82 | the walk's step at `$E49F` 1 → 2 / 4 | the Amazon's start, Right held from 150: x 155 → 170 in 10 frames (1.5 px a frame), with it 165 → 190 (2.5) |
  | EUOTYULU UVXVALVT AOUVILEY NAETLKLL GXOTPTEY | nolberto82 | five patches in the jump `$E397-$E691` | from 230, A 12 frames, 10 off, 12 again: the game comes down to 180 after an apex of 136; with them the second press climbs on to 73 |
  | OVUVAZSV | Galoob | the second's step `$E2B8 SBC $00` → `SBC #$00` (the digits `$0151/$0155/$0159`, `$E2A6-$E2CA`) | from 300: the ones' digit 8 → 7 → 6 → 5 a second, with it 8 |
  | ENUKIAEI | Mezmorize | the NMI's task counters `$C0BD` `BNE` → `BEQ` | from 230, Right held: 30 px in 20 frames, with it 15 |

- **Tried without the effect named** (debt): "One Hit Kills Bosses" `ASSNYTEY` (`$F6DF BEQ` → `BVC`
  after `DEC $B1`, the boss's hit count; the Amazon's boss in the run, frames 3 540-3 800: `$B1` 5 → 4
  at the first hit with it too); "Invincibility" `EISVZLEY EIEEGAEY` (the run parts from the movie
  before its hits: Scrooge falls into a pit on the Moon at ~18 850); "Walk Through Walls" `AVXILKAL
  AVUSAKAL` (the Amazon from 200, Right held: stopped at x 438 as without).
- The other ~90 known codes are bank-checked only (`runs/known-codes.txt`), not measured.

## 11. Our own hacks (`src/hack-sets.ts`, `cheats.json`, `fceux/GAME-GENIE.md`, `src/hacks.ts`)

- **Higher jumps**: a jump (A, `$E3EC`) starts with the speed `$07B0/$07C0` taken from `$0790/$07A0`
  (`$E3F2-$E3FB`), which Scrooge's start sets once to 4.`$BB` px a frame (`$D813 LDA #$BB / STA $0790`,
  `$D818 LDA #$04 / STA $07A0`, `src/experiments/code-refs.ts 790 7a0`). `$D819` 4 → 5 (`IAOSOAGA`)
  or 6 (`TAOSOAGA`). From frame 230 on the Amazon, A held 25 frames (`hack-try.ts jump6 230 290 --pads
  25:1,60:0 --ahead 180`): the game's apex is y 121 from 180 (59 px), with 5 y 97 (83 px), with 6 y 72
  (108 px). No known code changes the jump's height (the known ones: a jump in midair, the cane out).
- **The timer** (`$0151/$0155/$0159`, three digits, `$E2A6-$E2CA` once every 60 frames, `$B0`): our
  first find (`$E2B2 LDA #$01` → 0) is Galoob's "Freeze Timer" at the next instruction: the known code
  is used.
- `src/cheats.ts` → `cheats.json`: 10 cheats, 14 codes, ROM `6e700e8f…` (the PRG's SHA-1: no CHR ROM);
  every code is in `fceux/GAME-GENIE.md` (the build fails otherwise).
- `src/hacks.ts <dir>` → the Hacks chapter: 7 hacks, 6 clips (hit points, faster, higher jumps, the
  jump in midair, the timer, slow motion). The clips are not yet seen by the user.

## Debt (2026-11-22)

- **Music and effects apart** on the maps page: the sound's writes are not tagged by the driver's
  slot yet (§6).
- **What the chests and blocks hold**: the flags' low nibble (`$06B0`) is read, not followed through
  handler `$08`'s opening (`$870D-$871F`, `$8A11`, `$88DF`); the ice cream and cake are named from
  their pictures only.
- **Names**: several kinds are "kind xx" (handlers `$21-$41` of one entry each); the hidden diamonds
  `$16-$19` show their flash in the table, not the diamond.
- **The game's block swaps** (`$CD24-$CD7C`, §4) are not drawn on the maps: which flags `$A1`/`$A2`
  are, and what the swapped blocks look like.
- **Known codes**: "One Hit Kills Bosses", "Invincibility", "Walk Through Walls" without the effect
  named (§10); ~90 bank-checked only; the notes on GameHacking.org, the Galoob book, TCRF, Data
  Crystal not read; no Lua-script hacks.
- **The page's "never seen" layer** is the game's own hidden things and places, not a camera search:
  rooms of the grid the run never shows are not marked yet (`run-seen.ts`, `visible.ts` of Alien 3).
- **xrom**: no title animation (`art.title`), no share image for the maps.

## 12. On the local xrom (not pushed)

- `~/xrom/src/content/games.ts`: the game with Run, Maps, Hacks and Objects chapters (credit: Aglar and
  MESHUGGAH, TASVideos 2441M), `art` (logo, cover and heroes from `~/xrom-art-prep/out/ducktales`, the
  recipe `ducktales.json`; the font from the cartridge by `src/xrom-art.ts`: the "LAND CLEAR" screen's
  tiles, digits `$00-$09`, A-Z `$0A-$23`); a `RELEASES` row (2026-11-22) in
  `src/components/site/model.ts`. Capcom's bio was already there (Chip 'n Dale's).
- Files: `public/maps/ducktales` (`src/public.ts`, then `repack-maps-png.mjs`; the run packed to 335 KB),
  `public/art/ducktales` (`src/previews.ts`, `src/objects-preview.ts`, `src/xrom-art.ts`,
  `tile-media.mjs`), `public/hacks/ducktales` (`src/hacks.ts`).
- Checked on :4100 (2026-11-22): the game page with its four cards, Run playing with the route and
  the camera window, Hacks with the clips, the Objects table. eslint and tsc have nothing on the
  changed files; prettier's complaints on games.ts are older lines, not this entry.
