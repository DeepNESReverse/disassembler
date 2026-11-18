# RoboCop 3 (USA) — what is known, and the experiment behind each claim

Cartridge: `RoboCop 3 (USA)`, mapper 1 (MMC1), 128 KB PRG, 128 KB CHR, read in place from
`~/roms/dendy/nes` (`src/rom.ts`, `ROBOCOP3_ROM=` to change it; never copied here). The speedrun is
dragonxyk's TAS, TASVideos publication 1178M (submission 2051S, 05:09.82, FCEU 0.98.16, 5 447
rerecords), the only NES RoboCop 3 run on the site: all five levels, the last one's passcode puzzle
solved. Converted to `fceux/dragonxyk-robocop-3.fm2`, 18 589 frames (§2), pad 1 only. It is used
only for where a player goes.

## 1. The cartridge is the TAS's

- Our `~/roms/dendy/nes` file: SHA-1 `a3f056c79d9d141d074ee7c22c58098b4aaa65bc`, MD5
  `bc0f5f6cf8e0e162647c228fe06e5fe2`; a NES 2.0 header `4E 45 53 1A 08 10 10 08 00 … 01` (mapper 1,
  8 × 16 KB PRG, 16 × 8 KB CHR, default expansion device 1 = standard pads).
- PRG+CHR (past the header): SHA-1 `338f99b32b26ffbefb5be92ac27ac3295713fddc`, MD5
  `7492ea7116258971c1c71c95ebe0d6ca`. PRG alone `410ea33bb442…`, CHR alone `4070ecc5cf72…`.
- TASVideos lists the run's ROM as `RoboCop 3 (U) [o1]` (an overdump), SHA-1
  `2CF94B1A7C82E3B81AA47963BB5F2CD822715D8E`, MD5 `FD2934BE0FA30B1DCFB6BB2E575E7D5A`; we have no such
  file. But the movie's own header holds the MD5 FCEU took of the PRG+CHR it ran, `7492ea71…` —
  ours. So the overdump's cartridge part is this one.
- FCEUX gets a copy with a plain iNES 1 header (`4E 45 53 1A 08 10 10 00` and zeros), written outside
  every repo as `~/roms/tas/RoboCop 3 (USA) (iNES).nes` (SHA-1 `77bab039b13a…`, MD5 `09643d3d3a5d…`),
  as with the other games: the emulator the TAS was made on knew no NES 2.0.

## 2. The FCEU movie converted, and FCEUX plays it to the end

The publication is a `.fcm` (FCEU's version 2 format, `fceux/dragonxyk-robocop-3.fcm`, 81 366 bytes):
18 589 frames, 2 115 bytes of controller data, flags `0x12` (from reset, no sync hack), author
`dragonxyk(YHGD)`. `src/fcm-to-fm2.ts` writes the `.fm2` the way FCEUX itself converts one
(`oldmovie.cpp`, `convert_fcm`, ported line for line): every byte of the data read, pads 3-4 never
used. The stream starts with a power command, so row 0 is `|2|…` (a hard reset on the power-on).

- `fceux/capture.sh` (FCEUX 2.6.6, 2026-11-17, unattended) played all 18 589 frames: the last `f`
  line is 18 589, 829 frames lagged.
- The level cell is `$0003`, 0-4 (`src/experiments/capture-rare-cells.ts` over the capture,
  `src/experiments/capture-areas.ts`): it goes 1, 2, 3, 4 on frames 3 606, 8 024, 12 047, 16 742 —
  the five levels of the author's notes.
- The ending's own screen is reached: on the movie's last frame the run is in level 5's computer
  room with "PASSCODE ACCEPTED" on the message line (`src/experiments/run-stills.ts`, frame 18 588
  on this NES, §3).

## 3. The run in step with FCEUX on the headless NES

`src/sync.ts --off 2` plays the capture's pads here and compares the RAM every frame (`$10-$7FF` but
the stack page). **6 frames of 18 587 differ, each for 1-3 frames, and all come back** (803-805,
3 802-3 803, 12 232); every level change falls on the same frame. `new Run(); run.to(f)` is the game
as FCEUX had it after movie frame f. What it took:

- **FCEUX's power-on RAM** (`00 00 00 00 FF FF FF FF` …), as in Terminator 2 — kept from the skeleton;
  no random seed needed setting.
- **The RAM compared at line 240, not 241.** FCEUX's frame (`FCEUPPU_Loop`) begins with line 240's
  `X6502_Run(256 + 85)` and only then raises the vblank flag, so its Lua sees the RAM as line 240
  starts. Compared at 241, a cell the game was counting through a loop when the frame ended (the
  pointer `$0050/$0052` of a data copy at `$993D`, `src/who-writes.ts 1 8 50 52`) was a few bytes
  ahead here on 12 frames (7, 782, 786, 3 609, 3 613 …); at 240 none. The pads still change at 241.
- **Level 3's status bar wait, as FCEUX left it.** From level 3 on the game splits the screen on
  sprite 0, `$0200 = 91 01 20 FE` (y 145, x 254), and its main loop waits for the hit at `$D1C4`
  (`LDA $2002 / AND #$C0 / BEQ $D1C4`; skipped on level 5, `$D1B8`), so it leaves on the hit or on the
  vblank flag (`src/dis.ts 1d180:d180:70`, `src/experiments/io-reads.ts 8205 8212`).
  - FCEUX lagged frames 8 209-8 213 here and this NES did not (`src/experiments/lag-frames.ts 8150
    8230`); from there the two parted for good (10 381 frames).
  - xrom-libs' NES gives the hit on sprite 0's first opaque row whatever lies under it. FCEUX's old
    PPU (`CheckSpriteHit`) wants an opaque sprite pixel over an opaque background pixel, never at
    x 255. `src/machine.ts` does it FCEUX's way (`SPRITE0=libs` for the other):
    at 8 208-8 218 no hit comes (`src/experiments/sprite0.ts 8208 8218`) and the loop stays.
  - So FCEUX left the loop on the flag. It raises the flag 12 dots (4 cycles) before it triggers the
    NMI (`PPU_status |= 0x80; … X6502_Run(12); … TriggerNMI()`), and a read in those cycles sees it;
    the loop's read moves against the flag by about half a cycle a frame
    (`src/experiments/poll-phase.ts`), so which frame it leaves on is a race to the cycle.
  - Made with FCEUX's window (the NMI 3.67-5.34 cycles after the flag, the flag a dot earlier, the
    frames of 89 342 and 89 341 dots in turn, the sprite DMA of 512 cycles instead of 513) this NES
    left on 8 209, 8 211, 8 217 or never, not on 8 214. A capture with `CAPTURE_TIMING=1`
    (`fceux/timing/`, `src/experiments/cycle-compare.ts`, Bad Dudes' tool) shows why: here − FCEUX
    moves by 3-7 cycles between the NMI's writes and the main loop's in one frame from frame 9 on,
    so the two are not cycle-exact anywhere; those settings were taken out again.
  - **What stands**: `run.ts`'s `pinPolls` gives the `$D1C4` reads of FCEUX's frames 8 209-8 213
    neither bit and the first read of frame 8 214 the flag — FCEUX's own outcome of the race, at the
    one place it decides the run (FCEUX lags nowhere else in levels 3-5 but at the level changes,
    12 048-12 230 and 16 743-16 757, where this NES lags alike). Without it (`PIN_POLLS=0`) the run
    parts at 8 214; with it and the libs' hit (`SPRITE0=libs`) 7 frames differ, all coming back.

## 4. Where a map lies in the cartridge (`src/level.ts`)

- **Level n's data is the 16 KB PRG bank n - 1 at $8000** (`$03` = n - 1): the bank there in each
  level (a pass over the run, the level cell and `bankAt($8000)` per frame).
- **The level loader** (`$C359`, run once per level: frames 796, 3 795, 8 202, 12 225, 16 752) reads
  a header of three-byte tables at the bank's start, `LDA $80xx,Y` with Y = the area cell `$1B`
  (`src/dis.ts 1c359:c359:90`; every `LDA $80xx,Y` of the fixed bank listed by a byte search):
  `$8006/$8009` → `$DA/$DB` (the column builder's screen), `$800C/$800F` → `$0C/$0D`, `$8012` → `$15`
  (the player's screen x), `$8015` → `$16` (the builder's column), `$802A-$8030` → `$2C-$2E`,
  `$8039` → `$31` (the sprites' y offset, `$F42D`: not "never read again" as first written — §8), `$803C` → `$32`, `$8054/$8057` → `$12/$14` (the camera's
  nametable x), `$8060/$8063` → `$29/$2A`; `$F2EF/$F2F4` read `$805A/$805D` → `$77/$84` (the player's
  x), `$F67E/$F685` read `$8000/$8003` → `$0E/$0F` (the screen fill's first screen).
- **The column builder** (`$C811`): 21 tiles down a column, `($DA),Y` with Y = the column `$16`
  and $20 added per row, to `$0602`; then from `$DA + $2A0` every 8th byte, 6 attribute bytes, to
  `$0617`. A new screen is `$DA + $2D0` (`$C801`, with `$0639` + 1; going left `$C888`, - 1). The
  NMI writes the column at nametable row 8 down (`$C596`: `$2100 + x/8`, the +32 increment) and
  the attribute bytes at rows 2-7 (`$C5E6`) (`src/vram-origins.ts 1000 1100`, `src/who-writes.ts
  1000 1003 602 616`).
- So **a screen is $2D0 bytes**: 21 rows of 32 tile numbers, then 6 rows of 8 attribute bytes;
  the screens of an area lie one after another. The map is 21 tiles (168 px) high: nametable rows
  8-28. The game draws it 5 lines up (its `$2005` y is 5, `$C515`): row 8 on line 59.
- **The area's x** is the player's `$84:$77` less his screen x `$15`: the camera. The scroll moves
  the camera while the player is at screen x `$74`; it stops when `$84` reaches the last page `$32`
  (`$D5C7`, `$D998`, `$DA98`) and, going left, at x 0 (`$D623`). `$12/$14` is only the nametable x.
- **The start screen goes to nametable 0** (`$F67C`), and the camera starts at nametable x
  `$14:$12`, so the start screen is page (start camera - that x) >> 8: page 0 in levels 1 and 2
  (`$8000` = the camera's own screen), page 1 in level 3 (the player starts at x $100, the header's
  camera 0), page 14 in level 4 (camera $F00, nametable x $100: the screen left of the camera's).
- **The entries** (`$1B`): `$D470` → `$D48B` adds 1 to `$1B` when the player holds the pad (`$00`
  bit 3) at a door (`$0664` set) for `$41` = 30 frames, and loads the level again (`$C0D6`; level 4
  `$C238`, which sets `$1B` = 1). The run never does: `$1B` is 0 on every frame, `$D48B` never runs.
  `src/experiments/area-poke.ts` sets `$1B` at the run's level loads and plays on:
  - level 1: 1 is a park at night (CHR $7000), 2 the street again at camera $278 — the door's place;
  - level 2: 1 is a refinery (CHR $F000), 2 the factory again at camera $778;
  - level 4: 1 is the level again at camera $300;
  - levels 3 and 5 have entry 0 only (the header's other pointers are 0).

  Entries 2 and level 4's 1 have the same page-0 screen as entry 0 (level 1 PRG $0600, level 2
  $4A00, level 4 $C700): they start inside the level's own map. The maps are therefore seven:

  | map | PRG bank | screens | base (PRG) | start camera | last page |
  |---|---|---|---|---|---|
  | level 1 | 0 | 10 | $0600 | 0 | 9 |
  | level 1, side area | 0 | 2 | $2220 | 0 | 1 |
  | level 2 | 1 | 15 | $4A00 | 0 | 14 |
  | level 2, side area | 1 | 2 | $7430 | 0 | 1 |
  | level 3 | 2 | 16 | $8800 | $100 | 15 |
  | level 4 | 3 | 16 | $C700 | $F00 | 0 |
  | level 5 | 4 | 2 | $10600 | 0 | 1 |

- **Levels 3 and 4 are one map**: the 11 520 bytes of bank 2 from $8800 and of bank 3 from $C700
  are the same. Level 3 crosses it left to right from page 1, level 4 right to left from page 15.

## 5. The maps against the game, every frame of the run (`src/check.ts`)

On every frame from 800, every tile of the map in view on lines drawn with the frame's x scroll —
its nametable cell found through the line's scroll (`machine.ts` `lineX/lineY`) — is compared with
the decoded one, tile number and palette, at two points near its corners. The camera is the RAM's
`$84:$77 - $15` as the NMI writes the scroll; its nametable x (§4) must be the scroll line 120 was
drawn with.

- Levels 1-4: **0 of 10 078 975 tiles differ** (`check.ts 1`, 2 805 + 4 394 + 3 999 + 4 671
  frames).
- The frames where the camera is not the scroll's (170, 159, 159) are the screen between two
  levels (3 611-3 792, 8 029-8 199, 12 052-12 222), where `$03` already names the next level.
- Level 5: 20 819 of 1 225 980 tiles differ, all on the computer room's keypad (tiles (45-51,
  9-15)), written by `$C633-$C6C3`: the digits the player keys in. The rest is the map's.

## 6. How the maps look (`src/looks.ts` → `out/levels/looks.json`, `src/render.ts`)

Per map and camera page, the background's CHR (pattern table `PPUCTRL` bit 4, through the MMC1)
and palette as line 120 is drawn, on the frames whose scroll is the map's camera (8 px of slack:
the RAM's camera is the frame's end); the side areas from `area-poke.ts`'s way in, 240 frames each.

- The palette comes from the header (`$806F…`, `$F5F2` from `$0665`; `PAL=1 src/vram-origins.ts
  790 830`).
- Level 1: CHR $1000 on every page. Level 1's side area $7000, level 2's $F000, level 5 $E000.
- Level 2's background CHR turns $4000, $5000, $6000 frame after frame on every page (`$2C-$2E` =
  4, 5, 6): an animation. The map is drawn with `$2C`'s frame.
- Levels 3 and 4 change CHR and palette by page: $10000 on pages 0-6, $11000 on 7-11, $12000 on
  12-15, the palette's first colours from page 7 and again from page 14 (the desert).
- `render.ts` draws each screen with its page's look, a page the run never showed with the nearest
  shown one's → `out/levels/<map>.png` (l1a0, l1a1, l2a0, l2a1, l3a0, l4a0, l5a0).

## 7. The run on the maps (`src/take-pack.ts`, `src/maps.ts`, `src/play/`, port 4334)

- **The page's levels** (`maps.ts`): levels 1-5 in order, with the side areas of levels 1 and 2
  after their level, without a run. Levels 3 and 4 show the same map, each with its part of the run.
- **The field** is the map's 21 rows, frame lines 59-226: the status bar above (lines 0-52) has its
  own scroll, and the PPU switches to the field's x on line 53 (`machine.ts` lineX per line at frames
  1 500 and 9 000). Its top-left lies on the map at (camera, 0). The page lays it there frame by
  frame; it fits without a seam (checked in the browser on levels 1, 4 and 5).
- **Shown** frames: the scroll is the map's camera and more than half the tiles agree — 17 213 of
  18 589 (levels 1-5: 2 805, 4 224, 3 840, 4 512, 1 832).
- **The hero's path** (`tas.json`): `$84:$77` + 16 and `$91` + 25 — his sprites span x + 0…32 from
  his screen x `$15` and y + 1…48 from `$91` (`src/experiments/hero-box.ts`); `$91` is set from the
  header's `$8048` (`$F2EA`).
- **The sound** (`src/experiments/sound-requests.ts`, `src/experiments/apu-callers.ts`). The driver
  is bank 6 (PRG $18000): `$8006` starts a stream on channel X (0-3: pulse 1, pulse 2, triangle,
  noise), `$8050` steps channel X and writes its registers, called by `$F905-$F916` once per
  channel a frame. A request `$47` names up to four (channel, stream) pairs at `$F7CD + 8 × $47`,
  started by `$F790` (→ `$F7C0`). The run's requests: `$1D` (four channels, the title, frame 9),
  `$1E` (four channels, the screen between levels: 3 615, 8 033, 12 056), `$22-$26` (pulse 2
  alone: each level's song at its load, `$26` also on 5 320 and 7 865), `$00` (all four channels
  stopped, at each load) — the music; the 22 others (one or two of pulse 1, triangle, noise:
  shots, hits, the keypad) — effects. A write's owner is its channel's last request: 72 118 music
  writes, 70 402 effects', 1 985 both's (`$4015` at a start).

## 8. The objects' lists (`src/objects.ts`, `src/experiments/spawns.ts`)

- **The spawner** is `$DF45`-`$E09A` (fixed bank), run once a frame from the main loop (`$D1B5`).
  It reads the list at `$0C/$0D` (the header's `$800C/$800F`, `$C368`), one entry of 4 bytes a frame:
  - byte 0: the hero's x / 8 it waits for. `$0649` is the hero's `$84:$77` >> 3 — `$DAEB` loops over
    slots 3…0 and the hero is last (`src/who-writes.ts 988 990 649`). The entry is taken on the frame
    they are equal (`$DF53`); $FF ends the list (`$DF4F`). The first entries' 0 are taken at the load.
  - byte 1: the kind (→ `$B8,X`). Bit 7 set is not an object: $FF sets the background CHR `$2C-$2E`
    to byte 2 (`$DF5D`), the rest copy the palette `$FC4D` + 16 × byte 2 to `$0665` (`$DF6A`). These
    are the CHR changes of §6 on levels 3 and 4: CHR $11 at hero x $770 and $12 at $CD0 on level 3,
    the reverse on level 4.
  - byte 2: y - $40 (→ `$91,X`).
  - byte 3: x from the hero's, signed, in 2 px: the slot's x = the hero's + $8E + 2 × byte 3
    (level 4, going left: - $84, `$E02C`).
- **The slots**: 13, `$50-$5C` (on), `$77/$84` x, `$91` y, `$B8` kind, `$5D` the picture…; slot 0 is
  the hero. Kinds below $21 take the first free of slots 3, 2, 1 — none free, the entry is passed by;
  $24 slot 10; $21-$27 slot 11; $28 and up slot 12, whose y the entry does not set (`$DFF5`).
- **The hero's x / 8 is a byte**, so the waits wrap every 2 048 px; `objects.ts` unwraps them from the
  hero's start x. A wait outside the map ends a list: the side areas' and level 5's lists have no
  $FF (level 1's side area runs on into the map's screens at $0600).
- **Checked over the run** (`spawns.ts`): the spawner takes 247 entries, all in the decoded lists —
  204 fill a slot, 35 are passed by (no free slot), 8 are CHR/palette changes. Of the 204 the kind is
  as decoded in 204, the x within 0-7 px of the decoded in 203 (the hero's x is anywhere in the 8 px
  of the wait; the last one is a negative x of level 4), the y in every one but kind $28's. The 18
  decoded entries the run never reaches are the side areas' (8 and 10).
- **Kind $28 is sprite 0's place.** The flicker orders the drawer is called in (`$F398`, four of
  them) all start with slot 12, so its one sprite (tile 1, attributes $20: behind the background) is
  sprite 0, and the main loop waits for its hit (`$D1C4`, §3). The level's start puts it at the
  header's `$803F/$8042` (x) and `$8045` (y) (`$F313`-`$F324`); the lists' $28 entries move it ahead
  every two screens or so, to a place of opaque background. Nothing else reads the slot
  (`src/experiments/ram-readers.ts 800 18589 c4 83 69`: only the drawer, and the off-screen check).
- **The drawer** `$F3D8` (Y the slot, from `$F32D`'s loop) lays the slot's picture `$5D,Y` from the
  table at `$A000/$A100` (the level's bank) at x - camera and y `$91` + `$31` - 9 (`$F429`; `$31` the
  header's `$8039`: 9 on level 1, 4 on 2-4, 6 on 5). A slot more than $32 px right of the screen or
  $33 left is freed there (`$F40C`-`$F421`), but kinds $0A and $15.

## 9. The objects table (`src/objects-table.ts` → `out/levels/kinds.json`, `kinds/`)

For xrom's Objects chapter, as T2's: every kind, one picture a kind, its group, how many the lists
place, on which levels.

- **The pictures are the drawer's own**: a sprite of the page belongs to the slot whose drawer
  (`$F49E`/`$F518`, the tile write at `$F4A1`/`$F51B`) last wrote it; the page is taken as `$C494`
  sends it and drawn with the next frame's CHR banks line by line and its sprite colours. Per kind
  the commonest set, among the common ones the fullest, wholly on the field and not faded.
- 34 kinds are drawn over the run. The names are read off the pictures in place
  (`src/experiments/kind-frames.ts <kind>`: eight pieces of the picture round the slot):
  RoboCop; 18 enemies; 2 bosses (`$0A` the ninja android, twice in the factory and twice in the
  computer room; `$15` the giant robot of level 4); a thrown shot `$07`; the 6 pickups (§10); and
  7 others — the floating platform `$24` over the factory's green pool, the jetpack's flame (`$FF` in
  slot 10, set by the game's code), and five that stay where they are put and whose doing the run
  does not show: `$02` (a trash-can lid), `$06`, `$0B`, `$16`/`$1A` (a small gold ball), `$19`.
  Not checked by the user yet.
- `$28` is left out (§8: sprite 0).

## 10. The pickups on the maps (`src/items.ts` → `out/levels/items.json`, the page's layer)

- **The pickups** are kinds $21-$27 but $24 (slot 11): 27 in the lists — 22 on the run's maps, 5 in
  the side areas. What each gives is the status bar's message when the run takes one (stills 20-80
  frames after): `$25` (a gold W) FIRE POWER UPGRADED, `$27` (a blue W) MISSILES UPGRADED, `$26`
  (P) EFFICIENCY INCREASED, `$21` (FUEL) MAXIMUM FUEL. `$22` and `$23` have the pictures of `$25`
  and `$26`; the run takes none of them. Taken by experiment (§11): `$22` SMART BOMB INITIATED,
  `$23` REPAIR ITEM OBTAINED.
- **The take** is `$EF94` (every other frame, `$17` bit 0 clear): the pad's Down (`$00` bit 2), slot
  11 on, the hero's box over slot 11's (`$F242`, X = 0, Y = 11: the boxes of their pictures `$5D`
  from `$BB00`/`$BC00`/`$BD00`, none if `$BE00` is 0). Then by the kind: `$26` adds 3 to
  `$06A0-$06A3`, message 4 (`$F007`); `$27` raises `$1D` up to 2, message 7; `$25` raises `$1C` up
  to 2, message 6; `$22` (`$F03C`) adds 1 to `$0646`, `$0648` = $FF, message $0D; `$21` (`$F052`)
  `$0640` = 3, message $14; `$23` (`$F02B`) adds 1 to `$06A4`, message 8. The run holds Down a few
  frames over each one it takes (frames 1 576-1 579: Right + Down).
- **Taken**: the slot freed (`$50` = 0) on the screen, not by the drawer's off-screen check — 13 by
  the run, the hero over each (his x within 16 px, his `$91` 40 above the item's).
- **Their place**: the kind's picture at the slot's x (as the run spawned it; the list's for the
  five it never does) and the slot's top on the map, `$91` + `$31` - 8 - 59.
  `src/experiments/items-check.ts`: on every frame one is drawn wholly on the field, the game's
  sprites lie on the item's picture to the pixel — 22 of 22, on 3 685 frames (and one frame apart:
  a sprite wrapped at the screen's edge).
- **On the page**: the switch "pickups" (on), a layer under the run's frame: the game's picture of
  each, a glow and a ring with the order the run takes it in (dashed: passed by); while the run plays
  the ones taken by the frame shown leave the map. Checked in the browser: at frame 1 560 the first
  pickup's picture and the run's frame agree on 112 of 112 pixels.

## 11. The side areas walked: the park and the refinery (`src/detours.ts`, `data/detours.json`)

dragonxyk's run passes both doors by, so the side areas had no run on the page. A walk of ours goes
through each, in the game, from a frame of the run.

- **The doors** (`$EF09`, every frame): `$0664` = 1 while the hero's x is within 8 px right of the
  header's `$804E,Y:$804B,Y` and his `$91` & $F0 is `$8051,Y`, Y the entry `$1B`. Level 1: entry 0
  x 1310 / $50 (the street's door), entry 1 x 450 / $B0 (the park's way out); level 2: x 3332 / $90
  and 460 / $B0; level 4 x 988, level 5 x 406 (both $B0). The run stands at level 1's door on frames
  2 170-2 177 and passes level 2's in the air (`src/experiments/doors.ts`).
- **In and out the game's way** (`src/experiments/door-try.ts`): Up held at the door, `$D48B` runs
  after 30 frames and `$1B` goes 0 → 1 — the park (from run frame 2 172), the refinery (from 7 496,
  after walking left to x 3 339). The area's own door takes the hero to entry 2: the street at x 748,
  the factory at x 1 972.
- **The walks** are found by a search over the game itself: from the area's start, short presses
  (4 frames of Right, Left, either with jump or fire, jump, Down, nothing) best-first towards the next
  goal, each 4 × 4 px place of the hero kept once — each pickup in turn, then the way out. The pads go
  to `data/detours.json` (587 and 835 frames) and play as a movie (`detourRun`).
  - The park: the blue W (`$27`) taken on frame 2 299, out on 2 759.
  - The refinery: the P (`$26`) taken on frame 7 945, out on 8 331.
  - The `$23` (repair) on the high ledge of each is not reached: the search ran out of places — 1 302
    in the park, 1 186 in the refinery; the nearest were 42 and 61 px to the side, at the ledge's
    height. In the park the ledge is 92 px above the ground and the hero's highest jump from it 65
    (`$91` 176 → 111). The slot is there (it spawns once
    the low pickup has freed slot 11; with the low one still there, `$23`'s entry is passed by,
    §8). Put on the ledge by experiment (`src/experiments/pickup-try.ts`: `$77/$84`, `$91` = the
    slot's − 40), the hero stands there and takes it with Down from x 14 left of the slot (the
    park) and 24 (the refinery): REPAIR ITEM OBTAINED, `$06A4` + 1. The same on the run's frame
    10 887 takes level 3's `$22`: SMART BOMB INITIATED.
- **Against the maps** (`take-pack.ts`, the same tile check as §5): 0 of 355 488 tiles apart on the
  park's 536 frames shown, 0 of 508 536 on the refinery's 771.
- **On the page**: the walks are packed after the run's frames (take 18 590-20 371, each from 3 s
  before its door for the sound; those lead-in frames are off the page). The page plays the levels
  in its own order, so the park follows level 1 and the refinery level 2. The pickups the walks take
  get a ring with no number ("taken by our walk"), the out-of-reach `$23`s a dashed one. Checked in
  the browser: the spans (park 18 807-19 342, refinery 19 587-20 357), the W and the P leaving the
  map after their frames, no console errors.

## 12. Hacks: Game Genie codes (`src/hack-sets.ts`, `cheats.json`, `fceux/GAME-GENIE.md`, `src/hacks.ts`)

Each code is tried on the run here (`src/experiments/hack-try.ts <from> <to> <sets>`: the cells asked,
with and without, and where the two runs part) and in FCEUX itself (`fceux/hack/try-all.sh`: the game
skill's `capture.sh` with `CAPTURE_GENIE`, FCEUX's own `emu.addgamegenie`; `src/experiments/hack-fceux.ts`
reads the captures). Every code is eight letters; `$C000-$FFFF` is the fixed bank (14/15, the only ones the
run ever has there, `src/experiments/compare-banks.ts`), and the title's two are bank 10's alone.

- **The body** is four parts, `$06A0-$06A3` (25 each at the start; the status bar's Efficiency % is
  their sum less one, the robot's picture shows each). A hit is `$F15B` (A the harm into `$E2`):
  `$0699` the part hit, `$06A0,X` less it, never below 0; all four at 0 and `$3D` = 2, the end
  (`$F1A1`-`$F1BE`). **Immortal**: `STA $06A0,X` at `$F1A1` → `LDA` (SUXYPOSO). On the whole run here
  the run stays the same (level and x on every frame) and ends with the parts at 34/54/44/54 for
  0/0/16/0; in FCEUX the parts never go below 25.
- **Fuel** (`$0640`, 3 at a level's start, `$C356`; FUEL sets 3): A in the flight counts `$0641` down
  and at 0 `DEC $0640` (`$D7A8`) — 256 frames a unit. **Never runs out**: `DEC` → `LDA` (SXXSANVK).
  A held from 8 300: without, 3 → 2 → 1 → 0 on 8 558, 8 814, 9 070 and RoboCop falls (9 083); with,
  3 throughout. In FCEUX with immortal, 3 throughout (the TAS then parts on level 3: it flew with less).
- **The weapons** are two levels, `$1C` the gun (FIRE, RAPID, 3 WAY on the status bar) and `$1D` the
  missiles (MISSILE, HOMING, BANG), `$0659` the one in hand (Select). A gold W raises `$1C` to at most 2
  and sets its rounds `$065E,X` from `$F065` (RAPID 200, 3 WAY 100); a blue W `$1D` and `$0661,X` from
  `$F068` (HOMING 5, BANG 2) (`$EFC1`, `$EFD9`). A shot (`$DD2C`) takes a round of the level in hand and
  at 0 drops it a step (`DEC $1C` `$DD3C`, `DEC $1D` `$DD4A`; BANG's own path `$DCFA` `DEC $0663` /
  `DEC $1D` `$DD19`). A level's start sets both to 0 (`LDA #$00 / STA $1C / STA $1D / STA $0659`,
  `$C098`).
  - **At their best from each level's start**: `#$00` → `#$02` and `STA $0659` → `BIT` (ZEOKPAAA
    GXOKTESE). From 700: `$1C` and `$1D` 2 from 795 on. In FCEUX 2 throughout the run (which parts at
    once: it was played with less).
  - **Never run down**: the three `DEC`s → `BIT` (GZOSOIVG GZUSKIVG GZKSXIVG). Level 2, 3 700-8 100:
    HOMING's last missile drops `$1D` 1 → 0 on 6 804 without; with, it stays 1.
- **The jump** starts `$0368` (the hero's y speed, `$91` += it a frame, one nearer `$035B` every
  `$038F` = 4 frames) at `LDA #$FB` (`$D4F3`). `src/experiments/jump-try.ts 1120`: #$FB 65 px up,
  #$FA 90 (XNNIGKUN), #$F9 119 (ONNIGKUN: the park's ledge, §11, is 92 above the ground), #$F8 152
  (ENNIGKUN), #$F7 174.
- **A jump in the air** (the user asked, after codes for the game seen on Almar's Guides). On the
  ground A held is `$D4E8` → the jump `$D4EE`; in the air (`$17` bit 0, `$D32D`) the hero's code goes
  only to `$D514` (fire, Start, Select). The pad is `$00` now and `$02` the frame before (`$D24B`);
  Start's pause test at `$D52C` (`$00` with it, `$02` without → `$33` = 1) is the game's one new press.
  - **Unbounded** (`airJump`, 12 codes): `$D52C`-`$D538` → `LDA $02 / BMI / LDA $00 / BPL / STA $02 /
    JMP $D4EE` (A's new press; the `STA $02` so the pass through `$D514` after the jump finds A held).
    `src/experiments/air-jump-try.ts 1120` (A tapped every 16 frames): up 175 px, and from `$91` 14
    he comes round to 255 (`$91` has no high byte) and stays lost at 230. FCEUX the same
    (`fceux/hack/jump-taps.fm2`, `src/experiments/jump-fceux.ts`: over the top on 878). Not kept.
    The known Moon Jump (EAXSYIAP ELUIIIGE OZUIZIIX EYOIZISA TZOILIAG, `src/experiments/genie-decode.ts`)
    turns the same test into A held → `$D4EE`, and ends the jump `BEQ $D53A` for `STA $40` at `$D512`:
    `$40` (the drift of a fall from a ledge, `$D440`) is cleared nowhere else in the hero's code.
  - **Double jump** (`doubleJump`, 57 codes): `$D52C` → `JMP $FCE0`, into the fixed bank's empty
    bytes (550 zeros from `$FCDA`; over the run only `$FCDA`-`$FCDC` are read, once each, a table's
    end, `addr-reads.ts`; `entries.ts d52c d539`: the run comes in only at `$D52C`). There: Start's
    test as it was; then in the air with bit 7 of `$17` clear (`$17` is only 0, 1, 2 over the FCEUX
    run, `src/experiments/cell-values.ts`; the landings store it whole), `$0368` not the jump's first
    speed (the byte at `$D4F4`: not the jump's own frames), `$91` ≥ 72, A new → bit 7 on, `JMP $D4EE`;
    else `JMP $D53A`. `air-jump-try.ts`: 1120 up 124 px (65 without), back on the ground; 5244 145,
    12 890 124, 17 473 145; A held, 65 (no second jump); `START=1` pauses. FCEUX: 124 up.
- **Shots** (`$F06B`, each frame): the hero's shots, slots X 4-6 (`$B8,X` < 7), against slots Y 3-1;
  `JSR $F242` meets the two boxes, `BEQ $F074` (`$F087`) to the next when they don't. A hit takes
  `$FC22,X` from `$03C3,Y`; below 0 (`BCC $F0C6`, `$F0C0`) the slot is killed; then `JMP $F10F`, the
  next shot. `src/experiments/hit-try.ts`, B tapped, Right held, immortal, 830-2 400:
  - **Hit anywhere** AEENAEUT (`$F088` → 0: the `BEQ` to its next byte) — the known code's bytes.
  - **One shot hits all** + PAEYYOYE (`$F107`: `JMP $F109`, the next slot).
  - **One hit kills** AOKYAAEP (`$F0C0` `BCC` → `BPL`: X is 4-6) — the known code's bytes.
  - Without: 35 shots, 4 hits, 2 killed, the farthest hit 19 px from the shot; all three: 10 hits, 10
    killed, 197 px. Standing (TAP, 1 000-1 600) hit anywhere alone: 107 px for 19. FCEUX
    (`fceux/hack/walkfire-taps.fm2`): 3 killed without, 8 with.
- **Start on any level**: the title's new game is `LDA #$00 / STA $06A5 / STA $03 / STA $06CA / JMP
  $80F4` (`$8592`, bank 10); a level's start takes `$03` from `$06CA,X` (X = `$06A9`, 0; `$C0A1`) and
  a level's end writes the next there (`$C1D3`). The `#$00` at `$8593` is read in banks 0, 2 and 6
  too (`src/experiments/addr-reads.ts`: 1, 8 and 1 reads of 00 over the run), so the codes turn
  `STA $03` at `$8597` into `LDA #n` (`$8597`/`$8598` are bank 10's alone) and `STA $06CA` stores it:
  OXOAYISE alone is level 4, with PEOEAILA / ZEOEAILA / GEOEAILA levels 2 / 3 / 5. In FCEUX (the run's
  title presses, then nothing) each starts its level on frame 796 and none lags after 801.
  - Here level 2 begun so stays black: its first frames give sprite 0 no background to hit, the NMI
    runs to line 52, and the status bar's wait (`$D1C4`, §3) never reads `$2002` with the flag up.
    FCEUX leaves the wait; `run.ts`'s `leaveOnFlag` (for clips away from the run) gives the wait's
    reads on line 240 the flag, and the level plays.
- **The walk** (the user asked: he walks too slowly) is one step a frame, 1 px: `$D567` by the level
  `$03` — 4 (level 5) `JMP $D60D`, 3 (level 4) `JMP $D97C`, else `$D577`: `LDA $00 / AND #$02 / BEQ
  $D5A5`, Left `$D57D` or Right `$D5A5`, each its wall bit of `$9E`, its screen edge (`$15` 0 / $E6)
  and, past screen x $74, the camera's 1 px (`$D5FD`) instead of his; then `RTS`. Level 3's own
  handler (`$D282` → `$D739`: the jetpack's thrust and fall, `$0375` from $FD up to 8) ends `JMP $D560`
  (`$D979`), so on the ground and in the air he goes across by the same step, 1 px (src/experiments/
  walk-try.ts 8400 100: 92 px in 100 frames). There is no speed to set: the designers' 1 px is three
  `+1`s kept in step — x, screen x `$15`, camera — and the camera starts on `$15` = $74 exactly
  (`BEQ`), in each level's own copy of the step. A bigger step in the code would part the hero's screen x `$15` from his x, so the step is
  taken 2 or 3 times a frame instead: the codes make `$D567` `JSR $07F3 / RTS` (AZVIYISZ UYVSAILA
  YAVSPSOG ATVSZIGA) and a routine held in the console's RAM does `$D567`'s dispatch (`$07E0`, 19
  bytes) twice or thrice (`$07F3`). `$0770-$07FF` is never read or written after the title
  (`FROM=700 src/experiments/free-ram.ts`; before it the power-on clears all of the RAM).
  - `src/experiments/walk-try.ts`: Right from 1 700 for 120 frames 112 / 224 / 225 px (×3 stops at a
    wall, at x 1 089 for ×1 and ×2's 1 088), the camera alike; level 4 Left from 12 400 120 / 240 / 360
    px; level 5 72 / 144 / 216. A walk off a ledge goes on in the fall as before, so faster he may
    land past a low wall instead of against it (level 2's start, Left).
  - Against the maps (`src/experiments/walk-check.ts`, take-pack's tile check): ×3 Right from 1 700
    and from 4 060, 600 frames each, and level 5, 0 tiles apart of 390 789, 390 831 and 201 600 — the
    game draws its new columns in time. On level 4 the frames where the camera stops at x 3 351-3 386
    are apart or off the camera's check with the plain walk too (176 tiles), so not the walk's.
  - In FCEUX (`fceux/hack/try-all.sh walkFast walkFaster`, the RAM held by capture.sh's new
    `CAPTURE_RAM`; `src/experiments/walk-fceux.ts`): to frame 3 600 the steps on the ground with Right
    or Left held are 2 px (1 053 frames) or 3 px (630) for the run's 1 px; the run then parts, as it
    must.
  - **By Game Genie codes alone** (the user asked; `src/hack-sets.ts` walk2short, walk2): the steps
    rewritten in place, ×2, in the bytes they had — the run comes into each only at its first byte
    (`src/experiments/entries.ts`). x + 2 and `$15` + 2 below $74 (`BCS`, not `BEQ`, so an odd `$15`
    cannot step over it), and past it the camera by its own code entered one byte late: past its
    `CLC` (`$D5FE`, `$D6B5`) its `ADC #$01` adds 2 with the carry set, past its `SEC` (`$D9CD`) its
    `SBC #$01` takes 2 with the carry clear — its other caller (`JSR $D5FD`, `$D2C0`) keeps 1. Level 5's
    left step is put together anew (`asm()`, 54 of its 58 bytes). Levels 1-3 (with the flight):
    `$D5E7`-`$D5FC` and `$D589`-`$D59B`, 33 codes; with level 4 (`$D9B6`, `$D9EE`) and 5 (`$D69E`,
    `$D61F`) 136. `walk-try.ts`: the same px as walkFast on every level (224, 168, -240, 144, -224);
    `walk-check.ts`: 0 tiles apart Right from 1 700 and 4 060 and Left on level 5, the rest only where
    the plain walk is apart too (level 3's camera stop at x 695-720, level 5's room at camera x
    112-181). In FCEUX: 2 px ×935 to frame 3 600. Left at 1 px: each area's last stretch, where he
    walks the screen to its edge (`$D5D1`, `$D688`, `$D9A2`; ~60 codes more); a real Game Genie takes
    3 codes, so either way it is for FCEUX.
- Not found yet: enemies dying of one shot — the shots' handler (`$DDA5`, slots 4-6) holds no hit
  test of its own, and the enemies' handlers are in the levels' banks.
- **The hacks page** (`src/hacks.ts <dir>`): a clip of each from the run, the game above and the code
  below (the jumps four across), and the level starts as stills begun by their codes (here with
  `leaveOnFlag`).
