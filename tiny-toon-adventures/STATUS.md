# Tiny Toon Adventures (USA) — what is known, and the experiment behind each claim

Cartridge: `Tiny Toon Adventures (USA)` (Konami, 1991), mapper 4 (MMC3, TxROM), 128 KB PRG (16 × 8 KB),
128 KB CHR (128 × 1 KB), read in place from `~/roms/dendy/nes` (`src/rom.ts`, `TTA_ROM=` to change it;
never copied here). The speedrun is Kaylee's TAS, TASVideos publication 1575M (11:01.88, FCEUX 2.1.4a,
39 971 rerecords), `fceux/kaylee-tiny-toon-adventures-1575M.fm2`; the newer BizHawk publication 4611M
does not play in FCEUX (§1). It is used only for where a player goes.

## 1. The cartridge and the TAS

- Our `~/roms/dendy/nes` file: SHA-1 `334396235caeda58a249b41b5e9ef644b10ad744`, MD5
  `5eec30f2589a2b0bc600ee448236f66f`; a NES 2.0 header `4E 45 53 1A 08 10 40 08 00 … 01` (mapper 4,
  8 × 16 KB PRG, 16 × 8 KB CHR, horizontal-arrangement bit clear: the MMC3 sets mirroring itself).
- PRG+CHR (past the header): SHA-1 `3c011e4ea5eb7e93299347f8009e5bdf51e223eb`, MD5
  `b1170dcab773c74cadc45f92b40adaf2`.
- The bk2's header names `Tiny Toon Adventures (U)`, SHA-1 `110796622E50C2E8C20B1430ACADC5BAE5F36586`:
  that is our PRG+CHR behind a plain iNES 1 header (`4E 45 53 1A 08 10 40 00` and zeros; hashed in
  Python, 2026-11-22). The FCEUX publication 1575M's `romChecksum` (`sRcNyrdzx0ytxF+StAra8g==`) is the
  same PRG+CHR's MD5. FCEUX gets the iNES 1 copy, written outside every repo as
  `~/roms/tas/Tiny Toon Adventures (USA) (iNES).nes` (SHA-1 `11079662…`).
- **Which TAS.** The game's publications (TASVideos API, `gameIds=54&showObsoleted=true`): 631M and 56M
  (Frenom, Famtasia), 574M, 731M, 990M (Randil, FCEU 0.98), 1575M (Kaylee, FCEUX 2.1.4a, 11:01.88,
  39 778 frames), 4354M (Kaylee, BizHawk 2.5.2) and the current **4611M** (Kaylee & Alyosha, BizHawk
  2.8, 39 656 frames, "heavy glitch abuse": left and right pressed together for speed). 4611M was tried
  first; the run here is 1575M (`fceux/kaylee-tiny-toon-adventures-1575M.fm2`, downloaded from
  `https://tasvideos.org/1575M?handler=Download`), see below.
- The bk2 (`https://tasvideos.org/4611M?handler=Download`) is one pad (port 2 plugged, never pressed),
  no reset, no power cycle after frame 1. `src/bk2-to-fm2.ts` (with `LEAD=1`, one empty frame in front,
  as Bart vs. the World needed) writes 39 657 rows; 18 083 of them hold left and right together.
- **4611M does not sync in FCEUX.** Captured by `capture.sh` (FCEUX 2.6.6, 2026-11-22) it plays all
  39 656 frames, but the game goes another way: Buster loses his lives in round 1 and the game-over
  screen comes at movie frame ~3 300 (stills of the headless NES, which agrees with that capture but
  for `$21` until then). The game's main loop only spins `$21` until the NMI (`$FE39`, §3), so NesHawk's
  and FCEUX's different cycle counts send it elsewhere, as TMNT's 4543M did. The run here is therefore
  the last FCEUX publication, **Kaylee's 1575M** (11:01.88, FCEUX 2.1.4a, 39 971 rerecords):
  `fceux/kaylee-tiny-toon-adventures-1575M.fm2`, 39 778 frames, pad 1 only (port 2 plugged, never
  pressed), no reset; 18 782 of its frames hold left and right together (the speed glitch was already
  in use). Its header's `romChecksum` is our PRG+CHR's MD5.

## 2. FCEUX plays the movie to the end

`capture.sh` (FCEUX 2.6.6, 2026-11-22, unattended, mute, its own settings) on 1575M: all 39 778 frames
captured (`fceux/movie_capture.play.txt`, gitignored; the last `f` line is 39 778). FCEUX's movie
playback passes left+right as recorded.

The round cell `$31` and the stage-part cell `$53` step through the whole game in the capture
(`src/experiments/cells-track.ts 31,53,2b,2c,18,4c`):

```
frame   $31 $53                     frame   $31 $53
  439    1  00                      24156    3→4 0f   (24540 $31=4)
 2176    1  01                      26146    4  10
 3212    1  02                      27036    4  11
 4629    1  03                      28460    4  12
 6072    1  04                      29450    4  13
 7780    2  05  (7782 $31=2)        32301    4→5 14   (32683 $31=5)
 9707    2  06                      36335    5→6 15   (36715 $31=6)
11241    2  07                      39133    6  16
12653    2  08
14361    2  09
16448    3  0a  (16450 $31=3)
18383    3  0b
19436    3  0c
20855    3  0d
22729    3  0e
```

— six rounds, 23 stage parts `$00-$16`, the last (`$16`) reached at 39 133, 645 frames before the
movie's end. `$18` is the game's mode (5 = in play), `$4C` the play's sub-state (8 playing, `$0C` the
part cleared). The partner cell `$2C` is 1 (Plucky) until round 6, where the run takes Furrball
(`$2C` = 3 at 36 715) and plays as him (`$2B` = 3 at 37 228).

## 3. The run on the headless NES in step with FCEUX

**Result** (2026-11-22). `src/sync.ts --off 0 --at240` with `IGNORE=21,200-2ff` (the main loop's spin
and the sprite page): **2 of 39 776 frames differ**, by one cell each: `$032A` on frame 10 066 and
`$00F5` on 35 808 (`runs/sync.log`). Every round and part change falls on the same frame.

TMNT's `src/machine.ts` (FCEUX's power-on at line 240, its dot clock for the NMI and the MMC3, the DMC
stalls, the open bus) was copied unchanged; nothing in it had to change for this cartridge.

- **The main loop** (`$FE38-$FE42`, fixed bank): `CLI`, then `INC $21; CLC; LDA $21; ADC $1B; STA $21;
  JMP $FE39` until the NMI. All the game's work is in the NMI (`$FE70`): the sprite DMA, the VRAM
  buffer at `$0300` (`$D173`), then the mode dispatch `$CD90` (`$18` through the jump table at `$CD9A`:
  `$CDA6`, `$CDE4`, `$CEE6`, `$CF0C`, `$CF9C`, `$D591`; `$D05A` jumps through the table after its `JSR`).
- `$21` differs here from FCEUX's on some frames and nothing follows from it: no other cell parts.
- From here `new Run(); run.to(f)` is the game as FCEUX had it after movie frame f.

## 4. Where a stage lies in the cartridge (`src/level.ts`, `src/render.ts`)

Found by `src/vram-origins.ts`, `src/who-writes.ts` and `src/who-reads.ts` over the run's first part
(frames 700-1100), then the code read (`src/dis.ts`). Every table below is named with the code that
reads it; `level.ts`' header has the same list.

- **Rounds and parts.** `$53` is the stage part, 0-$16. `$F162 + part` (fixed bank) is
  `round << 4 | n`: rounds 1-4 have five parts each, round 5 one, round 6 two
  (`11 12 13 14 15 21 … 45 51 61 62`). Part n = 5 of rounds 1-4 is the boss's room; the code skips
  `$DA7A` for n = 3 and 5 (`$E89C`). The game's own clear screens count stages otherwise: "STAGE 1-2
  CLEAR" comes after part 3 (n = 3, frame 4 200), "STAGE 1-3 CLEAR" after the boss (7 300), "WACKY
  LAND CLEAR" after round 5 (35 900) (`src/experiments/stills-at.ts`, `runs/clear/`). The page names
  parts by the table: "1-3" is round 1's third part.
- **Sections.** A part starts at the section `$F132 + part` (`$E87C`): `01 02 07 03 08 09 0a 0d 0b
  0e 0f 10 13 11 14 15 16 19 17 1a 1b 1d 22`. The section `$063A` is an 8-byte record at
  `word($8001) + 8 s` in the level banks (`$E8C5`); fields in `level.ts`. Byte 3's high nibble is the
  number of screens: `$EAB7` fills that many screen pointers at `$0700` (`$0631` is it - 1); the
  rendered screen after them is other data (seen in the first renders, then dropped).
- **Banks.** Parts below `$0F` have PRG banks 2,3 at `$8000-$BFFF` while the level is read, the rest
  4,5 (`$F75C`: `LDA $53; CMP #$0F`); both banks 2 and 4 start with the same section table. The
  header and the column builder read with that pair (`src/experiments/builder-banks.ts`: every part
  of the run, the header read at `$EA67` and the builder at `$EE6F`).
- **A map** (`$EA65`): the screens at `word($8199 + 2 map)`, `$30` bytes apart (8 × 6 blocks of
  32 × 32, rows of 8; `$DBC2` is the row table 0, 8, … $68), `$70` in a tall part (`$062F`, 14 rows),
  `$40` in a vertical one (`$78`, 8 rows); the four quarter tables at the 4 words
  `word($81ED) + 8 map` → `$A0-$A7` (top-left, top-right, bottom-left, bottom-right metatile of a
  block: `$EE56`/`$EE69`/`$EE77`/`$EE8A`); the attribute byte of a block at `word($8335 + 2 map)`
  (`$A8`).
- **A metatile** is four tiles from four 256-byte tables in the fixed bank, `$F1BB` top-left,
  `$F2BB` bottom-left, `$F3BB` top-right, `$F4BB` bottom-right (pointers at `$F1B3`, read by
  `$EECC`/`$EED1`/`$EED6`). One tile set for the whole game; the CHR banks make the looks.
  Metatiles `$05`, `$58` and `$D0` are replaced by `$DD63 + part` / `$DD7B + part` when `$F0C1` says
  the column's item is taken (`$EE98`): the carrots.
- **The screen of 240 lines.** The column builder (`$EC80`) writes block rows 0-6 and only the top
  metatile row of block row 7 to one nametable, then rows 8-13 to the next: a screen is 15 metatile
  rows, the bottom half of block row 7 is never drawn. A tall part is 432 lines tall
  (240 + 6 × 32); a vertical part stacks screens of 240 lines, its first screen at the top (section
  `$17` starts at y = `$99` × 16 = 2 448, near its bottom, and climbs).
- **Background CHR** (`$D505`): `$D51E + s` → a set (bit 7 set: not animated) → R0, R1 at `$D550 + 2
  set` → `$32/$33`, copied to the MMC3 each frame (`$F89F`, R0-R5 from `$32-$37`; the status bar's from
  `$42-$47`, `$F8B2`). When animated, R1 steps `$40, $42, $44, $46` every 8 frames (`$D57A`). The
  background is at PPU `$0000` (PPUCTRL `$A8`).
- **Palette** (`$B165`, bank 5): `$B17B + s` → the word `$B1AE + 2 i` → 17 bytes to `$06D9`: groups
  0-2, then (the 13th-16th bytes are replaced) group 3 is the status bar's `0F 0F 20 38` (`$D357`, at
  the part's start), and the 17th byte goes to `$3F10`, the backdrop's mirror, written last: the sky.
- **Exits** (`$B81A`, bank 7 at `$A000`): `word($B917 + 2 s)` → entries of three bytes, to section,
  x (16-px column << 4 | screen), y (16-px row << 4 | screen), ended by a byte ≥ `$80`; the player's
  place (`$62:$61`, `$6A:$69`) on an entry's cell (or the one under it) moves the run to that section
  (`$4C` = 9), to = 0 ends the part (`$4C` = `$0C`). Not checked when `$70` is set (byte 3, bit 2).
  Section `$22` is the last part's (`$B891`: `$53` = `$16`); `$05A1` sends the run to section `$32`
  (`$B801`).
- **The parts' sections** (`src/experiments/sections-walk.ts`): most parts are one section. Part 3
  (the cave) has `03` and `05` on one map (exit `05` is a way down inside it); part 8, `0b`, `24`,
  `26` on map 9 and `28` (map `$21`); part `$0D`, `11` → `29` → `2a`; round 5's part `$14` loops
  `1b` → `2f` → `30` → `1b`, and the run leaves it for `$32` (frame 34 949) through `$05A1`; round 6's
  `1d` → `2b` → `2c` → `2d` → `2e`, then part `$16`, section `22`. Sections no exit reaches:
  `04 06 0c 12 18 1c 1e 1f 20 21 23 25 27 31` — most repeat a map with another start (`04`, `06`,
  `0c`, `12`, `23`, `25`, `27`); `18`, `1c`, `21` and `31` have maps of their own (debt).

## 5. The maps against the game (`src/check.ts`)

Every frame of the run in play (`$18` = 5, `$4C` = 8, the background on), every tile of lines 0-191
(above the status bar, which starts at line 193: `runs/lines.ts`) looked up in the nametable the PPU
drew it from at two points near the tile's corners, against the decoded map at the camera
(`$82:$81`, `$85:$84`). `runs/check.log`, 2026-11-22: **34 sections, 22 304 frames, 16.3 million
tiles**; 0 differences in 13 sections; the rest:

- **The carrots taken**: metatile 5 (and `$58`, `$6A` in round 4's boss room) blanked by `$D235`
  after the player took it — sections 01, 02, 09, 0f, 15, 16, 1a (2 492 … 13 840 tiles).
- **The scroll's edge**: attribute bytes of the column coming in at x ≥ 247, written a frame after
  the tiles (`$EF5C`/`$EF7D`): ≤ 182 tiles a section.
- **Section `0d`** (round 2's part 3): 378 tiles of column 11 (`$EED1/$EED6`, the builder) and
  **section `13`** 440 tiles of column 63 (the map's last), with the builder's own writes: debt.
- **Section `22`**, the last part: 8 834 tiles where the final boss is drawn into the background
  (`$A3C9`, `$AD83`), the rest of its room is the map's.
