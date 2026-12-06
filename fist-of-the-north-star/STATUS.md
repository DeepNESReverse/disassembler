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
  - Converted from the BizHawk movie (`luckybacon-fistofthenorthstar-nes.bk2`, BizHawk 2.6.2, NesHawk,
    22 173 frames, 1 635 rerecords) by `libs/kit/bin/bk2-to-fm2.mjs` with `LEAD=1` (one empty frame in
    front). The bk2's SHA1 `10D6D350…` is this PRG with a plain iNES header `4E45531A 08 00 21 00 …`.
  - The previous publication [2873M](https://tasvideos.org/2873M) (Alyosha & Kyman, FCEUX 2.2.2,
    `.fm2`, 26 549 frames, 7:21.76) names the same PRG+CHR (romChecksum `VWCra9BMhzhyj1W7wjyZLQ==`):
    the fallback if the bk2 will not play in step.

**The movie used: 2873M, not the current 4563M.** The current publication (Lucky_Bacon's BizHawk
`.bk2`, converted with `LEAD=1` and `LEAD=0`, kept in `fceux/lucky-bk2/`) does not play in FCEUX: in
both captures the stage cell `$00EE` stays 0 for all 22 173 frames — the hero dies in stage 1 and the
game ends (its lives `$000B` 3→2→1→0 at frames 2223 / 5194 / 8321, game over at 10 957). Finding where
NesHawk and FCEUX part (`MEND`) was not tried. The previous publication 2873M (Alyosha & Kaylee —
"Kyman" in the file —, FCEUX 2.2.2, 26 549 frames) plays the whole game in FCEUX with no life lost:
`$00EE` 0→7 at frames 2977, 6523, 9507, 10736, 14946, 23146, 26066. Its romChecksum is this PRG+CHR.

## 2. The capture

`fceux/movie_capture.play.txt` from `capture.sh` (frames 1..26 549, the movie's length). The stage cell
`$00EE` (the card prints it, `$CFFA`): the sequence above (`capture-areas.ts ee 0b`).

## 3. In step

`off 0: first bad frame 8, bad frames 111 of 26547` — every bad frame one or two cells
(`$00D9/$00DB/$00DD/$00E0/$0091`, OAM) that come back; stage 8 has none.
- Defaults gave 13 419 bad: from movie frame 6 885 the main loop's phase against the NMI drifted
  (`src/experiments/nmi-where.ts`, the kit's `frame-ends.ts DRIFT=1`), and on 6 924 and 15 811 the NMI
  did a frame's work less (the scroll `$0026` 2 px behind), parted for good from 15 809.
- The cause: the game reads the pad in its main loop (`$D1FE`, the read at `$D212`) until two reads
  agree; on 6 885 a read straddled line 240 where FCEUX's next pad comes in. FCEUX reads the pad live
  (`ReadGP`: each `$4016` read takes the pad's bit at that moment) — its first pass got 0x90 and agreed
  on the second; the kit's latched pad gave 0x80, then 0x90, a third pass. A FCEUX trace with registers
  of frames 6883-6886 (`fceux/trace/`, CAPTURE_TRACE) shows it.
- The fix: the kit's new flag `machine.livePad` (off by default, DESYNC.md) with `run.padsAt: 240`.
