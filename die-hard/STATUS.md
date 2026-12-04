# Die Hard (USA) — status

Every claim here is from the cartridge, with the experiment that shows it.

## 1. The cartridge is the TAS's

- `~/roms/dendy/nes/Die Hard (USA).nes`: mapper 1 (MMC1,
  SxROM), PRG 128 KB (eight 16 KB banks), CHR 128 KB, an NES 2.0 header
  (`4E 45 53 1A 08 10 10 08 … 01`).
  - Whole file SHA-1 `4bf2b91e90d6358c1839ac8bd394609e5f10d4cc`, MD5 `34f66e6a463780fc7f24f4451ae9493e`.
  - PRG+CHR SHA-1 `93339f07696ce1b98f1272613067482a02f47b95`, MD5 `223a54da4f702db1ab0107fc5e64e386`.
- **The TAS.** TASVideos publication 4394M, "NES Die Hard by ajfirecracker & Coiser in 01:41.23",
  https://tasvideos.org/4394M — the game's only current publication (class: best ending; it
  obsoletes ajfirecracker's 4031M, 01:44.76). BizHawk 2.5.2 (NesHawk, board MMC1), 6 084 frames,
  3 443 rerecords, no reset. Pad 2's A is held on two rows (1 054-1 055 of the fm2); the game never
  reads it: played with pad 2 let go, no RAM cell differs on any frame
  (`src/experiments/pad2-try.ts`).
- The run, in the authors' words: it reaches a good ending by "dying" with health remaining — a
  scripted explosion on the roof of the Nakatomi building set off while John stands just out of
  its range. The in-game clock is advanced by hurting John's feet and going up and down the stairs.
  So the run sees floors 31-35 and the roof only, not the whole building: the maps will need the
  other floors visited off the TAS (as Predator's rooms were).
- The bk2's header SHA-1 `47D52828EFAF573F4F4675F0571A603BA8FCF7E3` is the same PRG+CHR under a
  plain iNES 1 header (`4E 45 53 1A 08 10 10 00` and zeros). FCEUX gets that file, written outside
  every repo: `~/roms/tas/Die Hard (USA) (iNES).nes` (MD5 `c6f5c88bcb6f974828c3af013fe57bdc`).

## 2. The capture — FCEUX, unattended

`src/bk2-to-fm2.ts` (Predator's converter) writes `fceux/ajfirecracker-coiser-die-hard.fm2` from
the bk2's Input Log, with one empty frame in front as Bart's and Predator's needed and no mends:

    LEAD=1 node … src/bk2-to-fm2.ts "Input Log.txt" fceux/ajfirecracker-coiser-die-hard.fm2

- `capture.sh` played it in a few seconds: `fceux/movie_capture.play.txt`, frames 1-6 085, 22 of
  them lag frames.
- **The movie finishes the game in FCEUX.** The floor is `$0065` = floor − 29 (other values for a few
  frames while a floor loads; `src/experiments/capture-areas.ts` found it against the HUD's number on
  every 240th frame and prints its changes):

  | frames | floor |
  | --- | --- |
  | 209 | 34 (the start) |
  | 348 | 33 |
  | 1 039 | 32 |
  | 1 257 … 3 139 | 33, 32, 33, 32 … (the stairs eight times: the clock trick) |
  | 3 352 | 31 |
  | 4 005 / 4 214 / 4 418 / 4 622 | 32 / 33 / 34 / 35 |
  | 5 748 | the roof (`$0065` = 7) |

  The movie's last row is on the roof; the blast and the ending then play with no input. On this
  NES (§3) the picture goes dark on frame 6 351 and the ending's text comes up on 6 352: "Holly is
  safe and alive, thanks to you. YOU WIN. GAME OVER." (`src/experiments/ending-frame.ts`,
  `src/experiments/after-end.ts`).

## 3. The TAS plays on the headless NES in step with FCEUX

**Result.** `src/sync.ts --off 0 --at240`: **12 of 6 083 frames differ, one cell each, and the next
frame is the same again** (11 in the scratch cells `$0020-$002F`, one `$04BC` on frame 5 368). No
cell is ignored, the sprite page included. `Run` (`src/run.ts`, `FIRST = 0`): `new Run(); run.to(f)`
is the game as FCEUX had it after movie frame f.

- The machine is Predator's `src/machine.ts` unchanged (another MMC1 board with PRG RAM: FCEUX's
  power-on, its dot clock and `$2002`, the `$2000` write clearing the flags FCEUX has cleared). No
  random seed was needed.
- Compared at line 241 (`--off 0` without `--at240`) 516 frames differ, almost all in `$0020-$002F`
  and back the next frame: the game writes those during line 240, after FCEUX's frame ends.
- `src/experiments/run-sheet.ts` draws the run every 240 frames (`runs/sheet/`).
