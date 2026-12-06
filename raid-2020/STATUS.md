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

### Open (the effort cap was reached here)

- **Levels 2-6 are entered but not finished** by visit.ts (`--max` frames, no end): level 2 stops at
  camera 768 (hero x `$E0`: the "small dock"? no `door` known), level 3 at 637: **the street has pits**
  — the hero's feet `$05E1` (= y + `$20`) reach the level's floor limit `$050C` (`$C1` on level 3) at
  hero x `$8E`, y `$A1`, the fall test `$DC4B` calls `$DF13`, and with the death skipped he stays in the
  pit, no pad moves him (`level-end-try.ts 1900 400 … --level 3`); without help he dies first at
  camera 397 (lives 3 → 2, the level restarts at camera 0: `visit.ts 3 --mortal --cells 505,5e1,50c`).
  The walk must jump there (A untried) or the fall test be skipped as well, level 4's camera moves both ways (0-506, `$03E2/$03FC` may not be
  its camera: a shooter), level 5 starts at camera 1 536 (page 6) and moves 8 px (rooms behind its EXIT
  doors?), level 6 stays at 0 (one screen). Each level's end entry (`$E4B0`, `$E51C`, `$E561`,
  `$E600`, `$E857`, `$E96A`, `$EA6D`) is to be matched to its level.
- Rooms/doors (level 1's first shed has a door too; level 5's EXIT doors), and whether the field ever
  scrolls vertically, are not yet proved.
