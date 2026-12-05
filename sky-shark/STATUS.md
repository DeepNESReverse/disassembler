# Sky Shark — status

Made by /game-v2 on 2026-12-05 (`~/disassembler/game-kit/bin/new-game.mjs`). Each section's claims are
proved by an experiment in `src/experiments/` or a kit tool (`libs/kit/src/`).

## 1. The cartridge, and no TAS

- **The cartridge** (read in place, never copied): `~/roms/dendy/nes/Sky Shark (USA).nes`
  - NES 2.0 header: mapper 1, submapper 0, PRG 64 KB, CHR 128 KB, horizontal mirroring.
  - The whole file: SHA-1 `28beae2e27019dd6ea2de2f1b02e9e49f216481a`, MD5 `57de95ec806465def894b6684a40d8fe`.
  - PRG+CHR: SHA-1 `9c716ea39a942c81284ca683fe85088ad6e57d5a`, MD5 `e38ca930c8cd0495437aa0ee1af53108`.
  - The machine: the kit's defaults (FCEUX gives this board PRG RAM).
- **No TAS** of this game exists (TASVideos: no publication, no submission; 2026-12-05). Maps only: the
  levels drawn from the cartridge and checked against the game, which is driven by our own pad script
  `fceux/own-sky-shark.fm2` (empty to start) and pokes on the headless NES. No Run chapter.
- **The pad script**: `fceux/own-sky-shark.fm2`.
  - 0 frames; rerecords 0; emulator 22020.
  - Its romChecksum `base64:44ypMMjNBJVDeqDuGvUxCA==`: **this cartridge's PRG+CHR**.
  - The ROM it names: Sky Shark (USA).
