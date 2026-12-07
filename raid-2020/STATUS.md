# Raid 2020 — status

Made by /game-v2 on 2026-12-06 (`~/disassembler/game-kit/bin/new-game.mjs`). Each section's claims are
proved by an experiment in `src/experiments/` or a kit tool (`libs/kit/src/`).

## 1. The cartridge and the TAS

- **The cartridge** (read in place, never copied): `~/roms/dendy/nes/Raid 2020 (USA) (Unl).nes`
  - NES 2.0 header: mapper 11, submapper 0, PRG 64 KB, CHR 32 KB, vertical mirroring.
  - The whole file: SHA-1 `07999a0e97a9123d15b6a993357aac6e1aeaa77c`, MD5 `967e25f1104bee2eaa0dcef4b50f5d7a`.
  - PRG+CHR: SHA-1 `2eb840e8281f5fb2aa2f1ac62181b2e36bd77897`, MD5 `06d689b6cc20917e1954ea6162b8ffc0`.
  - The machine: `openBus` on (this board has no PRG RAM at `$6000-$7FFF` in FCEUX).
- **No TAS** of this game exists (TASVideos: no publication, no submission; 2026-12-06). Maps only: the
  levels drawn from the cartridge and checked against the game, which is driven by our own pad script
  `fceux/own-raid-2020.fm2` (empty to start) and pokes on the headless NES. No Run chapter.
- **The pad script**: `fceux/own-raid-2020.fm2`.
  - 0 frames; rerecords 0; emulator 22020.
  - Its romChecksum `base64:BtaJtswgkX4ZVOphYrj/wA==`: **this cartridge's PRG+CHR**.
  - The ROM it names: Raid 2020 (USA) (Unl).

## 2. Into the levels

- **The presses** (`src/experiments/presses.ts`, `screens.ts`, `intro.ts`). The title takes Start from
  movie frame 15 (a one-frame press; frames up to 13 are the power-on's palette setup), the story text
  ("A.D.2020. A PLAGUE OF NARCOTICS …") takes A, B or Select at once (Start only after ~300 frames), and
  the MISSION BRIEFING takes any button once it has typed its text out (first on movie frame 478; it
  also times out by itself, field on ~1 638). The pad script `fceux/own-raid-2020.fm2` holds **Start on
  15, A on 27, Start on 478**: the story is up on 24, the briefing on 39, level 1's field palette on
  484. `new Run(); run.to(f)` is level 1 for every f ≥ 480 (the scene cell below reads 1 from 480).
- **The game pad**: read at `$8306-$832B` (bank 0) into `$038D` (held) and `$038F` (new presses), in the
  game's own bit order A `$80`, B `$40`, Select `$20`, Start `$10`, Up `$08`, Down `$04`, Left `$02`,
  Right `$01` (the NES pad's bits are the other way round). A fires (`$D41F`, `$FC75`), B jumps (`$FCBE`), Up walks into doors.
- **The scene cell `$0500`** (next scene) / **`$0501`** (the scene being played) / **`$0502`** (= 2 ×
  scene & $7F). `who-writes.ts 1 490 500 502`: `$0500` is written when a scene ends and read at `$CEEF`
  (PRG 4EEF), which copies it to `$0501` and clears it (`$D301`). Bit 7 set = a text screen (`$CF8C`:
  its text from the pointer table `$A831,X`, X = `$0502`); else a level, started at `$D032` → the loader
  `$D4EF` (A = the level). After a text screen the next scene comes from the table **`$A86D`** (PRG
  `0286D`): `81 01 02 03 04 05 06 FF` — the game's order is briefing 1, then levels 1-6, the next
  briefings being chosen by each level's end (below). `$0505` is the lives (3 at a new game, `$D4A9`;
  the briefing shows "X 2"), `$0507` the health (20, `$D4AE`), `$05C2` the last level started.
- **Six levels** (`src/experiments/texts.ts`: the texts are ASCII in the PRG, 16 characters a line,
  `'` = ".", `&` = ",", `(` = "'", `%` = "!"; the pointer table `$A833`, PRG `02833`):

  | n | scene | briefing (scene `$8n`, PRG offset) | the level (seen in runs/visit) |
  | --- | --- | --- | --- |
  | 1 | `$01` | `02C75` "MISSION BRIEFING / YOU MUST RID THE PIER OF ALL DRUG DEALERS. GET TO THE BOAT SHOP TO ESCAPE." | a pier, scrolls right, ends at the BOAT SHOP door |
  | 2 | `$02` | `02D16` "NEXT MISSION / DEFEAT PITBULL'S HELICOPTERS. A BACKUP BOAT IS HIDDEN IN THE SMALL DOCK. SIEZE DRUGS IF YOU CAN." | the swamp, on a boat, scrolls right |
  | 3 | `$03` | `02DB7` "WAY TO GO ACE! / TECHNOPOLIS NEEDS YOUR HELP! ELIMINATE ALL CYBORG DRUG TRANSPORTERS." | a city street ("CAFE", "TECHNOPOLIS" signs) |
  | 4 | `$04` | `02E58` "WELL DONE! / PILOT THE CZAR 1 SHIP TO NEW L.A. AND FIND PITBULL. YOU MUST DESTROY HIS DRUG SATELLITE ON THE WAY." | space, a ship shooter |
  | 5 | `$05` | `02EF9` "PITBULL AWAITS! / YOU MUST FIND THE COMPUTER CARD AND KEY TO ALLOW ENTRY TO PITBULL'S EVIL HITECH CENTER." | a building with EXIT doors |
  | 6 | `$06` | `02F9A` "THE END IS NEAR, AHEAD LIES THE FINAL CHALLENGE. ONLY PITBULL'S COMPUTER CARD CAN DESTROY THE CONTROL CENTER. YOU MUST DESTROY HIM TO GET IT..." | one screen, "INSERT CARD" consoles |

  Other texts: `$87` the ending (`0303B`, "CONGRATULATIONS SHADOW!"), `$88` GAME OVER (`028C7`), and three
  retries — `$89` (`02968`) "GOOD JOB SHADOW. DRUG TRAFFICKING ACTIVITY HAS DECREASED... BUT THE PIER IS
  STILL INFESTED WITH DEALERS. GO SAVE OUR PIER!", `$8A` (`02A09`) "JUST WHEN YOU THOUGHT IT WAS OVER...
  THE CYBORGS HAVE COME BACK IN FORCE! …", `$8B` (`02AAA`) "YOU HAVE NOT SAFEGUARDED THE SWAMP JUST
  YET. …". The game names its levels only by place in this prose (the pier, the swamp, Technopolis, the
  flight to New L.A., Pitbull's hitech center, the control center).
- **A level's end** (`src/experiments/level-end-try.ts`): level 1's scroll stops at camera 1 218 with
  the BOAT SHOP on screen; walking up into its door (hero x ~`$D0`, y `$67`) ends the level on the
  next frames. The end code (`$E4B0-$E608`, several entries, each a kind of ending) writes the next scene
  `$0589` (→ `$0500` after a timer, `$D729`) from the level's two choices: **`$05A9` success** (level 1:
  `$82`, briefing 2) or **`$05AA` retry** (`$89`): `$E54B-$E575` looks through the objects for one of
  kind `$20/$30` (`$05FF,Y`) whose flags `$A197,X` have bit 3 ("must be killed") and, if one is left,
  takes the retry text and puts the level in `$05DC`, so the level is played again. Our walk does not
  kill all the dealers: without help level 1 ends in `$89`, with `$E566` jumped over in `$82`.
- **Into level n** (`src/visit.ts intoLevel(n)`): when `$CEEF` first reads `$0500` = `$81` (movie frame
  30) it is set to `$80+n`: the game shows briefing n and then, by its own table, level n — every field
  starts on movie frame 480 (`visit.ts n`: "scene $0501=8n … 480: scene $0501=0n"; `runs/visit/n-briefing.png`,
  `n-field.png`). Checked for n = 1-6.
- **Survival.** The death routine `$DF13` (PRG 5F13) starts `LDA $A7 / BNE → RTS`; its callers are a
  fall/bound test (`$DC4B`, `$DCA4`: `$05E1` against `$050C`), the health running out (`$DD59`,
  `$DDDD`: `DEC $0507`), a counter `$AD` at 0 (`$E3E4`) and `$E922`. `src/experiments/immortal.ts`:
  without help the hero dies on frame 884 (`$DF13` entered, a 256-frame dying script `$D6E5` then
  `DEC $0505`), lives 3 → 2 → 1 and GAME OVER (`$0500` = `$88`) on 2 459; with `$A7` answered 1 for that
  one read the lives stay 3 to frame 6 000. visit.ts also answers `$0507` with 20. `$FC` (read only at
  `$DD20` with `$05EB`, written only by the respawn `$D2AD`) skips the enemies' touch but pinned it also
  freezes the hero's walking: not used.
- **The walk** (visit.ts): right held, B every other frame; when the camera has stood still 90 frames
  (and has moved before) Up is held and the hero is put at the level's door every 30 frames (thugs
  crowd it). Level 1: field 480, scroll 600-1 572, end 1 807 (`$0500` = `$82`), briefing 2 on 1 810.
- **Each level's end** (2026-12-07; `src/ends/level-<n>.ts`, the help visit.ts and check.ts play):
  every scene has one 4-byte record per map column (`$B3D6,X×2`, loaded by `$D1EE`: kind → `$0600,col`,
  byte 1 → `$05A8` row/flags, byte 2 → `$0700,col` / `$05A9`, byte 3 → `$05AA`). `$E1ED` runs the kind's
  handler (`$E279` + 2 × kind) when `$E2EF,kind` AND the trigger `$05D7` (set at `$E168-$E1DF`: 1 the hero
  enters the column `$0508`, 2 a column scrolls in, 8 the hero in the air `$05EB`, …) is not 0, and the
  record's row (`$05A8 & $1F`) lies in the hero's rows `$0534..$0533` (`$E22D`).
  `src/experiments/end-all-records.ts <scene>` lists them.
  | Level | The end (the game's own condition) | The help | visit.ts |
  | --- | --- | --- | --- |
  | 1 | kind `$0F` door (`$E516`), Up with the feet row in 1 of `$13` (`$E5C9`) at the BOAT SHOP | the hero put at the door, Up | 1 807 → `$82` |
  | 2 | column 108 `37 41 83 8B`: kind `$37` (`$EA3C`, mask `$0D`, row 1), the boat at the top of the screen; `$EA63` = the "all killed" test of this entry | to camera 768, Up to feet `$18`, Up+Left back into column 108; `$EA63` jumped to `$EA72` (this entry's `pass`) | 1 401 → `$83` |
  | 3 | columns 229-230 `0F 93 84 8A`: the same kind `$0F` door (`experiments/end-3-door.ts`) | over the pits by a poke (below), no B from column 214, Up from 226 | 2 159 → `$84` |
  | 4 | column 25 (kind `$21`) makes the satellite (type `$0D`, 20 hit points `$0560,X`); columns 15-18 (kind `$22`, `$E833`) set `$B1 = $85`, `$B2 = 25`; each hit `$EBF4` −1, at 0 `$EE3C` → `$E4D0` with column 25 = `$B2` → `$E4B0` writes `$0589 = $85` (`end-4-satellite.ts`) | pad only: the ship to the satellite's height, 48 px left of it, A every other frame | 2 057 → `$85` |
  | 5 | the EXIT door at columns 87-88 `0F 93 86 24` (`$E516`/`$E5C9`, Up); it then needs item 4 `$0587` ≥ 2 (the card and the key) and takes them (`$E52E-$E545`), else returns before `$D7B7` (`end-5-door.ts`) | left to camera 0, right back to 87-88, `$0587 = 2` poked (the two pickups `$E8E3` counts), Up | 2 715 → `$86` |
  | 6 | the INSERT CARD console, column 8 `2F 0C 05 00` (`$E989`): item 5 `$0588` (the card) ≠ 0 → `$D7D5` via `$D319` → the ending `$87`; the card is Pitbull's drop: column 28 `21 80 16 0F` makes type `$16` (health `$0560,X` = 20, a shot −1 `$DDEF` → `$EBDE`, death `$EFF1` → `$EC60` → `$ED50`), drop `$A3C5,$16` = `$85` (item 5), taken at `$DD7E-$DDAA` → `$E8E3` (`end-6-pitbull.ts`) | pad only: after Pitbull, A 8 of 16 frames; with the card to x `$44`, Up/Down | 1 831 → `$87`, CONGRATULATIONS SHADOW! |
- **Level 3's pits**: kind `$1F` records (`$E737`) at columns 89-102 and 153-169; the street's feet are
  `$A0-$BF`, columns 157-161 want ≥ `$C0` and 162-166 ≤ `$9F`: the hero must stay in the air over 7
  columns, and the jump (B: 40 px, ~55 frames, ~8.5 columns, lands at its take-off feet) falls at columns
  96-99 from every lane (`end-3-pit.ts`). How a player gets over is not found; the help jumps `$E749` to
  its RTS `$E761` — the test the game itself skips while the hero is in the air (`$E740-$E747`).
- **Level 5's items**: item 4 (`$0587`, limit `$A463,4` = 4) is given by two enemy types (`$A3C5` =
  `$84`): type `$21` at scene 5 column 5 (`21 00 21 07`, high, y `$38`; shots don't hurt it,
  `$A197,$21` = `$10`, the hero's touch does, `$DDBF` → `$DD72`) and type `$06` in cave scene 8, column
  22 (`20 80 06 0C`). The game's way goes through the caves: the EXIT door at columns 43-44 (`0F 93 07
  00`) → scene 7, its kind `$25` holes (Down, `$E845`; column 54) → scene 8, its kind `$0C` records at
  columns 30-31 (`$E49B`: `STA $0500`) → scene 9, level 5's map again from the left. Level 5's own in-map
  doors are kind `$1D` (`$E72B`, Up): columns 3-4 → camera 1048, 146-147 back, 51-52 and 221-222 → `$DE`.


## 3. The level RAM

- **The camera: `$03E2` (page) × 256 + `$03FC` (fine x)** (`src/experiments/camera-cells.ts`, `walk.ts`):
  `$03FC` equals the picture's x scroll; `$03E8` copies `$03E2`. The two bytes are written apart (one
  frame shows page+1 with the old fine byte: visit.ts takes a camera held 2 frames). Level 1 scrolls in
  steps of 5 px every 4 frames, from camera 0 to **1 218: 1 474 px wide**.
- **The picture** (`visit.ts`, "lines"): one scroll for all 240 lines, no split and no status bar in the
  field, PPUMASK `$1E` on every line, y scroll 216 on every level: screen line L shows nametable row
  ((216 + L) mod 240) / 8, so rows 0-26 fill lines 24-239 (level 1 draws black outside lines 24-215).
  `maps.fieldTop` = 24. Vertical mirroring, x in the 512-wide plane = camera mod 512. No vertical
  scroll seen on any level in 2 500 frames.
- **The hero: x `$00B5`, y `$00B6`** (screen pixels; `src/experiments/hero-cells.ts`: right held → `$B5`
  8 → `$8E`, where the field starts to scroll; it stops the hero at `$F0` when the camera stops; Up
  lowers `$B6`).
- **Lives `$0505`, health `$0507`** (`src/experiments/cells-at.ts 600=3 1300=2 1950=1`, `walk-writes.ts`).
- **The banks** (`src/experiments/level-banks.ts`, 2 500 frames from each field's start): the mapper
  register flips the 32 KB PRG bank 0 ↔ 1 all the time (the field's code is in bank 0); the CHR bank
  (bits 4-7) is per level — level 1 CHR 0 (CHR 1 on ~100 frames, after its end at 1 807: briefing 2's),
  levels 2 and 4 CHR 1, level 3 CHR 2, levels 5 and 6 CHR 3. The background palette changes 17-64
  times per level (flashes), 3 on levels 3 and 5.

- **Correction (§4):** the camera the scroll code moves is **`$03E2:$03E1`** (`$FA90-$FB66`: the step
  `$05E0` (the hero's own x) − `$96`, at most 8 px); `$03FC` is its fine byte as the NMI writes it to
  `$2005`. The hero's own place is `$05E0` (x) / `$05E1` (feet = y + `$20`); `$B5/$B6` follow it.

## 4. The level format

- **Scenes, not levels.** `$0501` 1-14 each have a map (`src/level.ts`, `experiments/level-table.ts`);
  the game's order (`$A86D`) plays 1-6. Scene 9 is level 5's map again started from its left end
  (`$A4AA` 32 tiles instead of 193); 7 and 14 share a 1024×128 cave map, 8/10/11/12/13 are one-screen
  caves (11 and 12 the same map, 12 with a brown palette `$C55D`). Level 5's EXIT door at columns
  43-44 leads to 7, and holes in the caves to the rest (§5b).
- **The start** `$D032`: `$D4EF` sets the CHR and palettes per scene — background 4 KB CHR half
  `$A6AA,X` (× `$1000` into the CHR ROM: level 1 `$0000`, 2 `$2000`, 3 `$4000`, 4 `$3000`, 5-6 `$6000`),
  sprites `$A6B9,X`, background palette record `$A6C8,X×2` (3 bytes `$0382-$0384`, then 16 colours,
  uploaded by the NMI at `$956D`), sprite record `$A6E6,X×2`. Then the map pointer **`$A46E,X×2`** to
  the loader `$8556` (bit 15 clear = in PRG bank 1, `$FF94` → the same loader at `$FBAC`).
- **A map** = 3 header bytes, W × H tile numbers row by row, then ((H+3)>>2) rows of (W+3)>>2 attribute
  bytes (the PPU's own format). Byte 0 → `$03EB` (1 in every map, never read), byte 1 = W → `$03EC`
  (and `$03E0` = (W+3)>>2), byte 2 = H → `$03ED`; `$03D2/$03D3` = the attributes' start (`$85C4`). No
  compression: the column streamer (`$FDD8-$FF4D` bank 1, copy at `$9A6B` bank 0) reads column c with
  stride `$03EC` into the VRAM queue `$0300` (`$FE60`), the NMI's `$9DDE` copies it to `$2007` (`$9E13`;
  `experiments/stream-origins.ts`: every nametable byte of level 1's scroll comes from bank 1 `$8A51+`).
  The maps lie end to end in bank 1 (each ends where the next starts; the title's 32×26 at `$8000`).
- **Placement**: map row r = nametable row r = screen line 24 + 8r (y scroll 216); column c = plane
  column c mod 64 (vertical mirroring).
- **Per scene** `$A4B9,X` = the map's width in tiles (`$05D1`, the camera limit is `$05D1` − 32 →
  `$05D4`), 0 for level 4 (`$B3` = `$FF`: the 64-tile map is loaded whole into both nametables and the
  camera wraps on it); `$A4AA,X` + `$A49B,X` the start camera in tiles (`$D159`; level 5 193 = 1544,
  the map's right end).
- **Doors are teleports inside the map**: object records per scene at `$B3D6,X×2` (4 bytes each); kind
  `$16` with byte 2 = the camera in tiles, byte 3 = the hero (x hi nibble, y lo): `$E4DC` sets camera
  `$05D2` + `$05A9` and redraws (`$D8A4`). Level 1's two shed doors (records 3-4: `16 91 B8 BA`) lead to
  camera 184 tiles = 1472, the shed's inside (`experiments/doors.ts 1 18 --follow`: camera 0 → 1472 on
  frame 578, `runs/doors/1-18.png`).
- **Palettes**: the record's 16 colours are the field's (`experiments/scene-start.ts`: equal on levels
  1, 2, 3, 5 at +60/+600 frames); levels 4 and 6 (record byte 0 = 1) cycle group 3's colours.

## 5. The maps

`src/maps.ts` → `out/levels/*.png` (1:1, background only) + `out/levels/maps.json` (labels "Level n",
names to be set):

| Level | size (px) | pieces |
| --- | --- | --- |
| 1 | 1472 × 400 | the pier 1472×192 (map x 0-1471) at (0,0); the shed's inside 256×192 (map 1472-1727) at (0,208); the piles over water 288×192 (map 1728-2015, no door found) at (272,208) |
| 2 | 1024 × 208 | the swamp, whole map |
| 3 | 1920 × 192 | Technopolis, whole map |
| 4 | 512 × 192 | the space backdrop the camera wraps on |
| 5 | 1800 × 544 | the hitech center, whole map (walked right to left); under it the caves, scenes 7, 14, 8, 10-13 (§5b) |
| 6 | 256 × 216 | the control center, one screen |

## 5b. The caves

Scenes 7-14 but 9 are caves under level 5, the hitech center. The records (`$B3D6,X×2`, X = `$0502` = 2 ×
scene, `$D1EE`; checked against `$0600/$0700` in RAM, `end-5-records.ts 7 --ram`) are shared: scene 6
and 7 both point at `$C228` (6 reads 32 columns, 7 reads 96), 14 at `$C328` (= 7's columns 64-95), and 8,
10, 11, 12, 13 all at `$C3A8`. The table index is right; the data is reused. No record of kind `$1C`
exists in any scene; kind `$27` (`$E88D`) does not touch `$0500`/`$0589`.

**Into each cave** (`src/experiments/caves-graph.ts <scenes> [--kinds]`: from 30 frames after the scene is
up, the hero walks to the column and holds the pad; `caves-hole-rows.ts`: the hero put on a hole's column
and row by a poke, Down held):

| Cave | Map | Entered from | Record | Proof |
| --- | --- | --- | --- | --- |
| 7 | the cave map x 0-767 (`$A4B9` 96 tiles) | scene 5 (level 5), the EXIT door at columns 43-44 | `0F 93 07 00` (Up, `$E516`) | walk: `$0589` = 7 on frame 1744, lands at column 1, camera 0 |
| 8 | one screen | scene 7, holes at columns 54 and 92 | `25 07 08 20`, `25 0B 08 20` (Down, `$E845`) | walk: col 54 → 8 (frame 412), col 92 → 8 (652); lands at column 13 |
| 10 | one screen | scene 7, hole at column 17 | `25 05 0A 20` | walk: → 10 on frame 180, lands at column 13 |
| 11 | one screen | scene 7, hole at column 87; scene 10's hole at column 14 (byte 2 = 0: this scene + 1) | `25 0B 0B 20`, `25 13 00 20` | records only: neither the walk nor the poke got the hero's rows onto row 11 at column 87 or onto 10's column 14 (its column 16 hole fired first) |
| 12 | 11's map, palette `$C55D` | scene 11's hole at column 14 | `25 13 00 20` | poke: `$0589` = `$0C` → scene 12 |
| 13 | one screen | scene 12's hole at column 14 | `25 13 00 20` | poke: `$0589` = `$0D` → scene 13 |
| 14 | the cave map x 768-1023 (`$A49B` 96: camera 768) | scene 7, hole at column 73 | `25 09 0E 20` | poke (the walk did not get into its row): → 14, lands at column 3 (map x 792), camera 768 |

A hole's handler (`$E845`) wants the pad held exactly Down (`$038D|$038E` = `$04`) and the record's row
(byte 1 & `$1F`) within the hero's rows `$0534..$0533` (`$E22D`; trigger 1, set each frame, `$E1A6`);
it writes `$0589` = byte 2 (0 → this scene + 1) and the timer `$0513` = byte 3. The way back falls out of
the same runs: the rooms' hole at column 16 (`25 07 09 20`) and the kind-`$0C` exits at columns 30-31
(`0C 00 09 00`, walked into) lead to scene 9, level 5's map at camera 256, the hero at column 51. Room
column 1 (`0C 00 08 00`) leads to scene 8. Every cave is reached from level 5; none needs the debug pad.
Scene 6's copy of the column-17 hole (`25 05 0A 20`) was not tried.

**Placement** (`src/maps.ts`, level 5's canvas 1800 × 544): the level at (0,0); `level-5-cave` (scene 7,
768×128) at (344,208), under the EXIT door at map x 344-359; `level-5-deep` (scene 14, the same map's
x 768-1023, 256×128) at (1128,208), beside it as on the map; the rooms `level-5-room8`, `-room10`,
`-room11`, `-room12`, `-room13` (256×192 each) in a row at y 352 from x 344, 16 px apart. Pieces from
another scene carry `scene` in maps.json. Scene 9 is not drawn again.

**Check** (`src/check.ts <scene> --max 2500`, entered directly, visit.ts' right walk):

| Scene | frames | tiles | mismatched | coverage |
| --- | --- | --- | --- | --- |
| 7 | 2 031 (470-2500) | 1 043 968 | 0 | x 0-767, camera 0-512: 96 of the map's 128 columns (all scene 7 shows) |
| 14 | 2 031 | 1 039 872 | 0 | x 768-1023, camera 768: the other 32; 7 + 14 = 128 / 128 |
| 8, 10, 11, 12, 13 | 2 031 each | 1 559 808 each | 0 | 100 % (one screen, camera 0) |

visit.ts `direct` now holds the pad script back once it has written the scene (the Start on movie frame
478, meant for briefing 1, paused a cave that is up from frame ~40, so the walk never moved); levels
1-6 are untouched. The walk is right only: it does not take the holes, so no check leaves its cave.

## 6. The check

`src/check.ts <n>` plays visit.ts' walk (immortal, the end's "all killed" test skipped) and on every
frame the field is up compares each tile of each whole nametable row at two points near its corners
with the map (tile number and attribute group), camera = the last 2-frame-stable RAM camera put on the
PPU's x scroll by continuity (≤ 32 px a frame; a door's jump by RAM). Writers are tagged, through the
VRAM queue, with the instruction that filled the queue slot.

| Level | frames | tiles | mismatched | coverage of the map's width |
| --- | --- | --- | --- | --- |
| 1 (walk, 484-1807) | 1 324 | 1 037 064 | 420 on 52 frames (1691-1742) | x 0-1479 |
| 1 `--enter 18` (the shed door) | 713 | 547 584 | 0 | x 0-255, 1472-1727 |
| 1 together | | | | 216 / 252 columns = 85.7 % (the piles 1728-2015 unseen) |
| 2 (to its end, 1401) | 917 | 771 472 | 0 | 100 % (camera 0-768) |
| 3 (to its end, 2159) | 1 676 | | 832 on 52 frames (2043-2094) | 100 % (240 / 240 columns; was 46.7 % before the pits' help) |
| 4 (to its end, 2057) | 1 571 | 1 229 640 | 0 | 100 % |
| 5 (left, then back right to its end, 2715) | 2 232 | 1 740 000 | 2 960: 1 088 on 487-554, 1 872 on 2599-2715 | 100 % (camera 1544 → 0) |
| 6 (to its end, 1831) | 1 348 | 1 163 808 | 16 416 on 430 frames (1402-1831) | 100 % |
| caves 7, 14 (direct, --max 2500) | 2 031 each | 1 043 968 / 1 039 872 | 0 | 128 / 128 columns of the shared map (7: x 0-767, 14: 768-1023) |
| caves 8, 10, 11, 12, 13 (direct, --max 2500) | 2 031 each | 1 559 808 each | 0 | 100 % |

- **Level 1's 420**: map (1441,113) and around, the BOAT SHOP's doorway, tile `$FA` instead of the
  door: written by `$E00E` (the queue writer) from `$E006`/`$DFF3`, the door drawn open as the hero walks
  in (the level's end, frame 1807).
- **Level 5's 1 088**: map (1761,129) and around, the EXIT door at the map's right end, tile `$81`
  instead of `$80`, by `$E00E`: the door's frames while the hero comes in through it at the start.
- **Level 3's 832**: map (1825,129), tile `$81` instead of `$80` by `$E00E`: the end door drawn open as the
  hero walks in. **Level 5's 1 872**: map (689,129), the end EXIT door (columns 87-88) opening, `$E00E`.
- **Level 6's 16 416**: from map (33,17) on, after Pitbull dies: `$D646-$D68E` puts 2 × 2 tiles from
  `$CE86-$CE89` (tile 0) into the VRAM queue, 4 104 times each — the game blanking the room's pictures.
  The game's own change of the screen, not the map's.
- **The walk's help** (visit.ts `VISITS`, `enter`): level 5 walks left; level 1 `--enter 18` is the
  game's own door (Up at the first shed). No poke of the camera was needed where coverage is 100 %.

### Open

- **Level 3's pits**: how a player crosses columns 157-166 (§2); the walk skips the test.
- **Level 5 the game's way** (through caves 7 → 8 → 9, the two item-4 enemies) instead of the `$0587` poke: visit.ts and check.ts play one scene.
- **Level 1's piles** (map 1728-2015): no level-1 record leads there (kind `$26` record 1 has `FF`).
- **Scenes 7-14**: placed under level 5 (§5b). Open: cave 11's two entries (scene 7 column 87, scene
  10 column 14) are read from the records only; 12 and 13 were entered by a poke, 14 too (the walk did
  not reach its row); scene 6's copy of the hole to 10 (column 17) not tried.

## 7. Names, publication

- **The names** (`src/maps.ts` `NAMES`): the game never titles a level; each briefing (ASCII, the
  pointers at PRG `02833`) names the place, and the briefings call the levels missions ("MISSION
  BRIEFING", "NEXT MISSION"; game.json `maps.levelWord` "mission"). 1 The Pier (`02C75` "RID THE PIER"),
  2 The Small Dock (`02D16` "A BACKUP BOAT IS HIDDEN IN THE SMALL DOCK"), 3 Technopolis (`02DB7`
  "TECHNOPOLIS NEEDS YOUR HELP", and the TECHNOPOLIS sign in the map), 4 The Drug Satellite (`02E58`
  "DESTROY HIS DRUG SATELLITE ON THE WAY"), 5 The Hitech Center (`02EF9` "PITBULL'S EVIL HITECH
  CENTER"), 6 The Control Center (`02F9A` "DESTROY THE CONTROL CENTER").
- **finish.mjs** (2026-12-06): maps only (no pack), public, repack, the maps card (game.json
  `finish.previews.mapsCard`), art from `~/xrom/scripts/game-art.mjs raid-2020 --rom …` (the library has
  the .nes alone), the tile, VGMaps copies (6 maps, `posts/vgmaps/xrom-maps-raid-2020.zip`), games.ts /
  es / ru, build, seo-check 0 errors. Checked on local xrom :4100 (`/games/raid-2020`, `/maps`: every
  picture 200; `run-marks.json` 404 as on every maps-only game). xrom commit `3777580`, not pushed.

## Debt

- **Run**: no TAS of Raid 2020 exists (TASVideos: no game entry, no publication, no submission;
  2026-12-06), so no capture, no sync and no Run chapter.
- **The walk**: every level ends (2026-12-07, §2); left: level 3's pits and level 5's items by a poke (§6 Open).
- **Objects (§5 of /game-v2)** and **hacks (§6)**: not done.
- `~/xrom/scripts/game-art.mjs`' raid-2020 recipe is in the working tree only: the file's committed
  version predates the recipes it sits among (other games' uncommitted work); commit it with them.

## Cost (/game-v2, maps only; 2026-12-06)

Measured from the transcripts (turns = model calls, context = tokens read per call).

| Part | Turns | Mean / peak context | Tokens read | Output |
|---|---|---|---|---|
| Main session (the link to the xrom commit) | 102 | 153k / 201k | 15.7 M | 45k |
| Subagent: into the levels, RAM, visit.ts | 128 | 150k / 228k | 19.3 M | 85k |
| Subagent: decode, render, check | 89 | 150k / 215k | 13.4 M | 75k |
| **All** | **319** | | **48.4 M** | **205k** |

About $14-16 at COST.md's ratio of dollars to tokens read ($0.28-0.32 per million). Wall clock 51 min
from the link to the xrom commit, no user answers needed (19:11-20:02 UTC).

### The walk to every level's end (2026-12-07)

| Part | Turns | Mean / peak context | Tokens read | Output |
|---|---|---|---|---|
| Main session | 29 | 130k / 149k | 3.8 M | 17k |
| Subagent: levels 2-4 | 76 | 165k / 238k | 12.6 M | 73k |
| Subagent: levels 5-6 | 77 | 146k / 203k | 11.3 M | 58k |
| Total | 182 | | 27.7 M | 148k |

About $8-9, 25 minutes (05:36-06:00).
