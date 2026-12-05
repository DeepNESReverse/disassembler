# Terminator The — status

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
