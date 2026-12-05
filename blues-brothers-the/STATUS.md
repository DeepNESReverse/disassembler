# The Blues Brothers — status

Made by /game-v2 on 2026-12-05 (`~/disassembler/game-kit/bin/new-game.mjs`). Each section's claims are
proved by an experiment in `src/experiments/` or a kit tool (`libs/kit/src/`).

## 1. The cartridge and the TAS

- **The cartridge** (read in place, never copied): `~/roms/dendy/nes/Blues Brothers, The (USA).nes`
  - NES 2.0 header: mapper 2, submapper 2, PRG 128 KB, CHR RAM, vertical mirroring.
  - The whole file: SHA-1 `4b5835a98735a2d2233aa9be5b1c85e21b940c80`, MD5 `779a93bef2a3e5a12454cc3e66cb1771`.
  - PRG+CHR: SHA-1 `ac3f180c7ccb6ea35d24658b315e5afa72904f74`, MD5 `4b73a0499a798a4b754cf337a3dca291`.
  - The machine: `openBus` on (this board has no PRG RAM at `$6000-$7FFF` in FCEUX).
- **The TAS**: `fceux/j.y-blues-brothers-the.fm2` — TASVideos [1390M](https://tasvideos.org/1390M), by J.Y.
  - 13208 frames; rerecords 33700; emulator 9828.
  - Its romChecksum `base64:S3OgSZp5ikt1TPM3o9yikQ==`: **this cartridge's PRG+CHR**.
  - The ROM it names: Blues Brothers, The  (U).
