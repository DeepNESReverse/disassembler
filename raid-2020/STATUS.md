# Raid 2020 — status

Made by /game-v2 on 2026-12-06 (`~/disassembler/game-kit/bin/new-game.mjs`). Each section's claims are
proved by an experiment in `src/experiments/` or a kit tool (`libs/kit/src/`).

## 1. The cartridge and the TAS

- **The cartridge** (read in place, never copied): `~/roms/dendy/nes/Raid 2020 (USA) (Unl).nes`
  - NES 2.0 header: mapper 11, submapper 0, PRG 64 KB, CHR 32 KB, vertical mirroring.
  - The whole file: SHA-1 `07999a0e97a9123d15b6a993357aac6e1aeaa77c`, MD5 `967e25f1104bee2eaa0dcef4b50f5d7a`.
  - PRG+CHR: SHA-1 `2eb840e8281f5fb2aa2f1ac62181b2e36bd77897`, MD5 `06d689b6cc20917e1954ea6162b8ffc0`.
  - The machine: `openBus` on (this board has no PRG RAM at `$6000-$7FFF` in FCEUX).
- **No TAS** of this game exists (TASVideos: no publication, no submission; 2026-12-06). Maps only: the
  levels drawn from the cartridge and checked against the game, which is driven by our own pad script
  `fceux/own-raid-2020.fm2` (empty to start) and pokes on the headless NES. No Run chapter.
- **The pad script**: `fceux/own-raid-2020.fm2`.
  - 0 frames; rerecords 0; emulator 22020.
  - Its romChecksum `base64:BtaJtswgkX4ZVOphYrj/wA==`: **this cartridge's PRG+CHR**.
  - The ROM it names: Raid 2020 (USA) (Unl).
