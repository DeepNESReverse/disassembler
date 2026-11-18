# Teenage Mutant Ninja Turtles II: The Arcade Game (USA) — what is known, and the experiment behind each claim

Cartridge: `Teenage Mutant Ninja Turtles II - The Arcade Game (USA)`, mapper 4 (MMC3), 256 KB PRG,
256 KB CHR, read in place from `~/roms/dendy/nes` (`src/rom.ts`, `TMNT2_ROM=` to change it; never
copied here). The speedrun is Baxter's one-player TAS, TASVideos publication 571M (27:03.42, FCEU
0.98.12, 45 800 rerecords; it obsoletes his 104M): the whole game, Donatello alone. It is used only for
where a player goes.

The other current publication is X2poet's two-player 1716M (30:20.92, FCEU 0.98.26, 109 255 frames,
95 356 rerecords). Both are old `.fcm` movies; 571M was taken as the faster complete game with one pad.

## 1. The cartridge is the TAS's

- Our `~/roms/dendy/nes` file: SHA-1 `78e552f3d881451cead6060e4bfa9211c070d281`, MD5
  `2805945f74fcd4fe068f29a6a2625eab`; a NES 2.0 header `4E 45 53 1A 10 20 40 08 00 … 01` (mapper 4,
  16 × 16 KB PRG, 32 × 8 KB CHR, default expansion device 1 = standard pads).
- PRG+CHR (past the header): SHA-1 `dee9cf8dcc91de3f9c65181a07e7e84f7570363d`, MD5
  `d39b6d82cd08ccb83f26a66499277ddc`.
- TASVideos lists the ROM as `Teenage Mutant Ninja Turtles II - The Arcade Game (U) [!]`, SHA-1
  `40FF068D2A7BE1202D843C2A9DC1220F087A094A`, MD5 `63D85DB88F52E9A1C3DA2E7813E5B0E1`. Both movies hold the
  MD5 FCEU took of the PRG+CHR it ran, `d39b6d82cd08ccb83f26a66499277ddc`: ours.
- FCEUX gets a copy with a plain iNES 1 header (`4E 45 53 1A 10 20 40 00` and zeros), written outside
  every repo as `~/roms/tas/Teenage Mutant Ninja Turtles II - The Arcade Game (USA) (iNES).nes`. Its
  SHA-1 and MD5 are exactly TASVideos' (above): the `[!]` dump is this file.

### The movie

`fceux/baxter-teenage-mutant-ninja-turtles-2.fcm` (FCM v2, 109 151 bytes, emulator version `0x2658`,
flags `0x12`: from reset; author `Baxter`, ROM name `Teenage Mutant Ninja Turtles II - The Arcade Game
(U) [!]`), 97 405 frames. `src/fcm-to-fm2.ts` (RoboCop 3's port of FCEUX's `convert_fcm`, now taking
the publication number) writes `fceux/baxter-teenage-mutant-ninja-turtles-2.fm2`: all 30 024 data bytes
read, a power command on frame 1.

- Pad 1 carries the run: 18 855 updates.
- Pad 2 presses Start once: on at 60 209, off at 60 210 (the deltas' frame count).
- Pad 3 presses A for six frames, 95 654-95 659: FCEU had no four score on, so the game never read it.
  The `.fm2` drops it (`fourscore 0`), with a warning from the converter.

## 2. FCEUX plays the movie to the end

`fceux/capture.sh` (FCEUX 2.6.6, 2026-11-18, unattended, mute, its own settings): all 97 405 frames
captured in about five minutes, the last `f` line is 97 405, 23 frames lagged. The capture is 171 MB
(`fceux/movie_capture.play.txt`, gitignored).

- `$0042` steps 0 → `$0B` through the run (`src/experiments/capture-areas.ts`): on frames 5 933, 7 884,
  15 490, 23 949, 32 786, 41 425, 48 610, 52 573, 64 535, 77 795 and 91 517 — twelve values, the last
  5 888 frames before the movie's end. Stills 300 frames after each (`src/experiments/run-stills.ts`,
  `runs/stills/`): the burning building, April's room, the street, the sewer, the snowy street, the
  car park, the highway, the bridge, the docks' gate, the dojo, the Technodrome's halls, Shredder.
  What each value is (a stage, a part of one) is for the maps.
- Pad 2's Start (§1) is read: `$0039` and `$003B` hold `$10` on frame 60 211 only. No second turtle
  comes in (the still at 60 300 has Donatello's panel alone).
- The movie's last frame is in Shredder's fight; played on with no pads (`src/experiments/after-end.ts`,
  `runs/after-end/`), the Technodrome blows up within 900 frames, the epilogue follows, then the
  staff roll. The run reaches the ending.

## 3. The run in step on the headless NES

TMNT III's `src/machine.ts` (the same maker's MMC3 game) is used as it is: FCEUX's power-on (the CPU
from FCEUX's line 240, the PPU dead two frames), the dot clock for the NMI, the MMC3 and `$2002`,
FCEUX's DMC stalls, the second pad. Nothing had to change.

- The main loop at `$FDE7` only spins a random number until the NMI: `INC $22; CLC; LDA $22;
  ADC $1B; STA $22; JMP $FDE7`, 19 cycles a turn, `$1B` the frame count. So every cycle shows.
- FCEUX's trace of frames 1-8 (`CAPTURE_TRACE=1:8 CAPTURE_TIMING=1`, `fceux/trace-boot/`, gitignored)
  beside this NES's (`src/experiments/trace-compare.ts`, `OFF=27280`): all 70 959 instructions agree,
  PC for PC, and here − FCEUX stays 27 280 cycles from the reset at `$FDA1` on — as on TMNT III.
- FCEUX's frame ends one line before this NES's line 241 (`src/experiments/frame-ends-boot.ts`: 111-114
  cycles later here, frame after frame), and in that line the loop turns six times. Compared at line
  241, `$22` differed on every frame; compared at line 240 (`sync.ts --off 0 --at240`) it differs on
  856 of the first 15 000 frames, always by one `INC` (1) or one whole turn (1 + `$1B`): the line-240
  snapshot falls a few cycles off FCEUX's own, within one turn of the loop. It never stays apart.
- With `$22` ignored (`IGNORE=22 sync.ts --off 0 --at240`, `runs/sync-at240-ign22.txt`): **one** frame
  of 97 403 differs, by one cell — `$075F` (`11` here, `00` in FCEUX) on 32 786, the frame `$0042`
  becomes 5. Every other cell of every other frame is FCEUX's.
- `new Run(); run.to(f)` is therefore the game as FCEUX had it after movie frame f (`Run.FIRST = 0`).
