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
