# Defenders of Dynatron City — status

Made by /game-v2 on 2026-12-05 (`~/disassembler/game-kit/bin/new-game.mjs`). Each section's claims are
proved by an experiment in `src/experiments/` or a kit tool (`libs/kit/src/`).

## 1. The cartridge and the TAS

- **The cartridge** (read in place, never copied): `~/roms/dendy/nes/Defenders of Dynatron City (USA).nes`
  - NES 2.0 header: mapper 4, submapper 0, PRG 128 KB, CHR 128 KB, horizontal mirroring.
  - The whole file: SHA-1 `e500c60f712d9e2bde8cabe093c308aa7f5f27d2`, MD5 `5947539f80f7cd780ea177ea6ccb89a7`.
  - PRG+CHR: SHA-1 `7352efa485690b93e8fc1869696206ce06254385`, MD5 `6a63c8fbf5e574dc180bca95077e20a2`.
  - The machine: the kit's defaults (FCEUX gives this board PRG RAM).
- **The TAS**: `fceux/sheschardcore-defenders-of-dynatron-city.fm2` — TASVideos [5035M](https://tasvideos.org/5035M), by ShesChardcore.
  - 37643 frames; rerecords 0; emulator 22020.
  - Its romChecksum `base64:amPI+/XldNwYC8qVB34gog==`: **this cartridge's PRG+CHR**.
  - The ROM it names: Defenders of Dynatron City (USA).
  - Converted from BizHawk 2.8 / NesHawk (`sheschardcore-dodc.bk2`, 37 642 rows; its header SHA1
    `5A979137…` is this PRG+CHR under a plain iNES header; TASVideos lists this file's SHA-1 `e500c60f…`)
    by `~/disassembler/game-kit/bin/bk2-to-fm2.mjs` with the default one empty frame in front (`LEAD=1`)
    and no mends: 37 643 frames.

## 2. The capture

`capture.sh` (FCEUX 2.6, 2026-12-05): `fceux/movie_capture.play.txt`, frames 1..37 643 (the movie's
length), 3 769 lag frames. The cleared-streets mask `$00E1` fills bit by bit over the run
(`capture-areas.ts e1`: 80, c0, e0 … ff), so the run plays through the game.

## 3. In step

`npm run sync -- --quiet --json out/sync.json`: **0 bad frames of 37 641**, the kit's default machine
(no flag, no mend). `new Run(); run.to(f)` is FCEUX's game after movie frame f.

## 4. The city: names from the cartridge

The messages are plain ASCII in the last bank (PRG `$3E955-$3EBB4`, CPU `$E955-`), each `$82`-prefixed
(a column) and `$00`-ended: "YOU ARE ON A STREET." … "D STREET.", "YOU ARE ON 1ST AVE." … "6TH AVE.",
"YOU ARE IN THE SEWERS UNDER A STREET." … "UNDER 6TH STREET." Hints around them name the places:
TOY STORE, COMIC SHOP, LIBRARY ("MAP IS IN LIBRARY"), MALL, SEWER PLANT, FACTORY ("ENTER FACTORY
THROUGH SKULL"), the BLIMP ("BLIMP LANDS ON C STREET").
