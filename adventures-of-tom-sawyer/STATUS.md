# Adventures of Tom Sawyer (USA) — status

Every claim here is from the cartridge, with the experiment that shows it.

## 1. The cartridge is the TAS's

- `~/roms/dendy/nes/Adventures of Tom Sawyer (USA).nes`: SETA, 1989, mapper 1 (MMC1, SxROM), PRG 128 KB
  (eight 16 KB banks), CHR 128 KB, an NES 2.0 header (`4E 45 53 1A 08 10 10 08 … 01`).
  - Whole file SHA-1 `e0859b414280051ac7b140e79b1efea08c90a05c`, MD5 `06515a8eebcbb44e663c237804a9d1b5`.
  - PRG+CHR SHA-1 `37aa4909803208fb05ed403621efd25e608d5ba9`, MD5 `d67839baa5ce728213b247e03e2d7244`.
- **The TAS.** TASVideos publication 6386M, "NES Adventures of Tom Sawyer by Lobsterzelda & Alyosha in
  09:59.56" (submission 9489S, the game's only movie class: baseline, any%), https://tasvideos.org/6386M.
  BizHawk 2.9.1 (NesHawk), 36 033 frames, 8 864 rerecords. It obsoletes Lobsterzelda's 4414M
  (BizHawk 2.6.1, 36 053 frames), which obsoleted BillBull's 2185M (FCEU 0.98.12, `.fcm`).
  It lists "Adventures of Tom Sawyer (U) [!].nes", SHA-1 `3D8828FA7AE7108B50979DB60F737B95C85B2289`,
  MD5 `DF266B997EE8A1B6BBBAEF45BD127201`: the same PRG+CHR under a plain iNES 1 header
  (`4E 45 53 1A 08 10 10 00` and zeros). FCEUX gets that file, written outside every repo:
  `~/roms/tas/Adventures of Tom Sawyer (USA) (iNES).nes`.
- Two older publications: Lobsterzelda's 4414M (BizHawk 2.6.1, 36 053 frames) and BillBull's 2185M
  (FCEU 0.98.12, `.fcm`, 36 540 frames, from reset). BillBull's is kept, `fceux/billbull-adventures-of-tom-sawyer.fcm`,
  → `.fm2` by `src/fcm-to-fm2.ts` (TMNT 2's).

## 2. The capture — FCEUX plays it, but not the TAS's game

`src/bk2-to-fm2.ts` (Predator's converter) writes `fceux/lobsterzelda-adventures-of-tom-sawyer.fm2`
(`LEAD=1`, 36 034 rows) from the bk2's Input Log; the bk2 is kept as
`fceux/lobsterzelda-alyosha-adventures-of-tom-sawyer.bk2`.

- **A converter bug, fixed here:** the log has one pad (`|..|........|`), so the third cell was an empty
  string, not missing, the default never applied, and pad 2 came out with every button held for the
  whole movie. Predator's `fceux/tompa-predator.fm2` has the same (48 618 rows of `RLDUTSBA` on pad 2).
- `capture.sh` played all 36 034 frames in about a minute (`fceux/movie_capture.play.txt`).
- **The movie desyncs in FCEUX.** Lives `$00B0` (3 at the start; the TAS picks up two more), stage
  `$00B2` (1-…): in FCEUX Tom loses a life on 3 277 in stage 1 (he walks into the water on the ship's
  slope), and all of them by 16 820; the rest of the movie presses buttons at the title and the attract
  mode (`src/experiments/stills.ts`). BillBull's FCEU movie desyncs in FCEUX too
  (`fceux/billbull/`, lives lost from 3 714, never past stage 1).
- **Why: the random numbers hang on the CPU's cycles.** The main loop is
  `$F89A INC $79 / JMP $F89A` after the game's set-up: everything else runs in the NMI, and the
  random-number routine `$EB36` steps `$79` as an LFSR (`LDA $79 / STA $F7 / ASL / ASL / ROL / AND #1 /
  EOR $F7 / LSR / ROL $F7 / LDA $F7 / STA $79`). So each frame's random numbers depend on how many
  8-cycle loops fit between the NMI's end and the next NMI, which NesHawk (cycle-exact, the TAS was
  verified on a console) and FCEUX count differently. The RAM is cleared at boot (capture frame 3),
  so the power-on RAM plays no part.
- **Frame shifts don't mend it** (`src/experiments/shift-search.ts`, `shift-play.ts` with `$00B0`):
  one to three empty frames in front, or one in or out at any 150-frame step up to 2 700, only move
  the first death (552-5 369).
- **Moving the timing does, part way** (`src/experiments/timing-try.ts`: the sprite DMA's cycles, the
  NMI's delay, the lead; `timed-cells.ts`, `timed-stills.ts`): with a 513-cycle DMA (the console's;
  FCEUX takes 512) the movie plays through stage 1 (the ship and the octopus), stage 2 (the river and
  the crocodile) and stage 3 (the forest), picks up both extra lives (10 111, 18 527), and loses its
  first in stage 4, the castle, on 21 862 (stage 4 from 21 353). No other DMA (512, 514, 513/514 by
  the cycle's parity), NMI delay (-2 … +1.5 cycles), or frame shift between 20 800 and 24 400 gets
  past that (`src/experiments/timing-search.ts`). xrom-libs' own frame timing (`CONSOLE=1`) does
  worse (stage 1 or 2).

## 3. FCEUX's run plays on the headless NES in step with FCEUX

`src/sync.ts --off 0 --at240`: **every RAM cell of every frame matches but `$0079`**
(`IGNORE=79`: 0 of 36 032 frames differ). `$0079` is the main loop's counter above: on 2 296 frames
it is one less here at line 240, where the two take the frame's RAM at slightly different cycles; it
is the same at every NMI (no cell it feeds ever differs). The machine is Predator's as it is.
So `Run` is FCEUX's game — which is not the TAS's past frame 3 277.

## 2a. Calibrating against the TAS's own video

The encode TASVideos made of 6386M (archive.org, 600 × 448, 40 955 frames; BizHawk dumps every frame)
is the only record of the TAS's game. It is kept outside every repo
(`~/roms/tas/encodes/tom-sawyer-6386M.mp4`, and as 128 × 112 grey frames for the tools).

- `src/experiments/encode-compare.ts` lays this NES's picture over it: **encode frame = movie frame +
  120** (the TASVideos card first), the same from frame 300 to 21 000 (`align`); correlation 0.98-0.99
  where the games agree.
- **The pickups' number in the HUD** (`$00A4`, a copy in `$00B1`; 20 give a life, a hit takes one) is
  the sharpest sign: the whole picture's correlation stays above 0.96 when a fish is a few pixels off.
  `encode-score.ts` scores a timing by the first frame the HUD's digits stop matching.
  - FCEUX's timing: parts on 2 012 (stage 1).
  - DMA 513 (`DMA=513`): 2 012 too, though it lives to the castle.
  - **DMA 513, 514 when the write lands on an even cycle (`DMA=q`)**: matches to **11 484** (the river,
    stage 2), for any power-on phase and NMI delays of 0 to -0.5; the best of every grid tried
    (DMA 512-514 and both parities × power-on phase -4…+4 × NMI delay -1.5…+1.5 × a frame-length drift
    `STALL` of -2…+2 cycles × xrom-libs' own frame, `CONSOLE=1`).
- **Where the random numbers are drawn** (`src/experiments/rng-calls.ts`): 21 draws in stage 1, 18 in
  stage 2, 69 in stage 3, thousands from stage 4 on (`$B15E`, `$B132`, `$B18A`). On the river the
  only caller is `$BC11` (bank 1): a beaten enemy leaves item `$32` if the number is `$E0` or more (one
  in eight), else `$31`. No other code reads `$79` (`$F7` is the routine's scratch, used elsewhere as a
  temporary); the game doesn't read PRG RAM or the open bus; the NMI handler (`$F89F`) takes about
  14 000 cycles of the frame's 29 780 and polls `$2002` only three times, never in a loop: no lag
  frames (`src/experiments/lag-frames.ts`).
- **The draw on 11 478 is the one that parts at 11 484** (`src/experiments/drop-flip.ts`): turning that
  draw's outcome the other way makes the HUD match the video to 11 800 (0.998); no other draw on the
  river does. The number there was `$C8` here; NesHawk's needs bits 6-4 set
  (`$70-$7F` or `$F0-$FF`), so NesHawk's idle loop ran some 40-55 (or 73-88) `INC`s more (fewer) in the
  333 frames since the draw before (11 145): a frame's free time differs by about a cycle, not by a
  frame's worth, and no constant drift (`STALL`) fixes it without breaking stage 1.
- `src/experiments/rng-probe.ts` (one `INC` more or less on one frame) changes nothing on the river: a
  move anywhere between two draws reaches the next draw the same, and ±1 rarely changes a one-in-eight
  outcome.
