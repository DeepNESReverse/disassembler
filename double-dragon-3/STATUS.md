# Double Dragon III: The Sacred Stones (USA) — what is known, and the experiment behind each claim

Cartridge: `Double Dragon III - The Sacred Stones (USA)`, Technos Japan 1990 (Acclaim, 1991), mapper 4
(MMC3), 128 KB PRG, 128 KB CHR-ROM, read in place from `~/roms/dendy/nes` (`src/rom.ts`, `DD3_ROM=` to
change it; never copied here). The speedrun is Xipo's TAS, TASVideos publication 3409M ("1 player",
10:03.77, FCEUX 2.2.3, 36 286 frames, 69 166 rerecords): the five missions (America, China, Japan,
Italy, Egypt), Chin and Ranzou won over on the way and played, the woman on the throne beaten. It is used only for
where a player goes.

## 1. The cartridge is the TAS's

- `~/roms/dendy/nes/Double Dragon III - The Sacred Stones (USA).nes`: 262 160 bytes, NES 2.0 header
  `4E 45 53 1A 08 10 40 08 00 00 00 00 00 00 00 01` (mapper 4, 8 × 16 KB PRG, 16 × 8 KB CHR,
  horizontal mirroring bit 0, default expansion device 1 = standard pads). SHA-1 of the file
  `c4eb74e7364e8baf70ed7370ea4bae5ac2eaeaa6`, MD5 `dcfd9a784b0ecb993dc2fa3b57353669`; of PRG+CHR:
  SHA-1 `15a70240cb7d6d029e67e6aa6c66f5987da68101`, MD5 `bc5f135b34f7fcf06c4eaf72970f654b`, CRC32
  `50FD0CC6` (GameHacking.org's for "(USA)", `fceux/KNOWN-CODES.md`).
- **The TAS is this cartridge's.** The movie's `romChecksum` (`base64:vF8TWzT3/PBsTq9ylw9lSw==`, the MD5
  FCEUX took of the PRG+CHR it ran) is `bc5f135b34f7fcf06c4eaf72970f654b`: the same. TASVideos lists the
  game version as `Double Dragon III - The Sacred Stones (U) [!]`.
- FCEUX gets the same PRG+CHR behind a plain iNES 1 header (`4E 45 53 1A 08 10 40 00` and zeros),
  written outside every repo as `~/roms/tas/Double Dragon III - The Sacred Stones (USA) (iNES).nes`
  (MD5 of the file `a5484da6feadc9c8fdb2b1a8edf97ee2`; the library's file is not changed).

### The movie

`fceux/xipo-double-dragon-3.fm2` (the zip's `xipov4-doubledragon3.fm2`, FM2 version 3, `emuVersion
22020`, `NewPPU 0`, `fourscore 0`, ports 0 and 1 pads), 36 286 frames, 12 064 with a button held on
pad 1. No row has a command (no reset: frame 1 is the power-on). Pad 2 is never pressed. The author:
Xipo (his 4th version; it obsoletes publication 1156M, 10:10.23), published 2017-05-28.

## 2. FCEUX plays the movie to the end

`capture.sh` (FCEUX 2.6.6, 2026-11-22, unattended, mute, its own settings): all 36 286 frames in under
two minutes; the last `f` line is 36 286; 17 897 frames lagged — the game runs at 30 Hz, a frame of
logic then a frame of nothing, as Double Dragon II does. The capture is 62 MB
(`fceux/movie_capture.play.txt`, gitignored).

- **The area cell is `$F3`, the mission cell `$F4`** (`src/experiments/capture-rare-cells.ts 14 1`: the
  two cells that only step up, `$F3` 0 to `$0E` once each, `$F4` 0 to 4 once each, `$F4` stepping on
  the frames `$F3` does at 3, 5, 8 and 10). GameHacking.org calls `$F3` "Weird Level Modifier" and `$B5`
  "Stage On Map Modifier" (Rune). Each step and what the run shows there (`src/experiments/run-stills.ts`,
  `EVERY=1500`: `runs/stills/`):

  | `$F3` | from movie frame | `$F4` | mission | stills |
  | --- | --- | --- | --- | --- |
  | 0 | 1 068 (play starts) | 0 | 1 America | the dojo, Billy and a man on the floor |
  | 1 | 2 576 | 0 | 1 America | a city street, then a building climbed up to a rooftop |
  | 2 | 5 151 | 0 | 1 America | a warehouse with purple crates, the boss; "the first stone is in China" |
  | 3 | 7 571 | 1 | 2 China | a forest of red trees, then the Great Wall and mountains |
  | 4 | 9 813 | 1 | 2 China | a room with a fireplace: Chin fought, then "allow me to join you" |
  | 5 | 13 789 | 2 | 3 Japan | a white wall under bamboo |
  | 6 | 15 446 | 2 | 3 Japan | a house's front |
  | 7 | 16 769 | 2 | 3 Japan | a hall of sliding doors: Ranzou, "Hiruko … the third stone" |
  | 8 | 20 138 | 3 | 4 Italy | the Colosseum's walls, rooftops |
  | 9 | 21 927 | 3 | 4 Italy | a hall of statues |
  | 10 | 24 197 | 4 | 5 Egypt | the desert, the sphinx and pyramid |
  | 11 | 26 497 | 4 | 5 Egypt | inside the pyramid, climbing over spikes |
  | 12 | 28 132 | 4 | 5 Egypt | a room with torches: "they will open the door" |
  | 13 | 30 947 | 4 | 5 Egypt | a hall with two golden statues; Hiruko's "I lied to you" |
  | 14 | 33 438 | 4 | 5 Egypt | the purple throne room, the woman on the throne |

- **The player's character is `$74`** (GameHacking.org: Rune's "P1 Character Modifier"): 0 on the
  first frame of play (1 068), 3 from 14 104, 2 on 24 323, then 3, 2, 3 (the switches of §7); the status
  bar's name reads BILLY, CHIN and RANZOU on those frames (stills 1 500, 15 000, 26 616).

## 3. The run in step on the headless NES (`src/run.ts`, `src/sync.ts`, `src/machine.ts`)

Double Dragon II's `src/machine.ts` (itself Battletoads & Double Dragon's: TMNT III's FCEUX power-on and
dot clock, the MMC3 clocked at FCEUX's dots, the DMC stalls, sprite 0 as FCEUX's old PPU draws it, the
open bus) was taken as it is.

- `sync.ts --off 0 --at240` over the whole movie (2026-11-22, `runs/sync.txt`): 231 of 36 284 frames
  differ, each by one cell, and never two frames in a row: the next frame agrees again. The cells are the
  game's scratch bytes (`$19-$2F`, 150 times), `$A2` (13: the bank-select shadow the bank switch
  `$FF1B` writes), `$06D8` (8: the bank switch's busy flag), `$30`/`$3B` (6 each) and, once or a few
  times, object slots' work bytes (`$03E1-$03E8`, `$0490-$05FA`, …). So the area changes of §2 fall on
  the same frames.
- So `new Run(); run.to(f)` is the game as FCEUX had it after movie frame f, and every later experiment,
  still and clip starts from a frame of the run.

## 4. Where an area lies in the cartridge (`src/level.ts`)

Found by following the field's nametable writes back to the ROM (`src/vram-origins.ts 2760 2800`: the
NMI copies a buffer at `$0500` to `$2007` with the unrolled code at `$C663-$C73C`; `src/who-writes.ts
2783 2785 500 540`: a column of 24 tiles is put there at `$C236` from PRG banks 0-1, its attributes at
`$C2BC`), then reading the code that does it (`src/dis.ts`). It is Double Dragon II's engine with other
addresses and an 8-byte screen record:

- **The ring.** Horizontal mirroring in play (the capture's `$A000` writes, `runs/mirr2.py`: 1 all the
  time but 12 stints of about 30 frames with 0, the PLAYER SELECT screens and dialogues of §7): the field
  is a ring 256 px wide and two nametables (`$2000`, `$2800`) tall.
- **The camera.** x `$8B:$8C` (`src/experiments/camera-cells.ts 2700 4500`: the only cell equal to the
  PPU's x at line 100 on 1 768 of 1 800 frames; its high byte steps 0-2 on America's street); y `$8D`
  counts **up** (0 at an area's floor): the field's line 0 shows the plane's y = 240 − `$8D`
  (`src/experiments/scroll-trace.ts 4200 4400 40 0 8d 91`: the climb up the building, `$8D` 13 → C0,
  the plane y 221 → 48; and area 10 starting high, `$8D` = `$6F` at plane y 129). `$91` is the builder's
  own copy, kept to whole tile rows. The sprites' camera is `$87:$88`, `$89:$8A` (`$DE8D`, `$DED8`).
- **The screen list** (`$C828`-`$C8AA`): page row = map y / 240 (`$C876` divides by `$F0`), page = row × 4
  + the camera's x high byte; `$C8AB + 2 × area` points at the area's list (bytes from `$C8C9`), one
  screen number a 256 × 240 page, four a row, row 0 the bottom:

  | area | list | | area | list |
  | --- | --- | --- | --- | --- |
  | 0 | 01 | | 8 | 1B 1B 1C 1D / 18 19 1A |
  | 1 | 03 04 05 00 / 00 00 07 08 | | 9 | 1F 20 |
  | 2 | 0A 0B 00 00 | | 10 | 24 25 27 28 / 22 23 26 26 |
  | 3 | 14 15 16 | | 11 | 2A 2B 00 00 / 2B 2C |
  | 4 | 21 | | 12 | 2D |
  | 5 | 0C 0D | | 13 | 2F |
  | 6 | 0F 10 | | 14 | 31 31 |
  | 7 | 12 13 | | | |

- **The second look** (`$C8FB`-`$C90B`): if `$35` has bit 3 and the byte at `$C92A + n` is not 0
  (screens 1, 5, 8, `$0D`, `$10`, `$16`, `$28`, `$2D`, `$2F`), the screen drawn is n + 1. `$35` bit 3 is
  set eleven times in the run, for 18-389 frames each near an area's end (`capture-rare-cells.ts 400 1`:
  `$35` = 08 on frames 2 541, 4 052, 5 076, 9 778, 15 409, 16 670, 21 882, 26 462, 30 541, 33 281, 33 397).
- **The screen record** (`$C910`: 8 bytes at `$C966 + 8 n`): 0-1 the row table, 2-3 the attribute table,
  4 (not read by the builder), 5-6 the two 2 KB background CHR banks (R0/R1 through `$04EE/$04EF`,
  `$C1A6`-`$C1B8` → `$FED7`; PPUCTRL `$08`: the background at `$0000`, the sprites at `$1000`), 7 the
  PRG bank pair the tables lie in (`$FF1B`: R7 = 2n + 1 at `$A000`, R6 = 2n at `$8000`). Every area's
  screen has byte 7 = 0 or 1; the records past `$31` have 6 (a packed stream, as in Double Dragon II:
  `src/special.ts`, not used by the areas).
- **Rows top down.** The row table's pointer r is the page's tile row r (`src/experiments/row-order.ts`
  on 15 frames, one an area: the nametable against the decoded area agrees 706-720 of 720 under "top
  down" on 14; frame 25 000 is a fade, rendering off). A row is 32 tile bytes; screens share rows.

## 5. The maps against the game, every 10th frame of the TAS (`src/check.ts 10`, `TAG=1`)

On every 10th frame in play from frame 700, every field line is sampled at two points of each tile
(x + 1, x + 6), and the nametable's tile and attribute quarter there are compared with the area's (the
second look when `$35` has bit 3), 2026-11-22 (`runs/check-10.txt`):

| area | frames | points | tiles differ | quarters differ | at the ring's edges |
| --- | --- | --- | --- | --- | --- |
| 0 | 181 | 1 528 560 | 4 112 | 0 | 3 972 |
| 1 | 255 | 2 906 773 | 6 272 | 56 | 14 699 |
| 2 | 237 | 2 706 691 | 1 120 | 0 | 11 613 |
| 3 | 223 | 2 469 242 | 10 616 | 16 | 24 314 |
| 4 | 391 | 4 530 120 | 26 688 | 1 120 | 12 020 |
| 5 | 154 | 1 645 711 | 1 952 | 0 | 5 787 |
| 6 | 126 | 1 435 920 | 6 720 | 0 | 3 882 |
| 7 | 330 | 3 807 311 | 18 480 | 0 | 20 082 |
| 8 | 176 | 1 933 190 | 2 560 | 688 | 6 201 |
| 9 | 221 | 2 522 510 | 0 | 0 | 17 490 |
| 10 | 212 | 2 326 422 | 1 232 | 0 | 11 964 |
| 11 | 162 | 1 862 836 | 0 | 336 | 8 636 |
| 12 | 280 | 3 242 400 | 31 168 | 0 | 16 316 |
| 13 | 247 | 2 860 260 | 2 688 | 0 | 14 820 |
| 14 | 279 | 3 184 500 | 21 984 | 0 | 16 500 |

- **The edges**: the column or row the camera has just uncovered is written a frame or two after it
  shows; counted apart (within 16 px of the left/right, 8 lines of the top/bottom).
- **The rest, tagged** (`TAG=1`, `runs/check-10-tag.txt`: every nametable write followed back to the ROM
  by `src/taint.ts`): every interior tile difference but area 3's and 12's few come from PRG
  `$1B600-$1BBFF` (bank 13 at `$A000`): background patches drawn over the map — the dojo's door (area
  0), the fire in Chin's room (4: 26 688), Ranzou's hall (7), the room of torches (12), the throne room
  (14). Area 3's (from PRG `$00B00-$03100`, banks 0-1: the map's own rows) fall on its first and last
  frames (7 570, 9 780-9 810), when the nametable still or already holds the next area's columns; area
  12's 896 from banks 3 (`$06800`, `$07500`) likewise on its first frames (28 160-28 220). They are
  not decoded (debt).
- The quarters (areas 1, 4, 8, 11) are not tagged (debt).
- `matching` (seen.ts): the frames counted are those where more than half the field is the map.

## 6. The page's maps (`src/seen.ts`, `src/maps.ts`, `src/take-pack.ts`, `src/play/`)

- **The field** is lines 0-192: the status bar's split is at line 193 (`src/experiments/camera-at.ts
  1500 3000`: the plane's y steps by one a line down to 192, then jumps).
- **What the run shows** (`seen.ts`, `out/levels/seen.json`): on every in-play frame (the split there,
  more than half of the field the map's), each tile under the field is marked. Areas 2, 5, 7, 9, 11 and
  14 are not shown whole (area 7 only columns 13-47 of 64, area 14 one page of its two).
- **One map a mission** (`maps.ts`), its areas left to right, bottoms aligned: 1 America (areas 0-2),
  2 China (3, 4), 3 Japan (5-7), 4 Italy (8, 9), 5 Egypt (10-14). Drawn whole: every page of a list the
  run shows a tile of (the filler pages, screen 0 where the camera never goes in areas 1, 2 and 11, are
  left out), down to the field's bottom (the bottom page row's rows 24-29 lie under the status bar);
  what the run does not show is dimmed to a third.
- **The run** (`take-pack.ts`): 33 869 of 36 286 frames lie on the maps (America 6 226, China 6 055,
  Japan 6 018, Italy 3 891, Egypt 11 679). The player's route: x `$B7:$C1`, the feet's map y = the map's
  height + 1 − (depth `$CB:$D5` + height `$DF:$E9`): `src/experiments/feet-fit.ts` (the lowest sprite
  the drawer wrote for slot 0 against those cells, every 61st frame) gives + 1 on 312 frames, + 2 on 63,
  + 3 on 9, the rest scattered (jumps, throws).
- Page on port 4375 (`.claude/launch.json` "maps-double-dragon-3", started by hand: the preview servers
  were all taken); checked in the browser: the dojo's frame and the climb to the roof lie on the map
  without a seam, the route at the feet.

## 7. The characters, the enemies and the things (`src/experiments/births.ts`, `src/objects-table.ts` → `out/levels/kinds.json`)

- **Slots**: ten, arrays at `$3C + slot` (flags, bit 7 alive), `$74 + slot` (the kind), `$B7/$C1 + slot`
  (x), `$CB/$D5 + slot` (depth), `$DF/$E9 + slot` (height), `$045D + slot` (energy). The sprite drawer
  (`$DD16`-`$DEF7`) draws the slot in `$1A`: `$DE68 LDY $1A; ADC $00B7,Y`, then depth + height at `$DEA0`.
  Slot 0 is the player, 1 player 2 (never in this one-player run), 2-3 the enemies, 4-7 and 9 what they
  carry and throw, 8 the player's blow (kind 0, born 1 937 times, 1 819 of them at `$A8DC`, never drawn).
  GameHacking.org's cells agree: `$74/$75` the players' characters, `$76/$77` the enemies (BigBossman's
  "Enemy Modifier"), `$045D/$045E` the players' energy, `$045F/$0460` the enemies' (Phil The Hammer).
- **The characters** (`$74`): the status bar's name is read from the table `BILLY   JIMMY   RANZOU  CHIN
  HIRUKO  ` at bank 8 `$9B98` with `$74 × 8` (the ROM's own text): 0 Billy, 1 Jimmy, 2 Ranzou, 3 Chin, 4
  Hiruko. Per character: `$04D3 + c` its state ($80 can be picked, $81 playing, 0 not yet), `$04D8 + c`
  its energy kept (84, 84, 74, 100 on frame 1 241), `$06DF + c` its special weapon's count (5, 5, 20, 5).
  In the run (`capture-rare-cells.ts 30 1`): Chin's `$04D6` becomes $80 on frame 13 858 (China's end,
  his "please allow me to join you"), Ranzou's `$04D5` on 20 207 (Japan's end, "may I join you?");
  Ranzou's goes to 0 on 27 906, when his energy falls 74 → 0 at once inside the pyramid (§2's area 11).
- **The switch** (`$E409`, every frame in play): a new Select (`$97` bit `$20`) opens the PLAYER SELECT
  screen (`$E423`-`$E462`: `$35` bit 7, the vertical mirroring stints of §4); its loop (`$E595`-`$E5B0`)
  waits for the choice, then `$E5B6`: `$74` = the chosen one, `$045D` = its kept energy `$04D8 + c`,
  `$04D3 + c` = $81. The run does it on frames 14 078-14 104 (`$74` 0 → 3: Select on 14 078, A on
  14 103) and six more times (`$74` 3 → 0 on 15 281, → 3 on 16 142, → 2 on 24 323, → 3, → 2, → 3 on 27 949). The screen (`run-stills.ts 14101`, `24320`) lists each character who can
  be picked with P (energy) and W (weapon count), his weapon and BARE HANDS, and a box with the stones:
  one green stone on 14 101 (in Japan), three (green, red, blue) on 24 320 (in Egypt), Hiruko's face
  beside them on the latter (below).
- **The weapons**: the names are a table at bank 8 `$9DD5` (pointers at `$9DBF`): BARE HANDS, IRON CLAW,
  NUNCHUKS, ARMY KNIFE, BOTTLE, SHURIKEN, KNIFE, HAND SPEAR, SAI, NINJA BLADE. Billy's and Jimmy's own
  is the nunchuks, Chin's the iron claw, Ranzou's the shuriken (and the ninja blade for bare hands): the
  select screen says so. The run spends Billy's on frames 6 013-6 500 (`$06DF` 5 → 0) and Chin's on
  18 020-18 601 (`$06E2` 5 → 0).
- **No shop.** The words SHOP, BUY, MONEY, PRICE, ITEM are nowhere in the PRG (the game's text is ASCII:
  the dialogue and the names above are found that way); the run meets no shop. The weapons the enemies
  carry are taken from them, not bought.
- **The scripts** (bank 12-13): `$A106 + 2 × area` (bank 13) → a table of step records; `$F5` the step,
  `$F6` its command (the record's byte 0, `$972E`), run through `$89A6` → handlers at `$89C1` (init
  handlers `$9758`/`$978C`). A wave (command 2): `$F7` = byte 2 how many, each sent at `$8C8F` into a free
  enemy slot with the kind byte 1 (`$8C99 STA $76,X`); command 9 sets both enemy slots' kind at once
  (`$97BE`). Every birth of the run (`births.ts` → `runs/births.txt`, 2 205 births; `runs/births-summary.txt`
  by slot, kind and area) carries the record's kind; the weapon they carry is born with them in slot 4
  (`$9A96`).
- **The kinds** (`objects-table.ts`; pictures from the drawer's own sprites, the frame with the most of
  them): 19 rows drawn. Enemies `$05`, `$06`, `$0B`, `$0C` (America, China), `$0A`, `$0D` (ninjas, Japan
  and Egypt), `$0F` (Italy, Egypt), `$1A` (mummies, the throne room); the bosses: `$07` America (area
  2), `$09` Chin (area 4), `$08` Ranzou (area 7), `$0E` Italy (area 9), `$19` the woman on the throne
  (area 14, never born as such: the slot turns into her); `$04` Hiruko (white hair, 7 times); `$15` a
  prop with a look per area — Brett on the dojo's floor (area 0, born by the dialogue's command `$18`)
  and spikes out of the floor (area 6, command `$0D`) —, keyed by area; things `$12` knife, `$13` bottle,
  `$18` sai (by look). Kinds `$10`, `$11`, `$14`, `$16`, `$17` in slots 4-9 and `$14` in slot 0 (`$74` = `$14` on the title, frame 772) are never drawn by the slot drawer in the run and left out (debt).
- **The Sacred Stones are bits 5-7 of `$04D2`** (`ram-readers.ts 700 36285 4d2 4d2` → `runs/readers-4d2.txt`:
  three places read it). On the PLAYER SELECT screen `$E4E4`-`$E505` shifts `$04D2` right five times
  into `$B3`: bit c set and `$04D3 + c` bit 7 → character c's card is drawn (`$E919`; 0 Billy … 4 Hiruko);
  what is left in `$B3`, bits 5-7, goes on to `$EB40`, which draws the box. The game sets it at an area's
  end in bank 13: `$BCB4` (leaving China, `$F3` = 5) `ORA #$28` — Chin's card and the first stone — and
  `$04D6` = $80; `$BCD0` (leaving Japan, `$F3` = 8) `ORA #$D4` — Ranzou's and Hiruko's cards and the
  second and third stones — and `$04D5`, `$04D7` = $80 (`who-writes`: `$04D2` = $29 on frame 13 858, $FD on
  20 207). The screen agrees: one stone on frame 14 101 (`$04D2` = $29), three on 24 320 ($FD); Hiruko's
  is the face in the stones' box there. Retrocheats' "Have All Characters Unlocked" writes $FD there
  from the start (`SNULUKYE`, `$BCB3`): its clip's select screen shows the three stones on the street.
  `$F1BC` (a new game) keeps bits 2-7 and sets Billy's (and Jimmy's with two players).

## 8. Hacks (`src/hack-sets.ts` → `src/cheats.ts` → `cheats.json`, `fceux/GAME-GENIE.md`, `src/hacks.ts`)

- **The known codes** (`fceux/KNOWN-CODES.md`): GameHacking.org's USA page (62 entries + the 4 of "Start
  on Level"), read in the app's browser pane. `src/known-codes.ts` decodes all 64 Game Genie codes:
  every 8-letter one's compare byte is in its bank (none in no bank); Rune's "EEEEEE" is a 6-letter code
  at `$8888` (no compare, every bank) and not taken.
- **Measured on the run** (`src/experiments/hack-try.ts`, 2026-11-22, `runs/hack-try-*.txt`):

  | set | codes | by | measure: the game / with it |
  | --- | --- | --- | --- |
  | invincible | PAXEAENY | MasterGrand | Billy standing still among the street's enemies, frames 2 750-3 500, the lowest `$045D`: 55 / 84 |
  | health255 | NNEPXGGS | drgonzo7 | `$04D8 $04D9 $045D` on frame 1 300: 54 54 54 / FF FF FF |
  | weapons99 | LVOPKGIA | gedowski | `$06DF-$06E2` on 1 300: 05 05 14 05 / 63 63 14 63 (Ranzou's stays 20) |
  | specials | AAELIGPA GZXUPUVS | Galoob | Billy's nunchuks `$06DF` on 6 600 after the run's five throws: 0 / 5 |
  | enemiesDie | OXKZVIEU SXNLOPSP VXKZNIGA | nolberto82 | Billy standing still, 2 700-3 700: enemies gone 0 / 8 |
  | allCharacters | 7 codes | Retrocheats | `$04D3-$04D6` on 1 300: 81 00 00 00 / 81 80 80 80 |
  | debug | YEVNPTGT | nolberto82 | in the pause, Start held, A on 3 006: `$F3` on 3 600 1 / 2; with B: `$04D4-$04D6` 00 00 00 / 80 80 80 |
  | china, japan, italy, egypt | 2 codes each | hybrid | `$F3` on 2 400: 0 / 3, 5, 8, 10 (`$F4` stays 0) |
  | area1-14 (not 3, 5, 8, 10) | 1 code each | ours | `$F3` on 2 400: 0 / the area |
  | clawForever | RAM `$06E2` = 5 | ours | Chin's claws `$06E2` on 18 700 after the run's five throws: 0 / 4 in RAM, every read answered 5 (each throw writes 5 − 1) |

- **The debug keys** (`$F6DF`-`$F74E`): the developers left a routine that, when the cartridge's header
  byte `$FFF6` has bit 7 (it is 0 here) and `$06FF` = `$46`, takes the new presses with Start held: A
  ends the area (`$34` bit 0, if `$F3` < `$0E`), B makes every character pickable (`$04D3-$04D6` = $80),
  Up and Down empty enemy slots 2 and 3 (`$3E`, `$3F` = 0), Left fills the players' energy (`$64`), Right
  empties it. `$E41B`-`$E41F` calls it only while `$35` has bit 7 — the pause (`pc-hits.ts 2995 3040`
  with Start held from frame 3 000: `$35` = 80 from 3 002, the game paused). In the run it is never
  called (`pc-hits.ts 1000 36285 F6DF`: no hit: the TAS never pauses). nolberto82's code turns `$F6E8
  BPL $F74E` into a branch to `$F6F1`, past both checks: measured above (A and B, with that code alone).
- **The compare bytes over the whole run** (`hack-try.ts`, `reads`: every CPU read of each code's
  address at `$8000-$BFFF` over 36 285 frames, `runs/hack-try-reads.txt`): no read of another bank has
  the code's compare byte — `$8028` `FF` in bank 4 only (banks 2, 12, 8, 0 read `3B/B1/10/47`); `$9C82`
  `54` and `$9C94` `05` in bank 12 only; `$B405` `01` never read in bank 4 (banks 9, 5, 13, 1, 11, 3 read
  other bytes) and `$B329` `DE` in bank 5 only; `$ADC6` `B0` and `$B9F1` `95` in bank 9 only, `$ADC7` `04`
  never read in bank 9; Retrocheats' `$BCB2-$BCBA` in bank 13 only (other banks read other bytes).
- **The start** (`$E25D`-`$E332`): `$E266`/`$E268` clear `$F3` and `$F4`, then `$E327 LDA #$00; STA $F3`
  — `$E328` is the first area. hybrid's codes put 3, 5, 8, 10 there (China's, Japan's, Italy's,
  Egypt's first areas, §2) and their mission index in `$F690`: the area-0 entry of a table by area
  (`$F61B LDA $F690,X`, X = `$F3`) that sets `$B5` (GameHacking.org's "Stage On Map Modifier"), not
  `$F4`. Ours put any other area there with the one code.
- **The weapons' cells**: the counts are `$06DF + character` with Chin at `$06E2` (the run's Chin spends
  `$06E2`); Phil The Hammer's "Infinite Iron Claws For Chen" holds `$06E3`, a cell the run never writes
  (`capture-rare-cells.ts 30 1`: not listed) — it does not match this cartridge; ours holds `$06E2`.
- **Clips** (`src/hacks.ts` → `~/xrom/public/hacks/double-dragon-3`): invincible (Billy standing still on
  the street), special weapons (the run's nunchuks in the warehouse), enemies dying (Billy standing
  still), every character (Select on the street: the PLAYER SELECT screen), the debug keys (pause, Start
  + A, the warehouse comes), Chin's claw (the run's Chin in Japan); stills of the 14 area starts.

## 9. On the local xrom

- `~/xrom/src/content/games.ts`: `double-dragon-3` with Run, Maps, Hacks and Objects chapters (after
  `double-dragon-2`); a RELEASES row in `src/components/site/model.ts` (2026-11-22). Files:
  `public/maps/double-dragon-3` (`src/public.ts`: 95 of 128 CHR banks kept, no PRG; then
  `scripts/repack-maps-png.mjs`), `public/art/double-dragon-3` (`src/previews.ts`: the climb up the
  building, mission 1's map; `src/objects-preview.ts`; `scripts/tile-media.mjs`),
  `public/hacks/double-dragon-3` (`src/hacks.ts`). Not committed (the user's word).

## Debt

- **The background patches** (PRG `$1B600-$1BBFF`, bank 13: the dojo's door, Chin's fire, the torches,
  the throne room's, §5) are not decoded; the attribute differences of areas 1, 4, 8, 11 are not tagged.
- **Five thing kinds never drawn** by the slot drawer in the run (`$10`, `$11`, `$14`, `$16`, `$17`).
- **The sound** is not split into music and effects on the page.
- **No game art** (logo, cover, font) for xrom, as for Double Dragon II; no bio for Technos Japan.
- **The ending** after the movie's last frame is not played on (the run ends in the throne room).
- Most of GameHacking.org's other codes (energy for Chin and Ranzou, the cyclone kick, the respawn,
  intro skips, "Enemies Don't Duck", the stronger punch) are decoded (§8) but not measured.
