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
