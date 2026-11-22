# Chip 'n Dale Rescue Rangers 2 (USA) — what is known, and the experiment behind each claim

Cartridge: `Chip 'n Dale - Rescue Rangers 2 (USA)` (Capcom, 1993), mapper 1 (MMC1), 128 KB PRG, 128 KB
CHR, read in place from `~/roms/dendy/nes` (`src/rom.ts`, `CHIPNDALE2_ROM=` to change it; never copied
here). The speedrun is feos's one-player TAS (Chip only), TASVideos publication **2044M** (submission 3597S,
15:13.80, FCEUX 2.1.6, 64 394 rerecords), `fceux/feos-chipndale2-1player.fm2`, 54 918 frames, pad 1
only, no four score. It is used only for where a player goes.

**Why this run** (decided alone, 2026-11-22, the user away): the current one-player publication is
Tegron & feos's **6418M** (12:40.48, BizHawk 2.10 NesHawk, `.bk2`), which obsoletes 2044M. Converted to
`.fm2` (`src/bk2-to-fm2.ts`, kept as `fceux/tegron-feos-chipndalerescuerangers2-1p.fm2`) it does not
play to the end in FCEUX (§2), so the older run, made on FCEUX itself, is the one on the maps. The
current two-player run (3942M, FCEUX) would put two heroes on the maps.

## 1. The cartridge is the TAS's

- Our `~/roms/dendy/nes` file: SHA-1 `f3be7e53547087ca2a7b0f9040a2bb5e8e773bd0`, MD5
  `e3200570577098ac9a77a8023736b711`; a NES 2.0 header `4E 45 53 1A 08 10 10 08 00 … 01` (mapper 1,
  8 × 16 KB PRG, 16 × 8 KB CHR, default expansion device 1 = standard pads).
- PRG+CHR (past the header): SHA-1 `62298489faf7a482af33be307631d7ff5d9003f6`, MD5
  `71e7ef754a716ced5b306a1e5b6e93c1`.
- TASVideos lists the run's ROM as `Chip 'n Dale Rescue Rangers 2 (U) [!]`, SHA-1
  `A60BA28ACA558FE3527D46B0DF33BDD038D4C635`, MD5 `E78EB3226A9E09113BE319FEE1A84F4D`; the bk2's header
  names the same SHA-1. Our PRG+CHR behind a plain iNES 1 header (`4E 45 53 1A 08 10 10 00` and zeros)
  hashes to exactly these: that file is written outside every repo as
  `~/roms/tas/Chip 'n Dale - Rescue Rangers 2 (USA) (iNES).nes`, and FCEUX gets it.
- feos's older `.fm2` (2044M) has `romChecksum base64:cefvdUpxbO1bMGoeW26TwQ==` = `71e7ef75…`, our
  PRG+CHR.

## 2. FCEUX plays the movie to the end

- **6418M, converted, desyncs.** The bk2 holds 45 704 rows of pad 1 (`|..|UDLRSsBA|`). With one empty
  frame in front, as Bart vs. the World needed, the game parts from the run in the first stage's
  cut-scene: the bomb's wires are not cut, the scene waits 6 000 frames, and Chip dies in the sewer
  (GAME OVER on frame 16 393; `runs/stills/` of that capture, `fceux/m6418/`). The game's state `$40`
  (§3) per shift of the whole movie (`src/experiments/shift-try.ts 17000 -2 3`): with no lead frame
  (shift −1) seven stages are cleared (`$40` = 5 on 4 626 … 29 432), then the crane-tank boss is
  fought for 11 000 frames and GAME OVER comes on 44 191. Shifting the rows from that stage on by
  −2 … +2 (`src/experiments/tail-shift.ts 30200 k`) never clears it before the movie ends. A NesHawk
  movie that parts from FCEUX this late is not repaired by shifts; it was left.
- **2044M plays to the end.** `capture.sh` (FCEUX 2.6.6, 2026-11-22, unattended) played all 54 918
  frames: the last `f` line is 54 918; 901 frames lagged.
- **The game's state is `$40`** (the main loop `$D07C LDA $40 / JSR $C54E`, a jump table): 0-2 the
  title and the player select, 3 an area loading, 4 play, 5 STAGE CLEAR, 6 the bonus game, 7 GAME
  OVER, 8 CONTINUE/END. `src/experiments/capture-states.ts`: in 2044M nine STAGE CLEARs (frames
  4 829, 9 341, 13 334, 15 761, 21 345, 27 685, 32 979, 38 646, 54 371) and never 7 or 8.
- **`$0072` counts the stages cleared** (1 … 8, then 0 after the last, on 54 371), and the last
  stage is the robot (`runs/stills/f-49500.png` …); the movie ends in the bonus game after it.
- **The ending.** The movie's last input is in that bonus game: the ending's own screen comes after
  the movie, not in it.

## 3. The run in step with FCEUX on the headless NES

`src/sync.ts --off 0 --at240` (`IGNORE` = the sprite page `$0600-$06FF`) plays the movie's pads here and
compares `$0010-$07FF` but the stack page as each FCEUX frame ends: **28 frames of 54 916 differ, one
cell each, and the next frame is the same again** (`runs/sync-at240.txt`: `$05E3`, `$05DD`, `$0033`,
… — never the state, the stage or the area). `new Run(); run.to(f)` is the game as FCEUX had it after
movie frame f.

- **What stands**: part 1's `src/machine.ts` (TMNT III's: FCEUX's power-on, the CPU starting at its
  line 240, the PPU dead for two frames, the NMI and `$2002` from FCEUX's dot clock), `run.ts`,
  `sync.ts`, unchanged but for the movie's name. The game clears its RAM at power-on (`$C13C-$C157`),
  so FCEUX's power-on RAM pattern does not matter.
- **The sprite page is `$0600`** (the NMI's `$C012 LDA #$06 / STA $4014`), not `$0200` as in part 1.
- **The engine is not part 1's**: of part 1's fixed bank (`$C000-$FFFF`) cut in 1 024 pieces of 16
  bytes only 2 are found anywhere in part 2's PRG; none of part 1's routines (the screen builder
  `$DF8A`, the scheduler `$FE90`, the zone tables `$E096`, the step `$C909`) is there
  (`src/experiments/engine-compare.ts`). Everything below is found again on this cartridge.
- Stills of every state change + 90 frames and every 1 500th frame:
  `AFTER=90 EVERY=1500 src/experiments/run-stills.ts` (`runs/stills/`).
