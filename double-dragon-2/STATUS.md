# Double Dragon II: The Revenge (USA, Rev 1) — what is known, and the experiment behind each claim

Cartridge: `Double Dragon II - The Revenge (USA) (Rev 1)`, Technos Japan 1989 (Acclaim, 1990), mapper 4
(MMC3), 128 KB PRG, 128 KB CHR-ROM, read in place from `~/roms/dendy/nes` (`src/rom.ts`, `DD2_ROM=` to
change it; never copied here). The speedrun is Xipo's TAS, TASVideos publication 2481M ("1 player",
09:17.78, FCEU 0.98.28, 33 522 frames, 19 001 rerecords), on Supreme Master: all nine missions, the
last boss beaten on the movie's last frames, and the ending plays by itself after it. It is used only
for where a player goes.

## 1. The cartridge is the TAS's

- `~/roms/dendy/nes` has two USA files, both 262 160 bytes with the same NES 2.0 header
  `4E 45 53 1A 08 10 40 08 00 00 00 00 00 00 00 01` (mapper 4, 8 × 16 KB PRG, 16 × 8 KB CHR,
  vertical mirroring bit 0, default expansion device 1 = standard pads):

  | file | SHA-1 of the file | MD5 of PRG+CHR |
  | --- | --- | --- |
  | `(USA).nes` | `8b247787eeffd5c2bdce7810e5a628b40c7c2d24` | `b7876cfd30d1830a397834d256f5efab` |
  | `(USA) (Rev 1).nes` | `457bf2438e11aa86947e5911c24f7075a9eceaeb` | `b2f092f2cbb17456109a4df0468fcdd5` |

  Rev 1's PRG+CHR SHA-1 is `5bf8f3d23f0819e23b9bcc9f1dfafd3b6106c4f2`.
- **The TAS is Rev 1's.** The movie's `romChecksum` (`base64:svCS8suxdFYQmk3wRo/N1Q==`, the MD5 FCEU took
  of the PRG+CHR it ran) is `b2f092f2cbb17456109a4df0468fcdd5`: Rev 1. TASVideos lists the game version
  as `Double Dragon II - The Revenge (U) (PRG1) [!].nes`, MD5 `b94be0bf2e861bca19339920cd786f53`, SHA-1
  `e4fbbe69b3b539b198ae0e037fdc2558074a283f`: Rev 1's PRG+CHR behind a plain iNES 1 header
  (`4E 45 53 1A 08 10 40 00` and zeros) hashes to exactly these. So every tool here reads Rev 1.
- FCEUX gets that iNES 1 copy, written outside every repo as
  `~/roms/tas/Double Dragon II - The Revenge (USA) (Rev 1) (iNES).nes` (the library's file is not changed).

### The movie

`fceux/xipo-double-dragon-2.fm2` (the zip's `xipov1-doubledragon2-1p.fm2`, FM2 version 3,
`emuVersion 9828`, `NewPPU 0`, `fourscore 0`, ports 0 and 1 pads), 33 522 frames. Row 1 has the
soft-reset command (the power-on itself, as FCEUX starts a movie); no reset later. Pad 2 is never
pressed. The author: Xipo (TASVideos submission 4106S, published 2013-11-11).

## 2. FCEUX plays the movie to the end

`capture.sh` (FCEUX 2.6.6, 2026-11-22, unattended, mute, its own settings): all 33 522 frames in about a
minute; the last `f` line is 33 522; 16 802 frames lagged — the game runs at 30 Hz, a frame of logic
then a frame of nothing, as the submission says. The capture is 46 MB (`fceux/movie_capture.play.txt`,
gitignored).

- **The area cell is `$0422`** (`src/experiments/capture-rare-cells.ts 14 1`: the one cell that only
  steps up, 0 to `$0E`, once each). Each step's frame and the mission card the run shows
  (`src/experiments/mission-cards.ts`: every 8th frame, a nametable row holding "MISSION" in the card
  font, A = `$D0` … Z = `$E9`, 0 = `$EA` …, read off the mission 2 card with `nt-text.ts 4987`):

  | `$0422` | from movie frame | mission (the card's own words) | stills (`run-stills.ts`) |
  | --- | --- | --- | --- |
  | 0 | 309 | 1 (no card in the run: the TAS presses Start through it) | city streets, the B11 garage |
  | 1 | 4 967 | 2 "AT THE HELIPORT." | rooftops, the chopper |
  | 2 | 9 268 | 3 "BATTLE IN THE CHOPPER." | inside the chopper |
  | 3 | 10 621 | 4 "UNDERSEA BASE." | a sunset hangar, pipes |
  | 4 | 14 769 | 4 (no card) | the base's doors and water |
  | 5 | 15 285 | 5 "FOREST OF DEATH." | the forest, rocks, the bridge |
  | 6 | 20 476 | 6 "MANSION OF TERROR." | purple walls, statues, torches |
  | 7 | 22 820 | 7 "TRAP ROOM" | pipes and platforms |
  | 8-11 | 23 157, 24 038, 24 826, 25 709 | 7 (no card) | blue walls, cogs, the ladders room |
  | 12 | 28 050 | 8 "THE DOUBLE ILLUSION" | columns and statues |
  | 13 | 32 055 | 9 "FINAL CONFRONTATION" | torches over a purple floor |
  | 14 | 32 537 | 9 (no card) | the dark field, then the golden throne room |

- **The difficulty is Supreme Master.** `$0435` is the difficulty (`src/experiments/difficulty.ts`: the
  movie's frames 0-296 with its one Select on frame 274 removed leave `$0435` = 1 instead of 2; nothing
  else differs). The title menu's code (`src/dis.ts 1f4c0:f4c0:70`): Select (`$E0` bit `$20`) does
  `INC $0435` at `$F50A` and wraps it to 0 at 3; `$ED68` sets it to 1 on power-on. The menu lists
  PRACTICE, WARRIOR, SUPREME MASTER (the title screen, `runs/menu.png`), so 0 = Practice, 1 = Warrior
  (the default), 2 = Supreme Master. `$0434` beside it is 1P / 2P A / 2P B (the same routine, up/down).
- **The ending.** The movie's last frames are the last fight in the throne room. Played on past it with
  no pads (`src/experiments/after-end.ts 9000 300`), the game goes by itself through the final boss's
  words, the epilogue, the staff roll, Technos' logo and "The End" (from about frame 40 100 on).

## 3. The run in step on the headless NES (`src/run.ts`, `src/sync.ts`, `src/machine.ts`)

Battletoads & Double Dragon's `src/machine.ts` (TMNT III's FCEUX power-on and dot clock, the MMC3 clocked
at FCEUX's dots, the DMC stalls, sprite 0 as FCEUX's old PPU draws it, the open bus) was taken as it is.

- `sync.ts --off 0 --at240` over the whole movie (2026-11-22): 111 of 33 520 frames differ, each by one
  cell for that frame only, and the next frame agrees again. The cells are the game's scratch bytes
  (`$19-$2F` 87 times, `$EB` 6) and, 19 times, an object slot's work byte (`$03AD-$03B2`, `$0660`,
  `$04E5`, `$04EA`, `$0327`, `$031D`, `$03C6`). All 14 area changes fall on the same frames.
- So `new Run(); run.to(f)` is the game as FCEUX had it after movie frame f, and every later experiment,
  still and clip starts from a frame of the run.

## 4. Where an area lies in the cartridge (`src/level.ts`, `src/special.ts`)

Found by following the field's nametable writes back to the ROM (`src/vram-origins.ts`,
`src/experiments/nt-writes.ts`, `src/experiments/column-origin.ts 1150 1274 281a`: the column the camera
uncovers on frame 1274 comes byte by byte from PRG banks 0-1), then reading the code that does it
(`src/dis.ts`).

- **The ring.** Horizontal mirroring (the capture's only `$A000` write is 1): the field is a ring
  256 px wide and two nametables (`$2000`, `$2800`) tall; a new column is 24 tiles, written through
  the NMI's buffer at `$04B1` (`$C6E5`-`$C7C8`). The status bar is the field's lines 186/187 on (an
  MMC3 split), rewritten 32 bytes a frame in the ring's rows 24-29.
- **The camera.** x `$D0:$D1`; y `$D2:$D3` counts **up** (0 at an area's floor): the field's line l
  shows the plane's y = (240 − y + l) mod 480 (`src/camera.ts`; found from the PPU's per-line scroll,
  machine.ts `lineX`/`lineY`, over the run: the plane y is 240 − y on every in-play frame).
- **The screen list** (`$C8AD`-`$C932`): page row = (`$DA:$DB` + 239) / 240 (`$C8FE`), page = row × 4 +
  the x high byte; `$C933 + 2 × area` points at the area's list (bytes from `$C951`), one screen number
  a 256 × 240 page, four a row, row 0 the bottom.
- **The screen record** (`$C997`: 10 bytes at `$C9D8 + 10 n`): 0-1 a table of 30 row pointers (the tile
  rows top down), 2-3 the attribute table (64 bytes, the PPU's layout), 4 → `$048F`, 5-8 the four 1 KB
  background CHR banks (R2-R5 at `$1000`, `$FEB4`), 9 the PRG bank pair (`$FF1D`: 2n at `$8000`, 2n + 1
  at `$A000`). A row is 32 tile bytes; screens share rows (`src/experiments/row-order.ts`: the
  nametable against rows top down agrees 720 of 720 on nine of twelve frames; against bottom up, never).
- **Special screens** (record byte 9 ≥ 6: screens 0, `$15`, `$24`-`$27`, …): areas 2, 4 and 7-11 are one
  of these. `$CD30`-`$CF30` unpack a command stream straight into the nametables with rendering off,
  read through `$2007` from CHR-ROM (R0/R1 = byte 9 / + 2, `$FEED`) — `src/special.ts` has the five
  commands. Against the game (frames 9 400 … 26 000): every attribute byte of the `$2800` page agrees
  (64/64), and the field's tiles.
- **Event pages** (`src/experiments/extra-columns.ts`): an event script calls `$CF31` then `$CF3C` once
  a frame, which draws one more column with the x high byte at 4: the list's entry 9. Twice in the
  run: area 1, frame 6 247 (screen `$0A`, the chopper flying in and hovering over the roof) and area 5,
  frame 18 869 (screen `$1E`, the tank: `column-origin.ts 18860 18894 2001`). Entries 8-9 of those two
  lists are these, not a third page row.
- Areas 13 and 14 share one list (`$C994`): 13 is the first page of 14 (mission 9 is one map).

## 5. The maps against the game, every 10th frame of the TAS (`src/check.ts 10`, `TAG=1`)

On every 10th frame in play, every field line is sampled at two points of each tile (x + 1, x + 6),
and the nametable's tile and attribute quarter there are compared with the area's (2026-11-22):

| area | frames | points | tiles differ | quarters differ | at the ring's edges | from the event page |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | 464 | 5 120 208 | 3 936 | 0 | 72 904 | – |
| 1 | 427 | 4 348 500 | 95 936 | 82 548 | 30 416 | 95 648 |
| 2 | 133 | 1 439 640 | 10 912 | 0 | 0 | – |
| 3 | 413 | 4 572 252 | 20 424 | 96 | 3 936 | – |
| 4 | 51 | 569 160 | 1 008 | 0 | 0 | – |
| 5 | 516 | 5 527 098 | 47 232 | 2 240 | 149 708 | 915 131 |
| 6 | 232 | 2 516 022 | 27 104 | 0 | 18 994 | – |
| 7 | 31 | 312 480 | 4 032 | 0 | 0 | – |
| 8 | 87 | 970 920 | 6 048 | 0 | 2 080 | – |
| 9 | 78 | 870 480 | 62 144 | 0 | 0 | – |
| 10 | 87 | 970 920 | 6 160 | 0 | 2 080 | – |
| 11 | 233 | 2 600 280 | 0 | 0 | 0 | – |
| 12 | 398 | 4 294 182 | 0 | 0 | 1 368 | – |
| 13 | 44 | 446 400 | 0 | 0 | 0 | – |
| 14 | 96 | 1 025 418 | 4 128 | 0 | 1 990 | – |

- **The edges**: the column or row the camera has just uncovered is written (tiles, then attributes) a
  frame or two after it shows; counted apart (within 16 px of the left/right, 8 lines of the top/bottom).
- **The rest, tagged** (`TAG=1`: every nametable write followed back to the ROM by `src/taint.ts`): of
  the interior tile differences, all but area 1's and 5's come from PRG `$1A800-$1BBFF` (bank 13): the
  background patches the game draws over the map — the doors that open (areas 0, 3: `runs/compare/02390`,
  `11490`), the torches (6), the traps and cogs (7-10), the doppelganger's field (14) — STATUS §8 lists
  them as objects. Area 1: 86 408 not from the ROM (the chopper flying off, frames 8 680-9 268, the
  screen scrolled by the event, not the camera) and 8 192 blank tiles written when the roof's band is
  cleared; area 5: 31 920 tiles of the tank's rows (banks 2-3) where the event-page compare does not
  place them (left in debt) and 10 304 not from the ROM.
- Area 1's quarters (82 548): the event page's attributes are not compared (its tiles are).

## 6. The page's maps (`src/seen.ts`, `src/maps.ts`, `src/take-pack.ts`, `src/play/`)

- **What the run shows** (`seen.ts`): on every in-play frame (the status bar's split, more than half of
  the field the map's), each tile under the field is marked; the maps are cut to that box and a tile
  never shown is left clear — the lists hold filler pages (screen 1 in area 0, screen 0 in areas 3, 5,
  6, 12) the camera never reaches.
- **One map a mission** (`maps.ts`), its areas left to right: 1 (area 0), 2 (1), 3 (2), 4 (3, 4), 5
  (5), 6 (6), 7 (7-11), 8 (12), 9 (14, with 13 on its first page). Area 5's tank is drawn in place of
  its upper row's last page, area 1's chopper over the roof's sky.
- **The tank fight: the camera stands, the tank drives in** (the user saw the window jerk sideways
  and the page lag there). In frames 18 440-19 480 the camera `$D0:$D1` stays at 768 and Billy stands
  at x 1 007 (frames 18 880-19 320), while the field's scroll goes 0 → 240 and `$0644` goes `$0400` →
  `$04F0`, the scroll plus `$0400`. Sky and ground are one colour, so the scroll is the tank (screen
  `$1E`) coming in from the right. On some frames `$D0:$D1` holds the event's own column x (1 068,
  912, 1 100 …). The camera taken mod 256 from the scroll had put the frame at 812 … 895, then 640 …
  767, and 1 068 on those frames: 274 jumps of 256 px back and forth. `take-pack.ts` now keeps the
  frame at the camera, `TANK_CAMERA` 768, while the event is on. On the fight's last frames (from
  19 347, scroll 240) the screen shows the ring's columns 30-31 (sky and ground) and then the tank's
  columns 0-29. So `maps.ts` `placeTank` draws the tank page 16 px right of its page, in the
  fight's palette (the tank is brown; green in the forest's palette of frame 16 000), with those two
  columns as the ring holds them on frame 19 400 in front of it. From frame 19 350 on, the frames
  match the map over 90 % at 768 (`take-on-map.ts`). Before that the tank is still driving in, over
  its own parked picture.
- **The chopper flying in (mission 2) the same way**: on the frames the event draws a column
  (every 16th from 6 285), `$D0:$D1` is that column's x (1 044, 1 052, …), while the camera stays
  at 255. `take-pack.ts` keeps the camera of the frame before when `$D0:$D1` ≥ `$0400`, an x no
  4-page area has: 42 jumps gone. The whole run now has no jump of 64 px or more between two shown
  frames of a mission.
- **Mission 4's escalator room stays beside the corridor** (area 4 right of area 3). Area 4 is
  entered through the door at the end of the corridor, and Billy and the camera keep their places on
  screen through it. In frames 14 700-14 767 the corridor's camera is at x 768, y 0, with Billy
  (x `$77:$80` 981) at screen x 213. From frame 14 770 the room's camera is at 0, 0, and Billy (x 208)
  comes out of its right door at screen x 208. Laying the room over the corridor's end, where the
  frame stood, with the corridor see-through while Billy is inside (as Terminator 2's offices), was
  tried on 2026-12-10 and turned down by the user. The take still carries the area in byte 14.
- **The run** (`take-pack.ts`): 32 639 of 33 522 frames lie on the maps. Billy's route: x `$77:$80`,
  the feet's map y = the map's height + 1 − (depth `$92` + height `$AD:$B6`) — the lowest sprite near
  him ends on screen line 241 − (depth + height − camera y): of the frames sampled every 61st, 221 at 241, 74 at 242, 23 at 240
  (TASVideos' submission named `$77`, `$92`, `$AD` as the player's X, Y, Z: checked here, the high
  bytes `$80`, `$B6` found by the same fit).
- Page on port 4362 (`.claude/launch.json` "maps-double-dragon-2"); checked in the browser: mission 1
  and 2 play with the frame on the map without a seam.
- **The frames lie where the maps are** (`src/experiments/take-on-map.ts 10 8`: every 10th frame on a
  map, its background as the page draws it, against the mission's map): mission 1 has 464 frames, 2
  under 90 % at the take's place, none better ±8 px off. The frames under 90 % elsewhere are fades,
  the darker palette against the map's (`PNG=14780,22880` draws them); mission 8's mirror room
  (31 050-31 160) is still to look at (Debt).
- **Lines 0-7 are not drawn** (the user saw "HI SCORE" flash at the top of the window). While the
  camera climbs onto the other nametable, the game's old copy of the status bar is still there, at
  rows 26-29 of the page it leaves, for 4-6 frames: frames 2 252, 3 037, 5 932, 16 967. The field's
  line 0 then shows the "HI SCORE" row (tiles `F5`-`FC`); it reaches line 5 at most, and no other
  status-bar row reaches the field. The game draws it too: `run-stills.ts 16969` has "HI SCORE" on its
  top lines, as `take-on-map.ts` with `PNG=16969` does. A TV, and FCEUX's NTSC picture, cut lines 0-7,
  so the player never sees it. The page leaves them clear, with the map showing through
  (`player.js`, `OVERSCAN`).

## 7. The enemies and the things (`src/objects.ts`, `src/objects-table.ts` → `out/levels/kinds.json`)

- **Slots**: nine, arrays at `$3C + slot` (flags, bit 7 alive), `$BF + slot` (the kind), `$77/$80 + slot`
  (x), `$92 + slot` (depth), `$AD/$B6 + slot` (height), `$041E + slot` (energy). Slot 0 is Billy, 1 Jimmy
  (never alive in this one-player run), 2-3 the enemies, 4-6 what they carry and throw, the traps and
  the bosses' parts, 7 Billy's blow (kind 0, born on every hit). Found by `src/experiments/kind-cells.ts`
  (the cells of slot 2 that change only when it comes to life: `$C1`, 12 values over 80 births) and the
  spawner's code below.
- **The scripts** (`src/objects.ts`, PRG bank 12): `$992D + 2 × area` → a table of step records; `$0423`
  the step (`who-writes.ts 300 900 423`: 0 at an area's start, `INC $0423` at `$8B40`, `$88C2`, `$893C` …
  as each step ends), `$0424` its command, run through `$8F18` → handlers at `$8F6D`/`$8FA5`.
- **A wave** (commands `$00` and `$09`): `$9045`-`$904B` puts the record's byte 11 into both enemy slots'
  kind (`who-writes.ts 300 312 c1 c7`: `$C1 = $C2 = 02` from PRG `$19AAA`, area 0's first record + 11);
  byte 10 is the enemies' sprite bank (`$0499`), byte 12 how many the wave sends. Decoded from the ROM:
  56 waves in 15 areas (`src/objects.ts`). The run (`src/experiments/steps-births.ts` →
  `runs/steps-births.txt`) reaches all 56, and on each the first enemy born has the record's kind (56 of 56; the
  log's lines for area 3 step 8 and area 11 step 3 that show no birth are the frames the area changes,
  `$0423` still the last area's, command `$81`: the wave's own lines follow, kinds `$08` and `$0A`).
- **The pictures** are the drawer's own: the sprite drawer (`$E9E1`-`$EB18`) draws the slot in `$1A`
  (`$EA85: LDY $1A; ADC $0077,Y`), so each sprite of the page `$0200` belongs to the `$1A` named when it
  was written; the page is taken at the NMI's `$4014` and the slot's sprites drawn with line 140's
  sprite banks (the status bar switches them lower down). 25 kinds alive in the run: 12 in the enemy
  slots (`$02`-`$11` and `$1E`, the black silhouette of mission 9), 13 in slots 4-6 (`$12`-`$1E`).
  Three of the latter (`$19` ×4, `$1A` ×7, `$1C` ×1) are never drawn on a frame of the run and are left
  out of the table (debt).
- Names are by look (`src/kind-names.ts`); groups: the last boss and the silhouette as bosses, knives,
  sticks and chains as gear, flames, blades, shells and bullets as hazards. Which enemy is a mission's
  boss is not read from the cartridge yet (debt).
- The background patches of §5 (doors, torches, traps, cogs: PRG `$1A800-$1BBFF`) are drawn into the
  nametable, not sprites; they are not in the table yet (debt).

## 8. Hacks (`src/hack-sets.ts` → `src/cheats.ts` → `cheats.json`, `fceux/GAME-GENIE.md`, `src/hacks.ts`)

- **The known codes** (`fceux/KNOWN-CODES.md`): GameHacking.org's two USA pages, read in the app's
  browser pane (scripts get Cloudflare's 403): Rev 1's (10 entries) and the first release's (124, the
  Galoob book's among them). `src/known-codes.ts` decodes all 132 Game Genie codes: every 8-letter
  code's compare byte lies on Rev 1 in the same banks as on PRG0, and in some bank, but two —
  nolberto82's "Platforms in House of Terror Stay Visible" (`ESKUYIAP`, `$B5CF`) and gedowski's "Weapon
  Mod" (`OXVXKEPX`, `$A8EC`), whose compare is in no bank of either; the 6-letter ones have no compare
  and are not taken (they patch every bank at their address).
- **Measured on the run** (`src/experiments/hack-try.ts`, 2026-11-22):

  | set | codes | by | measure: the game / with it |
  | --- | --- | --- | --- |
  | lives | SUOANXVS SZXAYKVS SZVESUVS | Mezmorize, Galoob | lives `$0432` on frame 5 600 (after the run's fall on 5 387): 3 / 4 |
  | lives8 | AASVETGE | Galoob | `$0432` after the title: 4 / 8 |
  | invulnerable | AEXXOITA | Mezmorize | the lowest energy `$041E`, frames 309-2 500: `$7B` / `$7F` |
  | health | NNSZKTGE NNSZUVTO | Ramdemann | the same: `$7B` / `$7F` |
  | oneHit | OXUPGLOU PEUPIULZ PAVXAILP PAOEOVYY | nolberto82 | the first wave's enemy born with energy `$0420`: `$11` / `$01` |
  | farJump | NYUPNTAT | BigBossman | Billy's largest x step a frame, frames 320-1 600: 2 / 4 px |
  | supreme | ZAVTNIPA (`$ED67` 1 → 2) | ours | the difficulty `$0435` after the title with no Select: 1 / 2 |
  | mission2-9 | `$EE32` = the first area | drgonzo7, Galoob, ours | `$0422` on frame 330: 0 / 1, 2, 3, 5, 6, 7, 12, 13 |

  The lives: a life is taken by `DEC $0432,X` at three places — energy gone (`$8A97`, bank 4), a fall
  (`$8427`, bank 12: both of the run's deaths, `who-writes.ts 5380 5390 432`) and water (`$8B6D`); the
  Rev 1 page's "Infinite Lives" alone covers the first only (with it the run still loses its life on
  frame 5 387), so the set is it with Galoob's other two.
- **The missions** (`$EE31 LDA #$00 / STA $0422` at a new game): the value is the area to start in. The
  known codes give missions 2, 3 and 8 (drgonzo7) and 4-6 (Galoob); Galoob's "mission 7" (`PAUTXTAE`,
  area 9) starts in its third room, ours (`YAUTXTAA`) in its first (area 7); mission 9 (`IAUTXTAE`,
  area 13) is ours, drgonzo7's "final boss" (`TAUTXTAE`) being area 14. The stills (`hacks.ts`, frame
  760 with the codes on from power-on and no pad after the title) show each mission's first room.
- **The compare bytes over the whole run** (`hack-try.ts`, `reads`: every CPU read of each code's
  address at `$8000-$BFFF` over 33 521 frames, with the bank and byte): no read of another bank ever
  has the code's compare byte — `$8A97` reads `C8/BD/FF/03` in banks 12/10/0/8 (the code's `DE` in bank
  4 is never read: no life is lost to energy in the run); `$8427` `DE` in bank 12 only (×2, the two
  falls); `$ADA9` `06` in bank 5 only; `$AED3/$AED4` `1E/04` in bank 5 only; `$93B4/$93B5`, `$8E19`
  `B1/2B/7F` in bank 12 only; `$A568` (`13`, bank 9) never read in bank 9, the others' bytes differ.
- **Clips** (`src/hacks.ts` → `~/xrom/public/hacks/double-dragon-2`): infinite lives (the run's fall
  off the roof, the counter), invulnerable (the run's blows on mission 4, energy `$7F` → `$69` in the
  game), one hit kills (the run's first fight), far jump (mission 1's start, Right then Right + A + B:
  a jump is A and B together, `$AD` rises to 45 px). Slow down / speed up (`NNEVOIAE`, `EEEVOIAA`) change
  `$F1` but the run's pads then miss the game: not measured, not shown (debt).

## 9. On the local xrom

- `~/xrom/src/content/games.ts`: `double-dragon-2` with Run, Maps, Hacks and Objects chapters; a
  RELEASES row in `src/components/site/model.ts` (2026-11-22). Files: `public/maps/double-dragon-2`
  (`src/public.ts`, then `scripts/repack-maps-png.mjs`: 24 pictures with a palette, 208 KB → 90 KB),
  `public/art/double-dragon-2` (`src/previews.ts`, `src/objects-preview.ts`, `scripts/tile-media.mjs`),
  `public/hacks/double-dragon-2` (`src/hacks.ts`). Checked in the browser on :4100: the four chapters
  open, the run plays on the maps, the hacks' clips and the mission stills show, the objects table has
  22 rows with pictures. Not committed (the user's word).
- 2026-12-10, the game's own art and credits on its page, by the user's word:
  - `~/xrom-art-prep/recipes/double-dragon-2.json` (that folder's `cut.mjs`, Rev 1) cuts the art into
    `public/art/double-dragon-2`: the title's logo with the II drawn in sprites (frame 300), Billy
    walking in on mission 1 (frame 765), the B11 street (frame 1 125) and the mission card's font
    (A = `$D0` …, §2).
  - The entry's `art` has the colours `$22`, the kanji's blue, and `$16`, the red of "The Revenge".
  - `music.composer` is "Kazunaka Yamane". The staff roll reads "SOUND COMPOSED BY K.YAMANE", VGMPF
    lists "K. Yamane" among his names, and Wikipedia's article on the NES game names him.
  - Bios of Technos Japan and Kazunaka Yamane are in `src/components/site/bios.ts`, `checked: false`
    until the user has read the sources.
  - The cartridge draws no Technos logo of its own (the title's line beside Acclaim reads "PRESENTS"),
    so the studio has no logo picture.
  - `maps.webp` was made again from the new mission 5 map, which has the brown tank.

## Debt

- **Mission 8's mirror room on the page**: frames 31 050-31 160 match their map at 0-55 %
  (`take-on-map.ts`, §6). Not looked at yet.
- **The background patches** (PRG `$1A800-$1BBFF`: doors that open, torches, traps, cogs, §5) are not
  decoded; they are not in the objects table.
- **Three kinds never drawn in the run** (`$19`, `$1A`, `$1C` in slots 4-6) have no picture.
- **The bosses**: which enemy kind closes each mission is not read from the scripts' commands yet (only
  the waves, commands `$00`/`$09`, are decoded); the table names by look.
- **The sound** is not split into music and effects on the page (owner 0).
- **Area 5's tank**: 31 920 points where the event-page compare does not place the tank's tiles (§5).
- **Slow down / speed up** codes not measured (§8); no own speed hack.
- Mission 1's card is never shown in the run (the TAS presses Start through it): its name is not read.
