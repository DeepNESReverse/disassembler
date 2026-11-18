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

## 3. The run on the headless NES (in progress)

The tools are Bad Dudes' (`src/machine.ts`, its FCEUX timing for the MMC3: the NMI 2.5 cycles after
the vblank flag, the IRQ clocked at dot 265, `_PI`, a 512-cycle sprite DMA), with two additions:

- **The second pad** (`Machine.buttons2`): xrom-libs' NES has one pad and answers `$4017` with `$40`.
  The game reads both pads eight bits each, twice, and keeps them only when both reads agree
  (`$F8E8` → `$F91F`).
- **The DMC's fetches stop the CPU for 4 cycles**, as in FCEUX (`FceuxDmc`). The game's main loop
  (`$F7F1-$F811`) does nothing but step a 16-bit shift register `$43/$44` (45-46 cycles a step)
  until the NMI, which runs the whole game. So the random numbers depend on how many cycles the
  main loop got each frame. On frame 269 the title's Start plays a voice sample through the DMC
  (`$4010 = $0E`, `$4013 = $FC`: 4 033 bytes, one every 576 cycles), and without the stalls this NES
  ran 4 cycles ahead per byte: `src/experiments/cycle-compare.ts` against the timing capture
  (`CAPTURE_TIMING=1`, `fceux/timing/`) showed the mapper writes drifting −4, −8 … −24 cycles within
  frame 270, and `$43/$44` parted for good on frame 269. With the stalls the drift is gone.
