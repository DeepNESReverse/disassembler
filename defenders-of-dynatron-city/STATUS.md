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
  - 37 642 frames (BizHawk's 37 642 rows, nothing in front); rerecords 0; emulator 22020.
  - Its romChecksum `base64:amPI+/XldNwYC8qVB34gog==`: **this cartridge's PRG+CHR**.
  - The ROM it names: Defenders of Dynatron City (USA).
  - Converted from BizHawk 2.8 / NesHawk (`sheschardcore-dodc.bk2`, 37 642 rows; its header SHA1
    `5A979137…` is this PRG+CHR under a plain iNES header; TASVideos lists this file's SHA-1 `e500c60f…`)
    by `LEAD=0 node ~/disassembler/game-kit/bin/bk2-to-fm2.mjs <bk2> <rom> <fm2> --author ShesChardcore
    --tas 5035M`: **no empty frame in front** and no mends, 37 642 frames. The kit's default `LEAD=1`
    (Bart, Predator) desyncs this movie: the hero stays on C Street to frame 2 456 and the run ends on
    6th Ave with 2 streets cleared; FCEUX and the headless NES agree on that wrong game frame for frame,
    so sync.ts cannot see it — the first pass of this game went on with it, and the user saw the run
    was wrong. `src/experiments/mend-play.ts` (any fm2, `--off`, `--mend row:k`): with LEAD=0 the run
    clears C Street at 988 and the tenth street at 11 186 (`$07FA`), as the author's notes
    (tasvideos.org/7912S) tell; LEAD=2 parts at Auto Repair (1 996 instead of 1 972). The old movie is
    kept as `fceux/sheschardcore-defenders-of-dynatron-city.fm2.old`.

## 2. The capture

`capture.sh` (FCEUX 2.6, 2026-12-05, the mended movie): `fceux/movie_capture.play.txt`, frames
1..37 642 (the movie's length). The area `$80` goes through every street, the Mega Mall, the sewers,
the Proto Cola factory and Dr. Mayhem on 1st Ave (`capture-areas.ts 80`).

## 3. In step

`npm run sync -- --quiet --json out/sync.json`: **0 bad frames of 37 640**, the kit's default machine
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
- **The run** (the mended movie, `capture-areas.ts 80`): the ten streets in the order C St 788, 6th
  1 305, A 2 298, 4th 2 862, B 3 504, 5th 4 175, D 5 021, 3rd 7 360, 2nd 8 695, 1st 10 110 (`$07FA` = 10 at
  11 186), shops between them (Auto Repair, Hardware Express, Drugs, Toy Store), the blimp on C Street
  (13 039-13 500), the Mega Mall's three floors (13 870-18 080), the Sewer Plant and the nine sewers
  (18 336-27 087), the Monster Maker under 2nd Street (27 088-28 677), the factory's three floors
  (28 870-34 917) and Dr. Mayhem on 1st Ave (35 110-37 569), then the ending (area 1 at 37 570).
  Area 0 is DDC HQ's "URGENT MESSAGE" screens (11 395, 27 541), not a place. `$E1` is not a streets
  mask (unknown).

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

### The page's levels (src/maps.ts → out/levels/maps.json)

1. **Dynatron City** — the ten streets and avenues as one picture (src/city.ts), laid out by the city
   map's own "YOU ARE HERE" formula (`$A150`): street j on the line X = 8·x_j (A `$20`, B `$60`, C `$A0`,
   D `$E0`), its pixel s at Y = 8·`$B8` − s; avenue k on Y = 8·y_k (1ST `$B8`, 2ND `$98`, 3RD `$78`,
   4TH `$58`, 5TH `$38`, 6TH `$18`), its pixel t at X = 8·`$20` + t (5TH 8·`$60` + t). Nothing fitted:
   one map pixel is 8 of the game's. The streets are turned a quarter left (the 1ST AVE corner at the
   bottom) and drawn over the avenues. The gaps are the map's: no 5th Ave between A and B (MEGA MALL),
   no 2nd Ave between C and D (PROTO COLA), B and D Street end at 5th Ave.
2. **The Sewers** — the ten sewers joined the same way (the marker formula is the same there).
3. **City Map** — area 8.
4-23. The streets, avenues and the sewers under each, named by the game's messages `$1B-$2E`.
24-68. **The interiors** (45 areas), named by the sign over their door on the street pictures (the
   door columns of the exit lists): Mega Mall (`$0F`, doors on B St, C St, 5th Ave) and its inner floors
   `$14`, `$15` (no exit list leads there; numbered "Mega Mall 2/3"); the Proto Cola factory `$10-$13`
   (kind 1, marker C0,98 = the map's PROTO COLA; numbered 1-4); Gas Station, TV Station, Armand's
   Restaurant, Theater, Night Club, Motel (A St); Barber, "City" (the sign reads CITY), Hospital (B St);
   Police, DDC HQ, High School (C St); Drugs, Matt's Meats, Hardware Express, Sewer Plant (D St); Phone
   Co, Toy Store, Florist, Book Store (1st Ave); Comics, Sporting Goods, Public Library, Donuts (2nd
   Ave); Get It & Get Out, Supermarket, Health Club, Beauty Parlor (3rd Ave); Fire Station, Bank (4th);
   Harry's Diner, News Stand (5th); Auto Repair, Bus Station, Gas Station, Ed's Fruit, Get It & Get
   Out (6th). `$20` (A St, col `$14`) has no sign: "A Street building". Each level's card lists where its
   exits lead (`exits()` of area-exits.ts).

### The run on the maps (src/place.ts)

The level by `$80`; the screens that are no place (the menu 7, the City Map 8, DDC HQ's messages 0,
the cutscenes 1/44/78) stay on the place the run is on, as its cutscenes. game.json
`maps.spansPerVisit` (the kit's flag, added for this game): a span per visit, 42 of them over 31 levels
— the run comes back to C Street, 1st Ave, B Street, D Street, 6th Ave and the sewer under B Street.
The page needs the same from the kit's adapter (`ppuRun({ perVisit: true })`, player.js): without it the
adapter made one span per level from the take, from C Street's first frame to its last (0-13 500), and
played every place between the visits inside C Street's frame as its cutscenes — the user saw 6th Ave's
ED'S FRUIT in the camera over C Street's map. The
camera `$14:$13` moved to line 0's scroll; shown when more than half the field's tiles are the map's.
The hero: x `$0640:$0620`, y the middle of his OAM sprites (`hero-box.ts`: no RAM cell follows them).
take-pack: 26 966 of 37 642 frames shown on the maps.

### The check (src/check.ts → out/check.json, src/experiments/check-rows.ts)

Every frame in a place (`$80` of kind 0-2, rendering on), the PPU's field against the map at the
camera moved to the scroll the PPU drew with (place.ts' rule): **24 827 frames checked** (5 893 in
interiors, 13 521 in the sewers and the factory, 10 333 on the streets), **12 667 all equal**, 2 488
equal but for `$CC94`'s overlay (tiles `$5A $71 $4F $06` on rows 16-19 at the column ranges of
`$A5-$B0`, 22 or 44 tiles). The other 9 672 frames, by `check-rows.ts`: the sewers' water, row 23,
2-5 tiles animated (every sewer); the factory's machines, rows 7/17/21, 4-5 tiles (`$10-$12`); the
blimp drawn into C Street's background (13 346-13 500) and the Monster Maker into the sewer under 2nd
Street (28 521-28 677), rows 5-19; the first 1-12 frames after entering a place (14 691, 25 061,
26 071), the old place's nametables still on screen. No frame shows another map. Apart: the frames
drawn all black (fades) and the menu still in the nametables as `$80` turns (not shown on the maps).

## 5. Objects

32 slots, rows of 32 from `$0300`: `$0600` kind in its low 5 bits (bit 7 on screen), `$03C0` area,
`$0640:$0620` x, `$0660`+`$06A0` the drawer's anchor y, `$03E0` graphics set, `$06C0`/`$06E0` animation
and frame. Slot 0 is the hero; slot 16+k holds slot k's shot, kind + `$10` (`$D156`). Handlers at
`$E681/$E6A1` + kind (`$A225`); the drawer bank 3 `$BCC6-$BE95`, walking `$03A0`.

- **The one spawn list**: 40 entries in bank 8, tables `$993B` slot / `$9964` area / `$998C` kind /
  `$99B4` animation / `$99D8` x high XOR 1 / `$9A00` x low / `$9A28` y / `$9A50` cleared bit, read by
  `$98C2` for the sewers and Proto Cola Factory 1-3; **40 of 40 made by the game as listed**
  (`placed-check.ts`, the forced load at the run's C Street → 6th Ave exit, frame 1 305).
- **The streets have no list**: `$9436` makes robots at random at the screen's edge, kinds from
  `$9586,[$07FA]` and `$9590` (`$07FA` = streets cleared, `INC` at `$94D6`).
- **The bosses** are put by their places' own code: kind `$18` (a fixed target slot) for the blimp
  (`$C2F2`), the Mutant Monster Maker (`$9801`), the mall boss's room and Factory 3 — the blimp and the
  Monster Maker themselves are background tiles (§4's check); the mall boss `$05`; the clones (list
  kinds `$03`/`$0D`/`$02`, sets `$10`/`$25`/`$00`); Dr. Mayhem `$0C` (set `$11`).
- **The heroes**: menu `$E7` → kind `$D777`: 0 Toolbox, 1 Buzzsaw Girl (on her saw), 2 Monkey Kid,
  3 Jet Headstrong (never picked by the run: unproven), 4 Radium Dog, 5 Ms. Megawatt — the run's `$E7`
  against the author's notes (Megawatt on the streets and at the sewer birds, Toolbox at the blimp
  13 238 and the Robosaurs, Buzzsaw at the mall boss 17 352, Radium Dog at Mayhem 35 449). The names
  as the opening screen writes them (Monkey Kid is not on it).
- `$B8/$B9` (the loader's fourth pointer) is a per-column map into `$0100-$011F`, not objects.
- Files: `objects-table.ts` → kinds.json, 35 kinds pictured from the run (735 objects made; `$01`,
  `$19` have no picture) and kinds/*.png; `objects.ts` → objects.json (40 listed, 2 by a place's code,
  89 met by the run, 31 areas, 37 kinds); `kinds-public.ts` for xrom; the page's "objects" layer.
- Unproven: `$E7` = 3 Jet Headstrong; the `$18` picture (the slot's own frame on C Street); the menu
  icon `$0F`; the `$B8` column values.

## 6. Hacks: the known codes first, then ours

- **Gathered** (`fceux/KNOWN-CODES.md`): GameHacking.org's "Defenders of Dynatron City (USA)" (CRC32
  `A725B2D3` = our PRG+CHR; read in the app's browser pane, scripts get 403): 3 Genie, 5 RAM codes.
  TASVideos has no resource page (404); TCRF and Data Crystal answer with a bot check (not read); no
  Galoob book found.
- **Measured** (`src/experiments/known-codes.ts`, the mended run): Ugetab's SZUXEGSA (`$AC38`
  `STA $EB` → LDA): the factory's hits from 31 150 leave HEALTH `$59` (without `$35`); SZUIISVK (`$D535`
  `DEC $07FF` → LDA): from 7 600 the clock stays 10:59 (without 9:63 by 11 200); Hedstrom's XTUIISVK
  works differently (NOP + `ISC $6007,X`: the minutes drop every 32 frames, then FF:F9 forever,
  cartridge RAM written — not offered); `07FF:99` / `07FE:99` (Rune) stop the clock / show 99;
  `0702:FF` (Ugetab) CASH 1275.00 (the run's 20.00 = `$0702` × 5, `$AB5A`); `00E7:??` changes only the
  status portrait and blocks the menu's switch (not offered); `00E1:??` nothing seen (not offered).
- **The cells**: HEALTH `$EB` (others `$EC-$EE`, swapped by `$D310`, max `$C48B`), damage `$5D` from
  `$AD6B`; at 0 `$AA81` (bank 13) puts the hero down, then the menu takes him (`$D3F7` → `$D464`,
  `$8173`); POWER `$9C` (FF = no gauge; cost `$D37E`, refill `$D3B6`); the clock `$07FE:$07FF` every 32
  frames (`$D4C9`), time up (`$D51A`) zeroes HEALTH and POWER; a street robot hit standing sums the
  damage in `$0540,Y` (`$B18A`) and at `$B1E0[$07FA]` (3…8 by streets cleared) is knocked down
  (`$AF85`), hit again on the ground destroyed (`$AE22`); the clones count hits to 35/25/30 (`$ADA4`,
  `$AE5A`, `$B069`); a new game's first scene `$07F6`=`$86`, rows `$B40E…$B478`.
- **Ours** (`our-codes.ts`, `one-hit.ts`, `street-select.ts`): no capture EEEZXXUT EAESAKUT (`$AA82`,
  `$D408` `LDA $EB` → `LDA $80`): HEALTH put to 4 on 31 150, emptied on 31 205, Buzzsaw Girl plays on
  (the game swaps her on 31 206); infinite power VNEXTVNN VNXZGVNN GXOIALSA: the Mega Mall's powers from
  17 600 leave FE (without AE); one hit ZEXULPET UUXUGPOU GKEZSYAX ZXEZVYPY VXEZNYOU (`$B1AB/$B1AC` →
  `$BB02`, `$AF85` `JSR $B171` → `JMP $AE22`): 1st Ave's robot destroyed by the hit on 10 514 (without:
  knocked down, finished 10 623) — the first version (the first two codes alone) changed nothing, the
  knock-down still came first; clones PEXZSILZ PASXUVPP PAVUZETP (`$ADA5/$AE5B/$B06A` → 1): the
  factory's first clone falls at 29 080 (without: 10 hits by 29 344); street select, 9 codes (`$B414`,
  `$B3FC`): each other street starts a new game, hero at x 614.
- **Compares** (`addr-reads.ts`, frames 1-37 641): every banked code's byte only in its own bank (9, or
  13 for `$AA82`); `$D390`, `$D408`, `$D535` fixed.
- **cheats.json** (`src/cheats.ts`): 18 cheats, every Genie code in `fceux/GAME-GENIE.md`. **Clips**
  (`src/hacks.ts` → `~/xrom/public/hacks/defenders-of-dynatron-city`): health, no-capture, power,
  one-hit, clones, time (3 rows), money; street select as 9 stills. No-capture, time and money set
  their scenes through RAM or buttons (their captions say so). Not done: speed and jump (the hero moves
  through the shared object routines `$D0F5/$D105`).

## 7. On the local xrom (uncommitted there until /deploy-queue)

`finish.mjs` (again after the mend, `--force`): public (cart.bin.gz: 102 of 128 CHR banks, no PRG;
take.pack.gz 417 KB), repack (97 pictures with a palette, 877 → 475 KB), previews (the run from frame
1 300 on 6th Ave; maps.webp the
whole city, game.json `finish.previews.mapsCard`; objects.webp), art by `src/art.py` (the logo off the
title screen without the TAS, `shots.ts` frame 1 620; Ms. Megawatt as the hero; the run's 6th Ave at
frame 1 450 the cover;
og.png), tile, VGMaps (68 maps + `posts/vgmaps/xrom-maps-defenders-of-dynatron-city.zip`), games.ts
(1992, Lucasfilm Games: the opening screen reads "Published by JVC Musical Industries, Inc. / Designed
and developed by Lucasfilm Games / © and TM LucasArts 1991"), es/ru blurbs, RELEASES, the bio of
Lucasfilm Games (`bios.ts`, one source, `checked: false`) and its logo off the power-on card
(`public/art/studios/lucasfilm-games.png`), build, seo-check (0 errors; 2 warnings: the run and
objects titles are 72 and 83 characters). The Run chapter opens on C Street (player.js: `?view=run`
→ `#level=` of the run's first span). Checked on :4100: the game page, Run (plays), Maps, Hacks,
Objects; no console errors.

## 8. What this run cost (/game-v2, 2026-12-05)

From this session's transcript and its subagents' (turns = model calls, context = tokens read per call),
the mend of the TAS and its redo included:

| Part | Turns | Mean / peak context | Tokens read | Output |
|---|---|---|---|---|
| Main session (link → xrom, then the mend) | 292 | 269k / 446k | 78.8 M | 170k |
| Subagent: street format, decoder | 71 | 141k / 212k | 10.0 M | 58k |
| Subagent: city, exits, city map | 95 | 177k / 275k | 16.8 M | 65k |
| Subagent: objects (twice) | 167 | 221k / 337k | 36.9 M | 120k |
| Subagent: hacks (twice) | 205 | 230k / 376k | 47.3 M | 136k |
| Subagent: mend the TAS | 19 | 87k / 101k | 1.7 M | 13k |
| Subagents: the Lucasfilm Games bio, a page read | 4 | | 0.0 M | 8k |
| **All** | **853** | | **191.6 M** | **573k** |

About $54-61 at COST.md's ratio ($0.28-0.32 per million read). Model time ~2.2 h (calls less than 10
min apart); wall clock 3.9 h from the link, the user's answers included. Before the mend (the first
pass on the desynced movie): 700 turns, 141 M, ~$40-45 — the wrong lead frame cost ~50 M tokens
(~$15): a recapture, the run packed again, objects and hacks redone. Against COST.md's /game runs
($27-103, 295-825 turns) it sits by Total Recall ($56); Sky Shark (maps only, no TAS) was 355 turns,
92.7 M, ~$27-30. No /compact was done; the main session's peak rose to 446k with the redo.
