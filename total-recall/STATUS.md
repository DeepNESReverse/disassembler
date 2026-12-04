# Total Recall (USA) — status

Every claim here is from the cartridge, with the experiment that shows it.

## 1. The cartridge is the TAS's

- `~/roms/dendy/nes/Total Recall (USA).nes`: Acclaim (developed by Interplay), mapper 2 (UxROM),
  PRG 128 KB (eight 16 KB banks, the last fixed at `$C000`), no CHR ROM (8 KB of CHR RAM), vertical
  mirroring, an NES 2.0 header (`4E 45 53 1A 08 00 21 08 20 00 00 07 00 00 00 01`).
  - Whole file SHA-1 `fabbb3de50a9dfe49d657a9d1746fc0f8034925c`, MD5 `f7636e694eaa0b8c5c99b6bce29a76e1`.
  - PRG+CHR SHA-1 `7a546cf7779765aa4cb2a76cdfb3cbaf7f804612`, MD5 `ebc2dd139240c6a138eb466e4d88c05d`.
- **The TAS.** TASVideos publication 2476M, "NES Total Recall by MESHUGGAH in 04:46.11", the game's
  only publication (it obsoletes an earlier one; 6 submissions in all), https://tasvideos.org/2476M.
  FCEUX 2.2.2 (`emuVersion 22020`, old PPU), `fceux/meshuggah-total-recall.fm2` as downloaded
  (`meshuggahv1-totalrecall.fm2`): 17 195 frames, 62 335 rerecords, one pad, no four score, no reset.
  It names "Total Recall (U)" with `romChecksum base64:68LdE5JAxqE460ZuTYjAXQ==` = MD5
  `ebc2dd139240c6a138eb466e4d88c05d` — FCEUX's checksum is the MD5 of PRG+CHR, so it is this dump.
- FCEUX gets the same PRG under a plain iNES 1 header (`4E 45 53 1A 08 00 21 00` and zeros), written
  outside every repo: `~/roms/tas/Total Recall (USA) (iNES).nes`.

## 2. The capture — FCEUX, unattended

    capture.sh ~/roms/tas/"Total Recall (USA) (iNES).nes" fceux/meshuggah-total-recall.fm2 fceux 15

- About a minute and a half; `fceux/movie_capture.play.txt` (30 MB, gitignored) holds frames
  1..17 195, the movie's length: the last line is `f 17195`.
- The movie plays the whole game in FCEUX: the city (Quaid's flat, the Rekall office), the subway
  station, the mine, the top-down Mars maze, Mars city, the caves and the reactor, then the ending
  (the news report, the sky turning blue, the closing text) — `src/experiments/run-strip.ts`
  (frames every 500 on the headless NES, which plays it in step, §3) and the frames after the
  movie's end, with no pad (16 700..19 200).
- The game's level cell is not found yet (`src/experiments/level-cell-search.ts` finds the score's
  digits `$DB`/`$E1` and other counters, not a level number); it comes with the maps.

## 3. The run in step on the headless NES (`src/sync.ts`, `src/run.ts`)

Predator's `machine.ts` (FCEUX's power-on RAM and timing, the lazy vblank flag, no open bus) plays
the movie as FCEUX does with no change for this game: no random seed to put in place, no reset.

- `sync.ts --off 0 --at240` (RAM compared as line 240 starts, where FCEUX's frame ends): **46 of
  17 193 frames differ, one cell each** (`$41`, `$48`, `$3F`, `$44`, `$27`, `$26`, `$4F`), and every
  one is back the next frame. The first is frame 34; the last-but-few 1 954; 43 by frame 15 000.
- At line 241 instead (`--off 0`): 1 063 frames differ, at most 11 cells, almost all in the same
  scratch cells (`$41` 755 frames, `$3F` 677, `$48` 572, `$4D` 456, `$4B` 434, `$44` 314): the game
  writes them during line 240, which FCEUX's frame ends before. None of the runs of differing frames
  lasts more than 57 frames, and none grows.
- `--off 2` (T2's offset) is wrong for this game: 17 191 of 17 193 frames differ.

From here `new Run(); run.to(f)` is the game as FCEUX had it after movie frame f.
