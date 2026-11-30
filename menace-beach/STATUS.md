# Menace Beach (USA) — status

Every claim here is from the cartridge, with the experiment that shows it.

## 1. The cartridge is the TAS's

- `~/roms/dendy/nes/Menace Beach (USA) (Unl).nes`: Color Dreams, mapper 11, PRG 64 KB (two 32 KB
  banks), CHR 64 KB (eight 8 KB banks), vertical mirroring, an NES 2.0 header.
  - Whole file SHA-1 `e4b93701781045f3a8bea1e79631763669987584`, MD5 `51b01aaee48e047c352474da0c2a2395`.
  - PRG+CHR SHA-1 `23670de9b3e5b6bee81f4515999cd13a2ffa02d0`.
- TASVideos lists "Menace Beach (Color Dreams) [!]", SHA-1 `E68F1AD1982E7419162D84564BFDF3D7C7BA2C10`:
  the same PRG+CHR under a plain iNES 1 header (`4E 45 53 1A 04 08 B1 00` and zeros). FCEUX gets that
  file, written outside every repo: `~/roms/tas/Menace Beach (USA) (Unl) (iNES).nes`.
- **The TAS.** TASVideos has no publication and no submission for the game. The only movie is a
  user file: Dimon12321, 2019-03-22, "Menace Beach - TASVideos (3/12)", BizHawk 2.3.0 (NesHawk),
  7 320 frames (2:01.80), 1 247 rerecords, one player, no reset
  (https://tasvideos.org/UserFiles/Info/54037473060767614). It plays worlds 1 to 3 of 12 and was
  given up ("the game is too complex"). The user chose it for the Run (2026-11-29).

## 2. The capture — FCEUX, unattended

- The download is gzip around the `.bk2` zip. `src/bk2-to-fm2.ts` (Bart vs. the World's converter)
  wrote `fceux/dimon12321-menace-beach.fm2` from its Input Log.
- **No empty frame in front.** With one (Bart's `LEAD=1`) or two, FCEUX missed the title's Start
  (bk2 frame 36) and sat in the attract loop to the end: the lives `$0176` stayed `$FF`. With none it
  is set to 4 on frame 36.
- `capture.sh` played it in about a minute: `fceux/movie_capture.play.txt`, frames 1-7 320.

## 3. The TAS plays on the headless NES in step with FCEUX

**Result.** `IGNORE=3dd,ea src/sync.ts --off 0 --at240`: **40 of 7 318 frames differ, one cell each,
and the next frame is the same again** (mostly the sound driver's `$03C4-$03E5`). It never parts.

How:
- **The main loop spins a counter until the NMI.** `$FF26` adds `$10` to `$F6` over and over while
  the game waits (`src/who-writes.ts 0 8 f6`), so every cycle counts. T2's plain machine parted on
  frame 4. Front Line's `src/machine.ts` (FCEUX's power-on, its dot clock, its `$2002`) held to
  frame 67.
- **Sprite 0.** On frame 67 the game polls `$2002` at `$83B3` for the sprite-0 hit to split the
  screen (`$83A3-$83BE`). This NES raised it 3 cycles before FCEUX did
  (`fceux/trace`, `src/experiments/trace-compare.ts`). Tiny Toon Adventures' `src/machine.ts`, which
  raises it where FCEUX's old PPU draws the background tile by tile (`sprite0Dot`), is used as is.
- `$03DD` and `$EA` are left out of the compare: `$8EAC TSX … STX $03DD` keeps the stack pointer the
  NMI found, which is one call deeper or shallower as the frame ends an instruction apart in the
  spin loop.
- `src/experiments/frame-ends.ts`: FCEUX's frame-end cycle wanders ±6 cycles about this NES's while
  the instruction traces of frames 17-22 agree cycle for cycle — where FCEUX samples its frame end,
  not where the CPU is.

`Run` (`src/run.ts`, `FIRST = 0`): `new Run(); run.to(f)` is the game as FCEUX had it after movie
frame f. `src/experiments/stills.ts`: world 1's street (to "WORLD COMPLETED!" at about 1 900), world
2's sewer from about 2 300 and its dark rooms from 2 600, "MEANWHILE AT DEMON DAN'S" at 4 200,
world 3's street from about 4 700.

**The movie does not finish world 3 in FCEUX.** The hero loses a life on frames 5 334 and 6 538
(the lives `$0176` 4 → 3 → 2) and the movie ends back at world 3's start. On NesHawk the author
finished three worlds. Shifting the input after any frame from 3 900 to 5 300 by one or two frames
either way (`src/experiments/shift-search.ts`) does not save him: the lives go on other frames
instead. So the two emulators do not part by a lag frame; the likely cause is the counter above —
NesHawk's cycles are not FCEUX's, so the random numbers, and world 3's enemies, differ.
Worlds 1 and 2 play as the author made them.
