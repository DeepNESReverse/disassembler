# Alfred Chicken — status

Made by /game-v2 on 2026-12-05 (`~/disassembler/game-kit/bin/new-game.mjs`). Each section's claims are
proved by an experiment in `src/experiments/` or a kit tool (`libs/kit/src/`).

## 1. The cartridge and the TAS

- **The cartridge** (read in place, never copied): `~/roms/dendy/nes/Alfred Chicken (USA).nes`
  - NES 2.0 header: mapper 2, submapper 2, PRG 128 KB, CHR RAM, horizontal mirroring.
  - The whole file: SHA-1 `a912e553b44ab419ba32c53d857a7e741fb59fff`, MD5 `a3ebdac6daf7297c431f8468da953c41`.
  - PRG+CHR: SHA-1 `aadca8dc793cd310fa0d1fe78ff1c8efd3dde843`, MD5 `2eecae9e49165a67f2015cbe946dcc98`.
  - The machine: `openBus` on (this board has no PRG RAM at `$6000-$7FFF` in FCEUX).
- **The TAS**: `fceux/induviel-alfred-chicken.fm2` — TASVideos [5767M](https://tasvideos.org/5767M), by Induviel.
  - 41010 frames; rerecords 0; emulator 22020.
  - Its romChecksum `base64:LuyunkkWWmfyAVy+lG3MmA==`: **this cartridge's PRG+CHR**.
  - The ROM it names: Alfred Chicken (USA).
  - The publication is a BizHawk movie (BizHawk 2.9.1, NesHawk, board UxROM, 41 009 input rows,
    13 012 rerecords; it obsoletes 3459M by link_7777). Kept: `fceux/induviel-alfredchicken-nes.bk2`.
  - The bk2's SHA-1 `c1bc357fce0aee0973e8d1f7aac75a68d52bea02` is this PRG+CHR behind a plain iNES
    header (`4E45531A 08 00 20 00 00…`). FCEUX gets that file, written outside every repo:
    `~/roms/tas/Alfred Chicken (USA) (iNES).nes` (MD5 `7d98e58e94078ab768a7ed3042f04501`).
  - Converted by `~/disassembler/game-kit/bin/bk2-to-fm2.mjs` (Predator's converter made general),
    `LEAD=1` (one empty frame in front), no `MEND` yet.
