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
  Right `$01` (the NES pad's bits are the other way round). B fires, Up walks into doors.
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
  caves (11 and 12 the same map, 12 with a brown palette `$C55D`). Nothing found leads to 7-14 (Open).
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
| 5 | 1800 × 192 | the hitech center, whole map (walked right to left) |
| 6 | 256 × 216 | the control center, one screen |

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
| 2 (to frame 5000) | 4 516 | 3 765 840 | 0 | 100 % (camera 0-768) |
| 3 (to 5000) | 4 517 | 3 570 048 | 0 | 46.7 % (x 0-895: the pit at camera 637) |
| 4 (to 5000) | 4 514 | 3 574 704 | 0 | 100 % (the camera wraps; 0-8 994 unwrapped) |
| 5 (to 5000, walking left) | 4 517 | 3 487 584 | 1 088 on 68 frames (487-554) | 100 % (camera 1544 → 0) |
| 6 (to 5000) | 4 517 | 3 901 824 | 0 | 100 % |

- **Level 1's 420**: map (1441,113) and around, the BOAT SHOP's doorway, tile `$FA` instead of the
  door: written by `$E00E` (the queue writer) from `$E006`/`$DFF3`, the door drawn open as the hero walks
  in (the level's end, frame 1807).
- **Level 5's 1 088**: map (1761,129) and around, the EXIT door at the map's right end, tile `$81`
  instead of `$80`, by `$E00E`: the door's frames while the hero comes in through it at the start.
- **The walk's help** (visit.ts `VISITS`, `enter`): level 5 walks left; level 1 `--enter 18` is the
  game's own door (Up at the first shed). No poke of the camera was needed where coverage is 100 %.

### Open

- **Level 3 stops at camera 637**: the hero falls into a pit (the falling state `$DC2C` moves him down
  until `$05E1` ≥ `$050C`, then `$DF13`; immortal, he stays). Tried in visit.ts and dropped: A every 24
  frames, Up every 4th frame (falls at 582), lifting him out (`$05E0/$05E1`: frozen), skipping a kind-
  `$24` object's scroll stop (`$FB2A-$FB3E`), pinning the scroll limit `$05D4`, and moving the camera
  `$03E2:$03E1` by a poke (RAM moves, the PPU's scroll stays at 637: the frame's scroll comes from
  elsewhere while he falls). Next: find what puts the hero in the falling state (a pit object? `$050B`
  `$E43A`) and skip it. Level 3's record 4 (`26 00 C0 C1`, kind `$26`) may be a door to camera 1536.
- **Level 1's piles** (map 1728-2015): no level-1 record leads there (kind `$26` record 1 has `FF`).
- **Scenes 7-14** (caves, and level 5's map from the left): drawn by `src/render.ts` into
  `runs/maps/`, not in maps.json; the object kind `$1C` (`$E721`, next scene = this one + 1) and the
  debug pad (`$05CF` set, B+Select: `$FD98`, scene + 1 up to 14) are the only ways found to them.
- **Levels 2-6 do not end** under visit.ts (no level-end entry matched yet: `$E4B0`, `$E51C`, `$E561`,
  `$E600`, `$E857`, `$E96A`, `$EA6D`); level 2 is fully scrolled at 768, level 5 waits at camera 0.
- The cave maps' place (scenes 7-14).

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
- **The walk**: level 3 past camera 637 (the pit), levels 2-6 to their ends (§6 Open).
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
