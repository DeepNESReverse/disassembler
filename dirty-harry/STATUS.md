# Dirty Harry — status

Made by /game-v2 on 2026-12-06 (`~/disassembler/game-kit/bin/new-game.mjs`). Each section's claims are
proved by an experiment in `src/experiments/` or a kit tool (`libs/kit/src/`).

## 1. The cartridge and the TAS

- **The cartridge** (read in place, never copied): `~/roms/dendy/nes/Dirty Harry (USA).nes`
  - NES 2.0 header: mapper 4, submapper 0, PRG 256 KB, CHR 128 KB, horizontal mirroring.
  - The whole file: SHA-1 `2b896f3e4091aa54f1169bc60fc88f18bdf1f6ff`, MD5 `f301556f3b5de29b67114e6f6d1fbcb8`.
  - PRG+CHR: SHA-1 `ac559393aa094802f17de952bd87099b0243a02e`, MD5 `189afd9f1613014aace921d51c2e822f`.
  - The machine: the kit's defaults (FCEUX gives this board PRG RAM).
- **No TAS** of this game exists (TASVideos: no publication, no submission; 2026-12-06). Maps only: the
  levels drawn from the cartridge and checked against the game, which is driven by our own pad script
  `fceux/own-dirty-harry.fm2` (empty to start) and pokes on the headless NES. No Run chapter.
- **The pad script**: `fceux/own-dirty-harry.fm2`.
  - 0 frames; rerecords 0; emulator 22020.
  - Its romChecksum `base64:GJr9nxYTAUqs6SHVHC6CLw==`: **this cartridge's PRG+CHR**.
  - The ROM it names: Dirty Harry (USA).
