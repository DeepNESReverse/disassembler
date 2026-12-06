# Fist of the North Star — status

Made by /game-v2 on 2026-12-06 (`~/disassembler/game-kit/bin/new-game.mjs`). Each section's claims are
proved by an experiment in `src/experiments/` or a kit tool (`libs/kit/src/`).

## 1. The cartridge and the TAS

- **The cartridge** (read in place, never copied): `~/roms/dendy/nes/Fist of the North Star (USA).nes`
  - NES 2.0 header: mapper 2, submapper 2, PRG 128 KB, CHR RAM, vertical mirroring.
  - The whole file: SHA-1 `c3051cc517d661c164cedb4fc15d2958ab862ccc`, MD5 `86f8e2204160b5d25165d8faee8f7c5c`.
  - PRG+CHR: SHA-1 `f9809d020bc0aff976cd657e3f923d81ebd6c6b1`, MD5 `5560ab6bd04c8738728f55bbc23c992d`.
  - The machine: `openBus` on (this board has no PRG RAM at `$6000-$7FFF` in FCEUX).
- **The TAS**: `fceux/lucky_bacon-fist-of-the-north-star.fm2` — TASVideos [4563M](https://tasvideos.org/4563M), by Lucky_Bacon.
  - 22174 frames; rerecords 0; emulator 22020.
  - Its romChecksum `base64:VWCra9BMhzhyj1W7wjyZLQ==`: **this cartridge's PRG+CHR**.
  - The ROM it names: Fist of the North Star (USA).
