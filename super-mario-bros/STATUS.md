# Super Mario Bros. (World) — what is known, and the experiment behind each claim

Cartridge: `Super Mario Bros. (World)`, mapper 0 (NROM), 32 KB PRG, 8 KB CHR, vertical mirroring,
read in place from `~/roms/dendy/nes` (`src/rom.ts`, `SMB_ROM=` to change it; never copied here).
The speedrun is HappyLee and Mars608's "warpless" TAS, TASVideos publication 3728M (18:36.78,
FCEUX 2.2.1, console-verified): `fceux/happylee_mars608-smb-warpless.fm2`, 67 117 frames, one pad
(port 1 is declared but never pressed), no four score. Warpless, so all 32 levels are played. It is
used only for where a player goes.

## 1. The cartridge is the TAS's

- The movie lists its ROM as `Super Mario Bros. (JU) [!]`, `romChecksum` base64
  `jjYwGG411HcjG/j9UOVM3Q==` = MD5 `8e3630186e35d477231bf8fd50e54cdd`. FCEUX sums the PRG and CHR
  only, and that is the MD5 of everything past the header of our copy: the same cartridge.
- Our copy: whole-file SHA-1 `33d23c2f2cfa4c9efec87f7bc1321ce3ce6c89bd`, MD5
  `f94bb9bb55f325d9af8a0fff80b9376d`; PRG+CHR SHA-1 `facee9c577a5262dbe33ac4930bb0b58c8c037f7`.
  Its header is NES 2.0 (byte 7 = `$08`).
- **FCEUX gets an iNES 1 copy**, written outside every repo as
  `~/roms/tas/Super Mario Bros. (World) (iNES).nes` (the same 40 960 bytes behind a plain
  `NES 1A 02 01 01 00` header). Its whole-file MD5 is `811b027eaf99c2def7b933c5208636de`, the
  file the TAS's site calls `Super Mario Bros. (W) [!].nes`. The original is not touched.
- The movie's first row has the reset command (`|1|`): that is FCEUX's power-on, as on Bad Dudes.

## 2. The capture — FCEUX, unattended

`capture.sh` on FCEUX 2.6.6 with the iNES copy (2026-11-27): 67 117 frames, 53 lagged
(`src/experiments/lag-at.ts`: frames 1-8, then one at almost every level change), 58 MB, gitignored.
The movie synced in FCEUX: its last `f` frame is 67 117, the level cells change 31 times in order
(`src/experiments/capture-areas.ts`), and on the last frame the game is in 8-4 with the mode cell
`$0770 = 2` — the end of the game.

The cells, as the run shows them (names are for reading; each is what the run proves):
- `$075F` the world, 0-7; `$075C` the level in it, 0-3 (both `$FF` on the power-on frame);
- `$0760` the area within the level (changes at pipes, castle bridges, starts);
- `$0770` the mode: 0 on the title, 1 while playing, 2 after 8-4's axe.

The levels start on these capture frames (one more than the movie frame of the lag that loads
them): 1-2 1944, 1-3 4488, 1-4 6228, 2-1 7929, 2-2 9926, 2-3 13415, 2-4 15453, 3-1 17070,
3-2 19046, 3-3 21063, 3-4 22723, 4-1 24340, 4-2 26568, 4-3 29238, 4-4 30877, 5-1 32725,
5-2 34680, 5-3 36760, 5-4 38420, 6-1 40037, 6-2 42055, 6-3 44156, 6-4 45921, 7-1 47538,
7-2 49451, 7-3 52940, 7-4 54978, 8-1 57015, 8-2 60062, 8-3 62205, 8-4 64306.

## 3. The TAS plays on the headless NES in step with FCEUX

Nothing of T2's power-on fixes was needed but the RAM pattern (`src/machine.ts`, kept): the game
draws no random seed from the vblank wait. `src/replay.ts` (straight from the .fm2, no capture)
passed all 31 level changes on the very frames FCEUX's capture has them.

`src/sync.ts --off 2` with the sprite page left out (`IGNORE=200…2ff`): **5 of 67 115 frames differ,
each for that frame alone** — 17408 (`$0300 $06D4`, the VRAM buffer) and 28157-28168 in 4-2
(`$0340 $071F $0721 $0773`: the second VRAM buffer and the column counter one step apart, back the
next frame). None is a lag frame; they look like where in the frame the NMI's work stands at
FCEUX's line 241, not followed further. `new Run(); run.to(f)` is the game as FCEUX had it after
movie frame f: `src/experiments/stills.ts 1000 17408 49000 67117` draws 1-1, 3-1, 7-1 and 8-4's
axe on the last frame.
