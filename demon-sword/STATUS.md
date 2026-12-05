# Demon Sword — status

Made by /game-v2 on 2026-12-06 (`~/disassembler/game-kit/bin/new-game.mjs`). Each section's claims are
proved by an experiment in `src/experiments/` or a kit tool (`libs/kit/src/`).

## 1. The cartridge and the TAS

- **The cartridge** (read in place, never copied): `~/roms/dendy/nes/Demon Sword (USA).nes`
  - NES 2.0 header: mapper 1, submapper 0, PRG 128 KB, CHR 128 KB, horizontal mirroring.
  - The whole file: SHA-1 `c213baecd412c9ad3dcb84263b3c8e1944b168ab`, MD5 `e1707a665e3ece2ee1fff7b3149f4fb1`.
  - PRG+CHR: SHA-1 `7f6e6176a4faa7ece178bddc1ccaed8c5675565c`, MD5 `e734ad3125a2dc0d1d1f07becd2b6478`.
  - The machine: the kit's defaults (FCEUX gives this board PRG RAM).
- **The TAS**: `fceux/xipo-alyosha-demon-sword.fm2` — TASVideos [6782M](https://tasvideos.org/6782M), by Xipo & Alyosha.
  - 22070 frames; rerecords 18042; emulator 22020.
  - Its romChecksum `base64:5zStMSWi3A0dHwe+zStkeA==`: **this cartridge's PRG+CHR**.
  - The ROM it names: Demon Sword (USA).
  - TASVideos' game version 5843 ("Demon Sword (USA).nes", MD5 `e1707a66…`) is this very file.
  - The publication is a BizHawk 2.10 movie (NesHawk, `xipo,alyosha-demonsword.bk2`, 22 069 frames,
    "baseline" goal = the whole game; its Comments say it was first made in FCEUX 9825 as an `.fm2`).
    `src/bk2-to-fm2.ts` writes the `.fm2` from its Input Log: one empty frame in front (`LEAD=1`,
    FCEUX's power-on), no mends. Pad 2 is never pressed; no four score.
