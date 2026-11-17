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
