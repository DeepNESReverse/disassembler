# Predator (USA) — status

Every claim here is from the cartridge, with the experiment that shows it.

## 1. The cartridge is the TAS's

- `~/roms/dendy/nes/Predator (USA).nes`: Activision, mapper 1 (MMC1, SxROM), PRG 128 KB (eight 16 KB
  banks, the last fixed at `$C000`), CHR 128 KB, an NES 2.0 header (`4E 45 53 1A 08 10 10 08 … 01`).
  - Whole file SHA-1 `3a297b593053d6571db576d4c626ce9cc686ff27`, MD5 `a0632483bb8d65e25d87f6e1303b3876`.
  - PRG+CHR SHA-1 `89bb4eb23ad71ff3e1ddc0c7957c09309c93e11f`, MD5 `4aee9ad0ab740224fa4b2a624049d596`.
- **The TAS.** TASVideos publication 6861M, "NES Predator by Tompa in 13:28.968" (the game's only
  movie class: baseline, any%), https://tasvideos.org/6861M. BizHawk 2.10 (NesHawk, board SxROM),
  48 618 frames, 40 648 rerecords, one pad, no reset. It lists "Predator (U) [!].nes", SHA-1
  `48E6610A4A3DB096AA9B5D386EAB7F359318086D`: the same PRG+CHR under a plain iNES 1 header
  (`4E 45 53 1A 08 10 10 00` and zeros). FCEUX gets that file, written outside every repo:
  `~/roms/tas/Predator (USA) (iNES).nes` (MD5 `225caaf558830748d3ae8d8735c0c013`).
- The bk2 itself is kept: `fceux/tompa-predator-nes.bk2`.

## 2. The capture — FCEUX, unattended

`src/bk2-to-fm2.ts` (Bart vs. the World's converter) writes `fceux/tompa-predator.fm2` from the
bk2's Input Log:

    LEAD=1 MEND=11500:1,31000:1 node … src/bk2-to-fm2.ts "Input Log.txt" fceux/tompa-predator.fm2

- **One empty frame in front** (`LEAD=1`), as Bart's: with none FCEUX missed the title's Start and
  the game sat in its attract loop to the end (`$00B2`/`$00B4` repeating every 2 640 frames).
- **Two more empty frames inside** (`MEND`): NesHawk counts a frame more than FCEUX twice.
  With `LEAD=1` alone FCEUX plays stages 1-4 and the first big stage, then the hero falls into a pit
  in stage 5 (about frame 11 740) and loses all four lives (`$0504`: frames 11 954, 12 550, 13 094,
  13 560; game over, the title).
  - `src/experiments/shift-search.ts` tries one frame put in (or taken out) at each cut and plays
    until a life is lost. A frame put in anywhere between 11 420 and 11 620 — the first big
    stage's end and stage 5's card (`$000D` `$80 → $04` on frame 11 493) — saves him, and
    `src/experiments/shift-play.ts` shows every such cut gives the same run to the end: it goes on
    to stage `$13` and dies there (33 113 on).
  - The second: one frame put in at 31 000 or 31 200, before stage `$13` starts (31 156). Cuts in
    stage `$84` kill him in it; a frame taken out at 31 400-31 600 instead survives the first
    1 300 frames but loses all lives in stage `$13` later.
  - Both are where a stage is loaded, so most likely one of the two emulators finishes a load a
    frame later; the input there is not read, which is why any cut in the stretch does the same.
- `capture.sh` played the mended movie in about a minute: `fceux/movie_capture.play.txt`, frames
  1-48 621, 13 958 of them lag frames. **The movie finishes the game in FCEUX** with all four lives:

  | frames | `$000D` |
  | --- | --- |
  | 188 / 1 934 / 3 314 / 5 340 | `00` / `01` / `02` / `03` |
  | 7 963 | `80` (big stage) |
  | 11 493 / 12 217 | `04` / `05` |
  | 13 972 | `81` |
  | 17 429 / 18 846 / 19 828 | `07` / `08` / `09` |
  | 21 272 | `82` |
  | 24 988 / 26 318 | `0C` / `12` |
  | 27 704 | `84` |
  | 31 156 / 32 294 / 33 054 / 35 584 | `13` / `17` / `18` / `19` |
  | 37 025 | `85` |
  | 40 580 / 42 031 / 42 735 / 44 675 | `1A` / `1B` / `1C` / `1D` |

  The stages the TAS skips are the game's warps. After `1D` the ending plays ("the Predator
  reveals…", the explosion, "stands Major Schaefer"; `src/experiments/stills.ts`).

RAM found so far: the stage `$000D` (bit 7: a big stage), the lives `$0504`, the frame counter
`$0510` (the main loop waits for it to change at `$F404 CMP $0510 / BEQ`, nothing counted there:
`src/experiments/idle-loop.ts`).

## 3. The TAS plays on the headless NES in step with FCEUX

**Result.** `src/sync.ts --off 0 --at240`: **23 of 48 619 frames differ, one cell each, and the next
frame is the same again** (cells the game writes at the very end of a frame: `$05E0`, `$03D2-$03D8`,
four in the sprite page). No cell is ignored. `Run` (`src/run.ts`, `FIRST = 0`): `new Run();
run.to(f)` is the game as FCEUX had it after movie frame f.

The machine is Menace Beach's `src/machine.ts` (FCEUX's power-on, its dot clock, its `$2002`, its
sprite-0 hit), with two changes:

- **`$2000` clears the flags FCEUX has cleared.** The machine clears the vblank and sprite-0 flags
  lazily (`clearAt`: on a `$2002` read or at the next frame), but a `$2000` write that turns the NMI
  on reads the vblank flag too. Predator turns the NMI off and on all through its main loop
  (`$F2C5`/`$F2D7`); on movie frame 6 565 such a write early in line 261 pulled a second NMI in one
  frame here (`src/experiments/nmi-writes.ts`, `src/experiments/wait-margin.ts`). Without the fix
  this NES ran a frame ahead of FCEUX over 6 566-7 413 and from 42 150 to the end (`$0510` one more).
- **PRG RAM at `$6000-$7FFF`, not the open bus.** FCEUX gives its MMC1 board 8 KB of PRG RAM, zero at
  power-on. The sound code subtracts two pointers through a stale one (`$81D8-$81F1`, bank 5, stored
  to `$0699,Y`) and reads `$7FFD-$7FFE` from movie frame 4 193 on
  (`src/experiments/sound-reads.ts`): FCEUX read `$00`, the open bus `$7F`, and `$06A1/$06A2` parted
  for the rest of the run.

Next: the stages (§4). The stage names come from the game's own screens and text (the user's
wish, for the maps' `levels.json` and VGMaps).
