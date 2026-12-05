# The Terminator — status

Made by /game-v2 on 2026-12-05 (`~/disassembler/game-kit/bin/new-game.mjs`). Each section's claims are
proved by an experiment in `src/experiments/` or a kit tool (`libs/kit/src/`).

## 1. The cartridge and the TAS

- **The cartridge** (read in place, never copied): `~/roms/dendy/nes/Terminator, The (USA, Europe).nes`
  - NES 2.0 header: mapper 4, submapper 0, PRG 128 KB, CHR 128 KB, horizontal mirroring.
  - The whole file: SHA-1 `aa97b923de879b42dd70d00335c8196cff38d6a8`, MD5 `0b644a48b28649c8ca5988fe9190cc7e`.
  - PRG+CHR: SHA-1 `b57c4e9ce3212f4e75b71a733ff2907970521d40`, MD5 `81bdec267b0a1793e2af6b4d9f236148`.
  - The machine: the kit's defaults (FCEUX gives this board PRG RAM).
- **The TAS**: `fceux/akheon-terminator.fm2` — TASVideos [1725M](https://tasvideos.org/1725M), by AKheon.
  - 22741 frames; rerecords 14084; emulator 21040.
  - Its romChecksum `base64:gb3sJnsKF5Pir2tNnyNhSA==`: **this cartridge's PRG+CHR**.
  - The ROM it names: Terminator, The (U).

## 2. The capture

- `capture.sh` (2026-12-05): frames 1..22741 = the movie's length (`fceux/movie_capture.play.txt`,
  47 MB, gitignored).
- The stage cell: `$001E` (`capture-areas.ts --find`: 13 changes, all up) — `$9F` at frame 742, then
  `$A0 A1 A2 A3 A4 A5 A6 A7 A8 AC AE AF`; game.json `maps.levelCell` "1e". What its values mean is §4's.
- Where the run goes (`run-stills.ts --after 90`, runs/stills): ruins with pipes (`$9F-$A1`), a drive past
  a fence and a tank (`$A2/$A3`), city interiors (`$A4-$A6`), a top-down car chase (`$A7`), a yellow
  interior (`$A8`), a second top-down chase (`$AC`), the factory to the endoskeleton (`$AE/$AF`): the
  whole game. The stages' own names come in §4.

## 3. In step

- `npm run sync -- --quiet` (kit defaults, no flags): **off 0: first bad frame 3362, bad frames 38 of
  22739** — every one a single cell on a single frame that comes back the next frame
  (`--json runs/sync.json`, perFrame). `new Run(); run.to(f)` is FCEUX's game after movie frame f.
