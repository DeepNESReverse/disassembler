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
