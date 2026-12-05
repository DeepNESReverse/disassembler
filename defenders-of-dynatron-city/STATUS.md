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
  - Converted from BizHawk 2.8 / NesHawk (`sheschardcore-dodc.bk2`, 37 642 rows; its header SHA1
    `5A979137…` is this PRG+CHR under a plain iNES header; TASVideos lists this file's SHA-1 `e500c60f…`)
    by `~/disassembler/game-kit/bin/bk2-to-fm2.mjs` with the default one empty frame in front (`LEAD=1`)
    and no mends: 37 643 frames.

## 2. The capture

`capture.sh` (FCEUX 2.6, 2026-12-05): `fceux/movie_capture.play.txt`, frames 1..37 643 (the movie's
length), 3 769 lag frames. The cleared-streets mask `$00E1` fills bit by bit over the run
(`capture-areas.ts e1`: 80, c0, e0 … ff), so the run plays through the game.

## 3. In step

`npm run sync -- --quiet --json out/sync.json`: **0 bad frames of 37 641**, the kit's default machine
(no flag, no mend). `new Run(); run.to(f)` is FCEUX's game after movie frame f.

## 4. The city

### Names (the cartridge's own text)

The text is ASCII **in CHR ROM**, read through the PPU: `$FBC2` sets CHR bank R0=`$017D`, the address
`$017F:$017E` and reads `$2007` (`src/experiments/trace-value.ts`: frame 4239, `$01AA`=`$59` 'Y').
Message n's pointer is at CPU `$FDA4+2n` (code `$FD35-$FD40`); a pointer p is CHR `0x1C000 + (p & $3FFF)`
(`$F9EE`, bank base `$F86B[7]`=`$70`). `$FAA9` maps letters to tiles: 'A'-'Z' → `$D2-$EB`, '0'-'9' →
`$EC-$F5` (`text-tiles.ts`, frame 29000, row 24). A byte ≥ `$80` moves (b & `$7F`) columns, `$00` ends.
The places are messages `$1B-$2E`: "YOU ARE ON A STREET." … "D STREET." (`$1B-$1E`), "1ST AVE." …
"6TH AVE." (`$1F-$24`), "YOU ARE IN THE SEWERS UNDER A STREET." … "UNDER 6TH STREET." (`$25-$2E`);
message 9 is "where am I": `$FD24` → `$FC53` takes the text number from `$FC5D,[$80]` (`messages-shown.ts`).
The game's city map (area 8) labels them "A ST" … "D ST", "1ST" … "6TH".

### Areas, camera, exits

- **The area**: RAM `$80` (0-69; `$7F` the street before, `$7E` the one before that; written by
  `$8FAE`, `$81CE`). Its kind: `$D609,Y` high nibble (0 room, 1 sewer, 2 street/avenue, 5 menu = 07,
  6 city map = 08); its width: low nibble = last page, into `$12` by `$D351`; area = (`$12`+1) × 256 px.
- **Streets and avenues** (`$80` → name, `$FC5D`): 16 A ST, 02 B ST, 1E C ST, 24 D ST, 28 1ST AVE,
  09 2ND, 2C 3RD, 33 4TH, 38 5TH, 3C 6TH; the sewer under each is the next number (17, 03, 1F …).
- **The camera**: `$14:$13` (screen:pixel), clamped by `$CDD4-$CE03` to 0 … `$12`·256−1; no vertical
  scroll. The hero: `$0640:$0620`.
- **Exits**: lo `$D64F,Y` / hi `$D695,Y` → a list in PRG `0x1A000` at `$A000`. Streets and rooms
  (scanner `$8E80`): 4 bytes [from column, to column, area (bit 7: a door that remembers the street,
  `$8F53`), arrival column]; up/down there goes in, x = column·8 (`$8FB3`). Sewers (`$91FC`): 5 bytes
  [from, to, hero y `$50`/`$90`, area (`FF n` a special cell, `$C809`), arrival]. All 70 areas:
  `src/experiments/area-exits.ts` (out/area-exits.txt).
- **The TAS visits two streets only**: C ST (frames 789-2455, 2648-4161) and 6TH AVE (4162-end), the
  city map at 2456-2647 and 30216-30407, the menu (07) 23 times. No sewer, no room. `$E1` is not a
  streets mask (it changes only on leaving the menu 07; unknown).

### The format (src/level.ts, src/render.ts)

`$8CBE LDY $80 … JSR $D351` → `$BB80` (PRG bank 5) reads 70-byte tables: `$BBCC/$BC12` the palette's
CHR address, `$BC58/$BC9E` the map, `$BCE4/$BD2A` the attributes, `$BD70/$BDB6` (not drawing; objects?),
`$BE1A` the metatile set 0-9 (`$74` = `$BE10,s` PRG bank, `$01A6` = word `$BDFC+2s`). A map is screens of
48 bytes, 6 rows × 8 metatiles of 32×32 px (16 tile bytes, column-major); attributes one byte per
metatile, laid out like the map. CHR: `$BE70` → R0, R1, R5 per area (`$BE92/$BED8`). The field is rows
0-23 (192 px); the status bar is a raster split at line 190. `$CC94` overlays tiles `$5A $71 $4F $06`
on rows 16-19 at the column ranges in `$A5-$B0`. All 70 areas drawn: `src/experiments/draw-areas.ts` →
out/levels/area-NN.png. Checked against the PPU (`field-check.ts`): frames 1500, 2550, 6000, 17000,
29000, 33000 every visible tile, palette and CHR half equal; 3000: 770 of 792 (the 22 are `$CC94`'s
overlay). Every area loaded by the game itself (`forced-load.ts`, `$80` replaced at the exit of frame
4162): 42 of 70 equal; the rest are colour/CHR cycling (sewers, mall), a column not yet drawn (2-screen
rooms), and 0/7/30/68 (title, menu frame). Unproven: `$D609`'s high nibble's other kinds, `$B8/$B9`,
R5, area 19 (attribute pointer `$0000`).

### The city map (area 8)

Shown after "THIS STREET IS CLEAR" (`$949D-$94BD`, PRG `0x114B9`), from the menu's MAP (`$AAFA`) and on
picking up an item (`$979B`). Its grid is the area-8 map at `$F83B` (6×8 blocks). "YOU ARE HERE" is a
sprite at (`$6A`,`$6B`) from `$A150`: table `$A1A6` (PRG `0x121A6`, [x,y] per area by `$7F`), and for
streets x fixed, y = `$B8` − hero x/8; for avenues y fixed, x = hero x/8 + `$20` (5TH + `$60`)
(`citymap.ts`, runs/citymap-areas.png).
