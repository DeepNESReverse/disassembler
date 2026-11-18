# Teenage Mutant Ninja Turtles III: The Manhattan Project (USA) — what is known, and the experiment behind each claim

Cartridge: `Teenage Mutant Ninja Turtles III - The Manhattan Project (USA)`, mapper 4 (MMC3), 256 KB
PRG, 256 KB CHR, read in place from `~/roms/dendy/nes` (`src/rom.ts`, `TMNT3_ROM=` to change it; never
copied here). The speedrun is Geesk, GJJJGJJJ & aiqiyou's two-player TAS, TASVideos publication 4420M
(26:56.29, FCEUX 2.2.3, 156 035 rerecords; it obsoletes 3979M by Geesk & GJJJGJJJ): the whole game,
both pads played. `fceux/geesk-gjjjgjjj-aiqiyou-teenage-mutant-ninja-turtles-3.fm2`, 97 137 frames,
no four score, no reset in the movie. It is used only for where a player goes.

The other current publication is Dasrik's one-player 720M (33:46.00, FCEU 0.98.12, an old `.fcm`).
4420M was taken for being FCEUX's own `.fm2` and the faster complete game.

## 1. The cartridge is the TAS's

- Our `~/roms/dendy/nes` file: SHA-1 `b415746db6f5165d88d61a25cdc18eeda0aaba48`, MD5
  `93103629a87a71053ac4b6709302c3d6`; a NES 2.0 header `4E 45 53 1A 10 20 40 08 00 … 01` (mapper 4,
  16 × 16 KB PRG, 32 × 8 KB CHR, default expansion device 1 = standard pads).
- PRG+CHR (past the header): SHA-1 `b3228341c41edd6751af37fd3dc83b07899a6d55`, MD5
  `af57c886e9d1292d4e0f84e057a5dae6`.
- The movie names its ROM `TMNT3` and holds the MD5 FCEUX took of the PRG+CHR it ran,
  `romChecksum base64:r1fIhunRKS1OD4TgV6Xa5g==` = `af57c886e9d1292d4e0f84e057a5dae6`: ours. TASVideos
  lists the ROM as `Teenage Mutant Ninja Turtles III - The Manhattan Project (U) [!]`.
- FCEUX gets a copy with a plain iNES 1 header (`4E 45 53 1A 10 20 40 00` and zeros), written outside
  every repo as `~/roms/tas/Teenage Mutant Ninja Turtles III - The Manhattan Project (USA) (iNES).nes`
  (SHA-1 `30b6afb694ab5045b88f723a1ade44575c33fb69`, MD5 `483695de094f4dd49652c5bc78bdba19`), as with the
  other games.

## 2. FCEUX plays the movie to the end

`fceux/capture.sh` (FCEUX 2.6.6, 2026-11-18, unattended, mute, its own settings): all 97 137 frames
captured in about three minutes, the last `f` line is 97 137, 487 frames lagged. The capture is
221 MB (`fceux/movie_capture.play.txt`, gitignored).

- Pad 2 is pressed on 50 859 rows of the movie. The capture's `f` lines log pad 1 only
  (`movie_capture.lua`); pad 2 is taken from the movie itself.
- `$0058` steps 0 → `$0E` through the run (`src/experiments/capture-rare-cells.ts`): on frames 7 789,
  13 086, 18 692, 27 011, 36 940, 40 137, 50 057, 52 555, 64 017, 66 865, 71 800, 79 319, 85 940 and
  95 302 — fifteen values, the last 1 835 frames before the movie's end. What each value is (a scene,
  a part of one) is for the maps.

## 3. The run on the headless NES in step with FCEUX, instruction for instruction

**Result** (2026-11-18). `src/sync.ts --off 0 --at240` compares `$0010-$07FF` but the stack page as
each FCEUX frame ends (line 240 here), all 97 135 frames:

- leaving out `$43/$44/$037F` (the main loop's register, below): **7 frames differ, one cell each,
  and the next frame is the same again** (9 480 `$00B6`, 9 584 `$0228`, 10 456 `$02C8`, 10 494
  `$0289`, 10 504 `$023D`, 67 762 `$0019`, 96 702 `$02B3`);
- with them, 2 678 frames differ, all in `$43/$44/$037F` and none twice running: the register steps
  every 45 cycles, and the two frame ends fall an instruction apart now and then (FCEUX's grid and
  this NES's are a sixth of a cycle apart, alternately);
- `src/experiments/frame-ends.ts` (`DRIFT=1`, below) over the whole run: the instruction FCEUX's frame
  ends at is this NES's at the same cycle (FCEUX's count + 27 280 here) on 96 952 frames; on the
  other 183 FCEUX's `c` line is 4 cycles off because its frame ended inside a DMC stall, and the
  next frame is in step again. It never parts.

Stills of the run (`src/experiments/run-stills.ts`, `runs/stills/`) show the two turtles
(Donatello and Raphael, Michelangelo later) through every change of `$0058` and, at the movie's end,
the last fight with Super Shredder in the Technodrome; 300 frames past the movie's end (no input) he lies beaten (`runs/stills/f-97430.png`).

`Run` (`src/run.ts`, `FIRST = 0`): `new Run(); run.to(f)` is the game as FCEUX had it after movie
frame f, both pads from the movie.

The tools are Bad Dudes' (`src/machine.ts`: FCEUX's `_PI` for the IRQ, the 512-cycle sprite DMA, the
PPU bus), with these changes, each found by comparing FCEUX's own record with this NES's:

- **The second pad** (`Machine.buttons2`): xrom-libs' NES has one pad and answers `$4017` with `$40`.
  The game reads both pads eight bits each, twice, and keeps them only when both reads agree
  (`$F8E8` → `$F91F`). The capture logs pad 1; pad 2 comes from the movie (`Run.pads2`).
- **The DMC's fetches stop the CPU for 4 cycles** (`FceuxDmc`, FCEUX 2.6's `DMCDMA` and
  `FCEU_SoundCPUHook` line for line: the hook runs before each instruction with its base cycles
  counted; a fetch there is four `X6502_DMR`, `ADDCYC(1)` each; the bit timer counts down from
  `DMCacc = 1`, `DMCBitCount = 0` at power-on). The game's main loop (`$F7F1-$F811`) does nothing
  but step a 16-bit shift register `$43/$44` (45-46 cycles a step) until the NMI, which runs the
  whole game; `$D99F` and others read `$43`. So the random numbers hang on how many cycles the main
  loop gets each frame. On frame 269 the title's Start plays a voice through the DMC (`$4010 = $0E`,
  `$4013 = $FC`: 4 033 bytes, one every 576 cycles); without the stalls the mapper writes drifted
  −4, −8 … −24 cycles within frame 270 (`src/experiments/cycle-compare.ts` against the timing
  capture `fceux/timing/`) and `$43/$44` parted for good there.
- **FCEUX's power-on and its dot clock** (`Machine.clockFrame`). FCEUX's first frame starts at its
  line 240, the CPU at cycle 0 with no reset sequence, and the PPU is dead for two frames (no vblank
  flag, no NMI: `ppudead = 2`); then each frame is 89 342 − kook dots, kook 0, 1, 0 … (the pre-render
  line's `X6502_Run(16 - kook)`); the flag comes at line 241 + 0, the NMI 12 dots later, the MMC3's
  clock 256 dots into the pre-render line and 266 into a visible one. xrom-libs' NES started the CPU
  at line 0 after a 7-cycle reset with a vblank already in frame 0, so the reset's two vblank waits
  (`$F7B7`) ended elsewhere and the CPU sat 3 cycles off FCEUX's against the PPU for the whole run:
  the NMI then came one instruction late now and then (movie frame 705: FCEUX took it after `$F7F3`,
  this NES after `$F7F5`), and on frame 707 the NMI read `$43` a step later. The CPU now waits here
  until line 240 of frame 0, the next two lines 241 stay down, and the NMI, the MMC3's clocks and the
  `$2002` flag fall where FCEUX's dot count puts them on each frame (a sixth of a cycle apart from
  frame to frame on this NES's 29 780.5-cycle grid). Bad Dudes' measured numbers (NMI 2.5 cycles past
  `vblankAt`, IRQ at dot 265) are this same clock seen through its reset on frame 5.
- **`$2002` as FCEUX's old PPU reads it**: an instruction that starts before the flag's time reads it
  clear, one that starts at it or later reads it set, and no read cancels the flag or the NMI.
- **Rendering is asked at the MMC3's dot**, not at the line's start (FCEUX: `if (ScreenON ||
  SpriteON) GameHBIRQHook()` after the 256 / 266 dots). On movie frame 79 166 the game turns rendering
  off inside the pre-render line before dot 256; this NES clocked the MMC3 there, took an IRQ FCEUX
  never took (`$E000` written on line 261) and parted.

How it was found (2026-11-18), for the next game:

- `src/experiments/frame-ends.ts`: the timing capture's `c` line (FCEUX's cycle and PC as each frame
  ends) beside the instruction this NES starts at that cycle. In step the PC is the same and the
  drift 0; `DRIFT=1` lists the drift per frame.
- **The trace capture**: `CAPTURE_TRACE=<from>:<to>` (and `CAPTURE_UNTIL=<frame>` to stop early) in
  the skill's `movie_capture.lua` writes every instruction FCEUX runs on those frames with its cycle
  count (`movie_capture.trace.txt`). `src/experiments/trace-compare.ts` lays this NES's beside it
  and names the first instruction that parts. Note: two FCEUX runs need not share the cycle count's
  origin; align by the frame (the `c` lines), not the number.
- `src/experiments/frame-events.ts` (the NMI and IRQ entries, the DMC stalls and the main loop's
  steps per frame), `nmi-edge.ts` (where each NMI is taken against `vblankAt`), `dmc-phase.ts` (a
  search over the DMC timer's phase, made before the power-on was found: no phase alone fixed it).
- A drift of 4 on a single frame that comes back the next (about one frame in 40 with the voices
  playing) is the `c` line's moment, not the run: FCEUX ends the frame inside a DMC stall. The trace
  of frames 2 917-2 918, one of them, matches instruction for instruction.

## 4. Where an area lies in the cartridge (`src/level.ts`)

- **The area** is `$0058`: 0 through `$0E` in the run, fifteen areas in eight scenes (the run's
  "SCENE n CLEAR" screens: scene 1 is area 0; 2 is 1-2; 3 is 3; 4 is 4-6; 5 is 7; 6 is 8-9; 7 is
  10-11; 8 is 12-14). `src/maps.ts` names them.
- **The camera** is `$0762:$0761` across (the RAM of the frame before equals the x the PPU draws
  the field with on every frame of 600-5 000, `src/experiments/camera-cells.ts` with `LAG=1`) and
  `$0764`, `$0763` down: screen row and pixel, the world's y = `$0764` × 240 + `$0763` (area 0's pier:
  `$0764` = 1 puts the field at the nametable's line 240, `src/experiments/cam-path.ts`).
- **The area's header** (`$89E7`): `$8F99` + 2 × area in the fixed bank (PRG `$3CF99`) points at
  12 bytes:
  - +0 `$86` the screen list, a word a screen (the CPU address of its layout), row by row;
  - +2 `$88` the blocks, 16 bytes each: 4 rows of 4 tiles (`$8E17`: `$88` + 16 × block);
  - +4 `$8A` the blocks' attribute bytes, one a block (`$89D4`);
  - +6 `$8C` a fourth table (an event of type 4 replaces it, below);
  - +8 `$8E` the width in screens − 1 (`$8DA9`: screen = row × (`$8E` + 1) + column), +9 `$8F` the
    height − 1;
  - +10 `$59` the data's bank: `$A000` is 8 KB bank `$59`, `$C000` bank `$59` + 1 (`$8705` sets
    MMC3 R7 and R6 with the PRG-mode bit; banks count modulo 32);
  - +11 `$95`.
  Entry `$0F` repeats area 0; entry `$10` (1 × 16 screens, bank `$2C`) is not in the run.
- **The screen list's start moves.** The camera counts screens from `$86:$87`, not from the
  header's list: on movie frame 4 861 `$A182` sets it to `$A019`, a row of 12 screens on
  (`src/experiments/screen-starts.ts` over the capture; no other area's moves in the run). Area 0's
  rows 0 and 1 list the same screens but screen 7 (`$A261`: the beach's end; `$A061`: the way down
  to the pier), so the beach's last fight opens the way by changing rows. `level.ts cameraOf` puts
  the camera on the map from it (`src/experiments/where.ts`: the field's best place over the whole
  area agrees: (2 040, 392) for camera x 2 040, `$0764` 0, `$0763` 152, start at row 1), and the
  frames before the move on row 1 too, the map being row 1's.
- **The lift (area 10) is one screen.** Its grid is 1 × 1 and the screen list holds `$C22F` four
  times; the field never scrolls (one band, y 8 or 240 in the nametables) and nothing is written to
  the nametables while it rides: the building's walls pass by the background's CHR banks, R1 `$C8`,
  `$CA`, `$CC`, `$CE` in turn, a step every 4 frames (movie frames 68 000-68 040,
  `src/experiments/bg-banks.ts`, `src/vram-origins.ts 68000 68060`: 0 writes). `$0764:$0763` counts
  the ride, 0 to 1 244 (`src/experiments/cam-path.ts`); the roof at its end is drawn into the
  nametables from movie frame 71 300. `cameraOf` puts the lift's field on its one screen.
- **The blimp (area 11)** is a band of its own: while it fights (movie frames 75 000-77 000) lines
  6-89 are drawn from another place of the nametables (`src/experiments/line-bands.ts`: frame 76 000, line 6 y 268)
  over the roofs, which keep the camera's scroll below. The map is the roofs'; the page lays the
  field by the lines that scroll with line 100.
- **The hall's treadmill (area 8).** From movie frame 59 898 to 62 377 the camera stands at
  x 3 040 while the walls (frame lines 2-95) run past the turtles; the floor (lines 96-191) keeps
  the camera's scroll, shaking a pixel (`src/experiments/line-bands.ts`: frame 60 200, lines 2-95
  x 187, lines 96-191 x 223). The object at `$A93F`-`$A9B8` drives it: its place `$0393:$0392`
  (8.8) gains its speed `$0395:$0394` each frame, up to 2 px (`src/experiments/step-cells.ts`:
  `$0393` and its copy `$0390` step by 2 on 98 % of frames), and it sends foes as the place passes
  marks (`$A961`). Nothing is drawn for the walls: the nametables get only the doors' patches,
  tile rows 5-6 and 25-26 (`src/experiments/nt-writes.ts`). The walls' band loops 256 px of the
  map: on four of its frames every sampled tile of the band but the doors agrees with the map's
  tile at x0 + ((the scroll's x − x0) mod 256) for x0 from 2 944 to 3 040
  (`src/experiments/treadmill-loop.ts`: 868 of 868). The walls run 4 736 px at the farthest, roll
  back a little as the treadmill slows, and on movie frame 62 377 the game puts them back on the
  floor's scroll in one jump (line 40 from x 91 to 226), 4 608 px on the unwrapped way.
  `src/treadmill.ts` lays the stretch out (`out/levels/08-unrolled.png`, `treadmill.json`): the
  loop from x 3 041, the hall after it 4 864 px on (19 × 256, the first multiple of 256 past the
  farthest point, so the loop meets the hall in phase); the field follows the walls frame by frame
  and jumps with them at the end. Against the run every sampled wall tile agrees on the laid-out
  map, before, through and after the jump (`src/experiments/treadmill-seam.ts`: 248 of 248 on
  59 880-60 000 and 62 280-62 440); the floor, which stands in the game, does not under the moving
  field. The page's "treadmill laid out" switch shows it on the hall's map.
- **A screen** is 64 bytes, 8 rows of 8 blocks of 32 × 32 px (`$8DC5`); the last row is drawn half
  (`$8CD7`: from block `$38` on, tile rows 0-1 only), so a screen is 256 × 240. The column builder
  (`$8CAC` → `$8CC5`) queues 28 tiles a column in the VRAM queue at `$0300` (`$81AB` sends it), and
  the attribute bytes through `$89C0`.
- **The area's events** (`$FB4E`-`$FC01`): `$FC02` + 2 × area points at 4-byte entries: the
  camera's x (hi, lo), a type and an argument. An entry runs when the camera's x (`$7C:$7B`) passes
  the x of the entry before it (the first at the area's start, `$8A5B`). Type 0 sets `$78`; 1 the
  background's CHR banks (`$FD44` + 2 × argument into `$30`, `$32`: MMC3 R0, R1, `$F5A6`); 2 four
  bytes from `$FD51`; 3 `$65`; 4 the fourth table (`$FD88`); 5 `$62`; 6 and up `$A8`-`$AB` from
  `$FD94`. Area 0's beach has R0, R1 = `$B8`, `$B4` and its pier `$B4`, `$B6` from x 1 028 (movie
  frame 3 771, `src/experiments/chr-writes.ts`, `bg-banks.ts`).

## 5. The maps against the game (`src/check.ts`, `src/render.ts`, `src/looks.ts`)

- `src/render.ts` → `out/levels/<area>.png`: the tiles of the area the run shows (`src/seen.ts`:
  every tile inside the field on a frame laid on the map, from the packed run), in their box, the
  rest clear; `WHOLE=1` → `out/levels/whole/`: every screen of the grid. A tile column is
  drawn with the CHR banks and palette the run had while that column was mid-screen
  (`src/looks.ts` → `out/levels/looks.json`: per area and 8 px of camera x, the look seen on the
  most frames, fades left out), since the events change the banks along the way. Columns the
  camera passes under both of area 0's bank pairs (the fence at x 1 024-1 280) are drawn with tiles
  that are the same in both.
- `src/check.ts 20`: on every 20th frame of the run, every tile of the field (lines 0-191, above
  the status bar) is compared, number and palette, with the decoded area at the camera (searched
  ±8 px: the frame shows the camera of the frame before):

  | Area | Frames | Tiles | Differ |
  | ---: | ---: | ---: | ---: |
  | 0 | 259 | 184 767 | 5 280 (2.9 %) |
  | 1 | 7 | 3 136 | 457 (258 frames apart: the sea is drawn line by line) |
  | 2 | 247 | 151 097 | 8 022 |
  | 3 | 381 | 253 479 | 3 229 |
  | 4 | 493 | 348 120 | 11 863 |
  | 5 | 150 | 78 205 | 217 |
  | 6 | 490 | 349 623 | 6 772 |
  | 7 | 115 | 47 468 | 31 |
  | 8 | 568 | 359 155 | 2 542 |
  | 9 | 79 | 56 513 | 5 998 |
  | 10 | 2 | 1 426 | 0 |
  | 11 | 305 | 185 775 | 1 918 |
  | 12 | 325 | 232 093 | 381 |
  | 13 | 466 | 332 396 | 9 579 |
  | 14 | 88 | 62 744 | 336 |

  The differing tiles are small patches the game redraws over its map (`EXAMPLES=1`): a 4 × 2 tile
  patch of area 0's first house at tile (76, 4), a blinking sign in area 4 (`$E2` → `$EA`), the
  room of area 9 drawn over as its boss fights, area 13's doors. Who writes them is still to tag.

- **The first frames of an area show the last one's picture.** Areas 12 and 13 share their screen
  list and blocks; for 30 frames after the change (85 941-85 970) the screen still holds area 12's
  end, which matches area 13's row 0 at x 1 241 (`src/experiments/where.ts`), while the camera is
  already area 13's (0, row 0, then row 1 from 85 971). The page took them for area 13 and grew its
  map by a strip at the top. `src/take-pack.ts` now lays a frame of a new area on the map only
  once the game has written 256 tiles of it into the nametables or the field's scroll has moved
  since the change; area 13 is row 1 alone (`src/experiments/placed-frames.ts 14`: from frame
  85 979). (Not by the field's distance from the camera: area 7's scroll sits 64 px right of its
  camera for good, `src/experiments/camera-lag.ts`.)
