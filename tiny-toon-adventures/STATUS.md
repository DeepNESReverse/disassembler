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

## 6. The maps' page (`src/maps.ts`, `src/take-pack.ts`, `src/play/`)

- `src/maps.ts` → `out/levels/maps.json` and the pieces `out/levels/m<map>.png`: one page level per round
  (`$F162` high nibble), its parts one under another (`$F162` low nibble, labelled "round-part"), a
  part's maps side by side (wrapped past 4 096 px); a piece is a map as its first section draws it
  (the sections sharing a map share the piece: `03`/`05`, `0b`/`24`/`26`). The exits (§4) are the
  links: the cell that takes the player on (+8, +8: its centre) → where the next section starts him
  (`$E8F3`: x `screen << 4 | column`, y the same, in 16-px units, `+ 8` with byte 3's bit 1); an exit
  to 0 is a goal ring. Round 4's boss part (`$13`) keeps only its own section; round 5's loop is
  round 5's.
- `src/take-pack.ts` packs the run: 39 778 frames, **25 873 shown on the maps** (rounds 1-6: 4 612,
  5 950, 4 846, 5 542, 2 641, 2 282), `runs/take-pack.log`. Shown = in play (`$18` = 5), rendering
  on, and more than half of the field's tiles the section map's at the camera.
- The player (`src/play/player.js`, the shared `maps-run` page) draws the field (lines 0-191) as the
  PPU draws it; the trail is the player's place `$62:$61`, `$6A:$69`.
- Off the map inside a round's span (a part's clear screen, a part loading, a fade) the window keeps
  its last place and shows what the game shows there, drawn from the same PPU state (until
  2026-11-29 it was left black: the user asked to see the real screen). `src/public.ts` keeps the CHR
  banks of every frame the page plays (97 of 128). Checked on :4100: frame 4 242 shows "STAGE 1-2
  CLEAR" in the window. Checked on
  `http://127.0.0.1:4378/` (launch.json `maps-tiny-toon-adventures`, started by hand: the preview
  limit was full): the game's frame sits on the map with no seam (round 1 at 1×, 2026-11-22).
- The camera in every section of the run (`src/experiments/camera-range.ts`): x from 0 to
  (screens - 1) × 256, y in a tall part 0-239 (240 + 192 = 432: all of it), in a part that scrolls
  down from (screens - 1) × 240 at most (sections `17`, `2c`, `2e`: 2 160, 720, 480).

## 7. What a player never sees (the page's "never seen" layer)

- **The last 48 lines of a part that scrolls down**, and of the last room (`22`): the camera stops
  with the last 240-line screen at its top (§6, the run's camera in all four), the field is 192
  lines. Marked as a hatched band on those pieces (`maps.json` `unseen`).
- **Hamton's four hidden houses** (§9): the 16-px cell of each record's bytes 5-6 — section `02`
  (round 1, part 2) x 1 632 y 144, `0a` (round 2) x 2 672 y 112, `10` (round 3) x 1 984 y 384, `1b`
  (Wacky Land) x 1 728 y 32 — marked on the same layer (`src/maps.ts`, at least 12 px on any zoom),
  with the section the game goes on in. Checked on :4100: round 1's mark sits in the alcove under the
  ledge of part 1-2 (2026-11-22).
- **Block row 7's bottom half** of every screen in the tall and the scrolling-down parts is never
  drawn at all (§4): it is not on the maps.
- **Sections nothing reaches**: `18`, `1c`, `1e`, `1f`, `21` and `31` are named by no exit, no part's
  start (`$F132`) and no checkpoint (`$07B7`, written to `$063A` at `$17CD1`); the only three stores
  to `$063A` are those (`$0F88E`, `$17CD1`, `$1E87F`). Their maps drawn with the level banks: `31`
  (map `$28`) is a whole metal room, `18` (map `$16`) a small grid, the rest read as other data
  (`runs/unused.png`). They are not on the page (debt).
- The secret ways are the exits that lead off a part's main line: section 3's way down to `05` in
  round 1's cave, map 9's doors to `24`, `26`, `28` in round 2, `11` → `29` → `2a` in round 3; all on
  the exits layer.

## 8. The objects (`src/objects-table.ts`, `src/kind-names.ts`)

- 16 slots, arrays at `$0400 + $10·field + slot`: `$0400` the picture, `$0410` y, `$0420` x, `$0430`
  attributes, `$0440` the kind, `$0480`/`$0490` the place in the section. The spawner (bank 10,
  `$816F`, from `$CD90`'s play) takes a section's list at `word($82BD + 2 s)` (bank 10 at `$8000`):
  3-byte records `kind, screen << 4 | column, y screen << 4 | row`, `$FF` ends it; `$0670` holds the
  first record of each screen (`$8009-$8052`). Free slots are taken from `$0A` down to 0
  (`$81D2`).
- The player is slot `$0F`, drawn by bank 6 `$8048` from the character's table (`$8001 + 2 $2B`); the
  others by `$8183` → `$81AD` (`$05` the slot while its sprites go to `$0200`, `$8206-$8230`).
- `objects-table.ts` over the whole run: **102 kinds** (`runs/objects.log`). A kind's picture is its
  biggest look whose tiles no 4 kinds share: the puff a kind appears and dies in is one set of tiles
  for all (only `$75`, the puff itself, keeps it). The sprites' CHR banks are the play's shadows
  `$32-$37`: at the sprite DMA the MMC3 still has the status bar's (§4), which drew every picture
  empty at first.
- The bosses are the kinds of each round's part 5: `$0C` (round 1), `$0D` (2), `$0E` (3), `$0F` (4);
  `$10` in the last part is Montana Max (the game's story text names him, bank 11 `$B800`). The girl
  with the hearts (`$21`) is in every round's part 3 (sections `07`, `0d`, `13`, `19`).
- **The keys**: each boss leaves a key (kind `$77`); taking it is `$07E2` + 1 (frames 6 935, 15 601,
  23 317, 31 463, and 35 491 in Wacky Land), and round 6's locked doors (`$5D`) take them one by one
  (`$07E2` 5 → 0, frames 36 945-38 950) (`src/experiments/pickups.ts`).

## 9. Buster, the partners, the items

- **The character** is `$2B` (0 Buster, 1 Plucky, 2 Dizzy, 3 Furrball), **the partner** `$2C`
  (chosen before each round; the run takes Plucky, 1, then Furrball, 3, at 36 715, and plays as him
  from 37 228). The choice is Shirley the Loon's ("HI, I'M SHIRLEY THE LOON. I AM A FORTUNE TELLER …
  PLEASE CHOOSE YOUR PARTNER", PRG `$17735`, bank 11), and the next screen "PLEASE GO WITH PLUCKY DUCK /
  DIZZY DEVIL / FURRBALL TO THE NEXT ADVENTURE".
- The characters differ by tables of four bytes, one per character, in bank 0: `$9537 28 28 18 28`,
  `$953B 38 34 18 34`, `$953F 28 22 18 22`, `$9543 38 28 18 28` (read with `LDY $2B` at
  `$8350-$8383`), `$935B`, `$9363 0A 18 06 1F`, `$9367`, `$936F`, `$9373 11 0C 10 0D`,
  `$9377 0D 0A 0D 0B` (`$9054-$9271`); code tests `CPY #$01` (Plucky) at `$917E`, `#$02` at `$8E53`,
  `#$03` (Furrball) at `$9663`. Holding `$2B` (the known RAM codes) and measuring
  (`src/experiments/characters-try.ts`) gave no clean numbers: the place was blocked by walls, and
  the partner's sprites need its CHR, loaded only when Buster changes (debt).
- **Lives** `$07E0` (the counter shows it; 2 at the start, `$CF2A`), up to 9 (`$D0F3`); a life is
  lost at `$9F7B`. A life is added only by `$D0F3`, which three places call: bank 1 `$9116` (after
  `$9103`, the score `$07FB-` against a table), bank 10 `$978F` (a heart taken with one held) and bank
  11 `$BC46` (Hamton). The run's seven extra lives (frames 1 952, 4 419, 8 348, 12 289, 16 053,
  18 043, 20 539, `$D10E` the writer) are the score's: the heart is never held and Hamton's code
  never runs (below).
- **Carrots** are background metatiles (§4): taking one is `$DCB0` (`$F11B` marks the column, the
  counter `$07E1` + 1, up to 99).
- **The heart** `$07E4`: a hit with it takes it instead of a life (`$9E16`); a heart item taken
  when one is held gives a life instead (`$977D`, bank 10). The run never takes one.
- **Power** `$07E3` (`$CF` full), the bar on the status bar: filled 4 at a time to `$D0`
  (`$D92E`), emptied when the partner's move is used (`$91F0`).
- **The clock** `$07E5-$07E8`: `$07E5` counts 59 frames (`$DA21`), then a digit steps (`$DA47`).
- **Hamton** ("HI! I'M HAMTON. COLLECT AS MANY CARROTS AS POSSIBLE, YOU WILL GET AN EXTRA PLAYER IF
  YOU COLLECT 30 CARROTS", PRG `$17578`, bank 11): his scene's code (bank 11 `$BBC1-$BC5D`) checks the
  carrots against 30 (`$BBD4`), then counts them off one every 3 frames (`$052F`, `$BC21 DEC
  $07E1`), a life (`$BC46 JSR $D0F3`) for each 30, while 30 or more are left; under 30 it says "YOU
  NEED MORE CARROTS". There is no chance in it: no random number is read. The run never reaches it
  (`src/experiments/hamton-run.ts`: the code never runs in 39 778 frames). **No wheel was found.**
- **Hamton's house is a hidden place.** A section record's bytes 5-7 (`$07B4` x, `$07B5` y, `$07B7`
  a section) mark it: standing there (`$B8C2`, bank 7, after the exits) starts his scene
  (`$F814` → bank 11 `$BA79`, `$4C` = `$0E`, steps `$06D5` through the table at `$BA99`), and the
  game goes on in section `$07B7` with `$07B6` = 1 (once). Four: sections `02` (screen 6, column 6,
  row 9: an alcove under a ledge of blocks, entered from the right), `0a`, `10`, `1b`.
  `src/experiments/hamton-try.ts 2720 1640` with 75 carrots: Buster walks in at frame 2 841, the
  house with ENTER and EXIT doors and Hamton's talk, then 75 carrots → 2 lives, 15 left, and section
  `06` (`runs/ham-sheet.png`). The run's own 35 carrots there give 1 life, 5 left. Hamton's talk
  ("HOW MANY CARROTS DO YOU HAVE?") lasts 713 frames whatever is pressed (step 7, frames 2 932-3 645 of
  `src/experiments/hamton-time.ts`); then one carrot every 3 frames. On the maps' "never seen" layer (§7).
- **The random numbers** `$07D7/$07D8` come from the main loop's spin `$21` and the frame counter
  `$1B` (`$D0DF`); the run's sync holds anyway (§3).

## 10. The known codes (fceux/KNOWN-CODES.md, `src/known-codes.ts`, `src/experiments/hack-try.ts`)

GameHacking.org's page for this cartridge (https://gamehacking.org/game/31179, CRC32 `99DDDB04` = our
PRG+CHR), read in the app's browser pane: 72 entries. `known-codes.ts` decodes every Game Genie code:
96 of 97 compare bytes are in one bank of this cartridge (MMC3 8 KB banks; fixed `$C000` = 14,
`$E000` = 15); "Pick up more hearts" (`AEEPPYPA`, `$9781` if `01`) is in none.

Measured on the run (`hack-try.ts`, the game beside the game with it):

- **Infinite lives** (Galoob `SZNOUNVK`): walking into the mice from frame 830, the game's lives go
  2 → 1 at 1 130; with it 2 (`src/hacks.ts` clip `lives`).
- **Start with 9 lives** (Galoob `AAXKUYZE`): `$07E0` 8 for 2 at frame 460.
- **Invincibility** (VisitntX `EYKEGPEI`): the same walk: the game's Buster is knocked back at ~925
  and dies; with it he walks on to x 242.
- **Freeze time** (VisitntX `SIKINXVS`): frames 1 000-1 300, the clock 197 → 192 in the game, 197
  with it.
- **Stage select** (nolberto82, 12345 `PAXKUTAA`): `$25` = 1 from the title; the new game shows the
  cartridge's "STAGE SELECT" screen; Down/Up step `$53` (3 Downs → 3, 3 Ups → `$15`), A starts there
  (`src/experiments/stage-select-try.ts`).
- **Mega jump** (Retrocheats `ELXOTSEG SZVOYVOU`): the run's jump at 1 012 reaches y 45 for 57.
- **Start completes the part** (Abystus `GENIVPPE GKNSEOIK`): Start at 1 003 → "STAGE 1-1 CLEAR".
- **Have heart** (Helder `07E4:01`): the walk into the mice: the heart is taken and given back, Buster
  goes on.
- **Get extra lives with 30 or more carrots** (Retrocheats `PAKLXKTP PAUUVKTP`, `$BC3E`/`$BC42`
  `#$1E` → `#$01`, bank 11): in Hamton's house from frame 2 720 (40 carrots set), the game gives 1 life
  and leaves 10 carrots; with it lives 4 → 9 (the cap) and 29 carrots are left (`hack-try.ts
  hamtonEach`, the clip `hamton-each`).
- **Always Plucky / Dizzy / Furrball** (Helder `002B:01-03`): works differently: Buster's tiles are
  drawn in the partner's poses (the partner's CHR is loaded only by the real change); not offered.
- Read but not measured (debt): the other 59.

## 11. Our own hacks (`src/hack-sets.ts`, `cheats.json`, `src/hacks.ts`)

- **Carrots stay** (`GXUSOGAX`: `$DCB9` `20` → `2C`, `JSR $F11B` → `BIT`): the carrot is never marked
  taken, it stays on the map and counts again while touched: frames 1 050-1 130, the game's carrots
  0 → 3, with it 0 → 25. The compare `$20` at `$DCB9` is the fixed bank's.
- `cheats.json`: 10 cheats, 12 Genie codes (`src/cheats.ts`, checked against `fceux/GAME-GENIE.md`).
- `src/hacks.ts` → the clips (`out/hacks`, copied to `~/xrom/public/hacks/tiny-toon-adventures`):
  stage select, Start completes, invincibility, the heart, mega jump, infinite lives, 9 lives, the
  clock, a life a carrot at Hamton's (Buster in his hidden house; `poke` sets the carrots once at the
  clip's start), carrots stay. Each poster was looked at (2026-11-22).

## 12. On the local xrom (not committed there)

- `src/content/games.ts`: the entry `tiny-toon-adventures` (before `ducktales`) with Run, Maps, Hacks
  and Objects; `src/components/site/model.ts`: a RELEASES row (2026-11-22). No art (debt).
- `public/maps/tiny-toon-adventures` (`src/public.ts`: no PRG, 97 of 128 CHR banks; then
  `scripts/repack-maps-png.mjs`), `public/art/tiny-toon-adventures` (`src/previews.ts`: run.mp4,
  maps.webp; `src/objects-preview.ts`: objects.webp), `public/hacks/tiny-toon-adventures`.
- Checked on :4100 (2026-11-22): the game's page and Run, Maps, Hacks, Objects all answer 200 and
  draw: the maps with the run's route, exits and the "never seen" layer (Hamton's houses), the ten
  hacks with their clips, the 102 objects.

## Debt

- **Hamton's wheel**: none in his scene's code (§9); his houses are on the map and in a clip.
- **The characters' abilities**: the per-character tables are found (§9), their meaning not
  measured (the trial place was walled; the partner needs its CHR).
- **Names**: the bosses of rounds 1-4 and most enemies are named by their pictures (the web pages
  with the cast answered 403/404 on 2026-11-22).
- **Sections no table reaches** (`18 1c 1e 1f 21 31`): whether anything reaches them.
- **Check**: section `0d`'s column 11 and section `13`'s last column (§5).
- **Sound**: the page plays music and effects together (not told apart).
- **Known codes**: 60 read but not measured; "Infinite power" not measured; the item kinds `$27`,
  `$74`, `$76` named by their pictures only (the run never takes them).
- **xrom art** (logo, cover, font) and a bio check: Konami is already on xrom.
- **4611M**, the current TASVideos publication, does not sync in FCEUX (§1); the page uses 1575M.
