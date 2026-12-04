# Predator (USA) — status

Every claim here is from the cartridge, with the experiment that shows it.

## 1. The cartridge is the TAS's

- `~/roms/dendy/nes/Predator (USA).nes`: Activision, mapper 1 (MMC1, SxROM), PRG 128 KB (eight 16 KB
  banks, the last fixed at `$C000`), CHR 128 KB, an NES 2.0 header (`4E 45 53 1A 08 10 10 08 … 01`).
  - Whole file SHA-1 `3a297b593053d6571db576d4c626ce9cc686ff27`, MD5 `a0632483bb8d65e25d87f6e1303b3876`.
  - PRG+CHR SHA-1 `89bb4eb23ad71ff3e1ddc0c7957c09309c93e11f`, MD5 `4aee9ad0ab740224fa4b2a624049d596`.
- **The TAS.** TASVideos publication 6861M, "NES Predator by Tompa in 13:28.968" (the game's only
  movie class: baseline, any%), https://tasvideos.org/6861M. BizHawk 2.10 (NesHawk, board SxROM),
  48 618 frames, 40 648 rerecords, one pad, no reset. It lists "Predator (U) [!].nes", SHA-1
  `48E6610A4A3DB096AA9B5D386EAB7F359318086D`: the same PRG+CHR under a plain iNES 1 header
  (`4E 45 53 1A 08 10 10 00` and zeros). FCEUX gets that file, written outside every repo:
  `~/roms/tas/Predator (USA) (iNES).nes` (MD5 `225caaf558830748d3ae8d8735c0c013`).
- The bk2 itself is kept: `fceux/tompa-predator-nes.bk2`.

## 2. The capture — FCEUX, unattended

`src/bk2-to-fm2.ts` (Bart vs. the World's converter) writes `fceux/tompa-predator.fm2` from the
bk2's Input Log:

    LEAD=1 MEND=11500:1,31000:1 node … src/bk2-to-fm2.ts "Input Log.txt" fceux/tompa-predator.fm2

- **One empty frame in front** (`LEAD=1`), as Bart's: with none FCEUX missed the title's Start and
  the game sat in its attract loop to the end (`$00B2`/`$00B4` repeating every 2 640 frames).
- **Two more empty frames inside** (`MEND`): NesHawk counts a frame more than FCEUX twice.
  With `LEAD=1` alone FCEUX plays stages 1-4 and the first big stage, then the hero falls into a pit
  in stage 5 (about frame 11 740) and loses all four lives (`$0504`: frames 11 954, 12 550, 13 094,
  13 560; game over, the title).
  - `src/experiments/shift-search.ts` tries one frame put in (or taken out) at each cut and plays
    until a life is lost. A frame put in anywhere between 11 420 and 11 620 — the first big
    stage's end and stage 5's card (`$000D` `$80 → $04` on frame 11 493) — saves him, and
    `src/experiments/shift-play.ts` shows every such cut gives the same run to the end: it goes on
    to stage `$13` and dies there (33 113 on).
  - The second: one frame put in at 31 000 or 31 200, before stage `$13` starts (31 156). Cuts in
    stage `$84` kill him in it; a frame taken out at 31 400-31 600 instead survives the first
    1 300 frames but loses all lives in stage `$13` later.
  - Both are where a stage is loaded, so most likely one of the two emulators finishes a load a
    frame later; the input there is not read, which is why any cut in the stretch does the same.
- `capture.sh` played the mended movie in about a minute: `fceux/movie_capture.play.txt`, frames
  1-48 621, 13 958 of them lag frames. **The movie finishes the game in FCEUX** with all four lives:

  | frames | `$000D` |
  | --- | --- |
  | 188 / 1 934 / 3 314 / 5 340 | `00` / `01` / `02` / `03` |
  | 7 963 | `80` (big stage) |
  | 11 493 / 12 217 | `04` / `05` |
  | 13 972 | `81` |
  | 17 429 / 18 846 / 19 828 | `07` / `08` / `09` |
  | 21 272 | `82` |
  | 24 988 / 26 318 | `0C` / `12` |
  | 27 704 | `84` |
  | 31 156 / 32 294 / 33 054 / 35 584 | `13` / `17` / `18` / `19` |
  | 37 025 | `85` |
  | 40 580 / 42 031 / 42 735 / 44 675 | `1A` / `1B` / `1C` / `1D` |

  The stages the TAS skips are the game's warps. After `1D` the ending plays ("the Predator
  reveals…", the explosion, "stands Major Schaefer"; `src/experiments/stills.ts`).

RAM found so far: the stage `$000D` (bit 7: a big stage), the lives `$0504`, the frame counter
`$0510` (the main loop waits for it to change at `$F404 CMP $0510 / BEQ`, nothing counted there:
`src/experiments/idle-loop.ts`).

## 3. The TAS plays on the headless NES in step with FCEUX

**Result.** `src/sync.ts --off 0 --at240`: **23 of 48 619 frames differ, one cell each, and the next
frame is the same again** (cells the game writes at the very end of a frame: `$05E0`, `$03D2-$03D8`,
four in the sprite page). No cell is ignored. `Run` (`src/run.ts`, `FIRST = 0`): `new Run();
run.to(f)` is the game as FCEUX had it after movie frame f.

The machine is Menace Beach's `src/machine.ts` (FCEUX's power-on, its dot clock, its `$2002`, its
sprite-0 hit), with two changes:

- **`$2000` clears the flags FCEUX has cleared.** The machine clears the vblank and sprite-0 flags
  lazily (`clearAt`: on a `$2002` read or at the next frame), but a `$2000` write that turns the NMI
  on reads the vblank flag too. Predator turns the NMI off and on all through its main loop
  (`$F2C5`/`$F2D7`); on movie frame 6 565 such a write early in line 261 pulled a second NMI in one
  frame here (`src/experiments/nmi-writes.ts`, `src/experiments/wait-margin.ts`). Without the fix
  this NES ran a frame ahead of FCEUX over 6 566-7 413 and from 42 150 to the end (`$0510` one more).
- **PRG RAM at `$6000-$7FFF`, not the open bus.** FCEUX gives its MMC1 board 8 KB of PRG RAM, zero at
  power-on. The sound code subtracts two pointers through a stale one (`$81D8-$81F1`, bank 5, stored
  to `$0699,Y`) and reads `$7FFD-$7FFE` from movie frame 4 193 on
  (`src/experiments/sound-reads.ts`): FCEUX read `$00`, the open bus `$7F`, and `$06A1/$06A2` parted
  for the rest of the run.

## 4. The stages in the cartridge (`src/level.ts`)

- **The column builder** (`$C811`-`$C8C0`, fixed bank) draws 32-px columns ahead of the camera
  `$16:$15` (at camera + `$170` going right, − `$80` going left, `$07A9`; `$C7B4`) into the buffer
  `$53-$84`, which the NMI copies down two nametable columns (`$EFA4`-`$F0D4`, rows 4-29) — found
  with `src/vram-origins.ts` and `src/who-writes.ts` on frames 600-700.
- **A column record** is 16 bytes at `$1A/$1B + 16 × (x / 32)`; bytes 2-14 are its 13 blocks top to
  bottom. A block is 32 × 16 px: metatile `id` on the left, `id + 1` on the right, four tile numbers
  each at `$18/$19 + 4 × metatile` (top left, bottom left, top right, bottom right). Attributes: 8
  bytes per column at `$1C/$1D + 8 × (x / 32)`, bytes 1-7 to attribute rows 1-7 (`$C8C1`).
- **The stage records** (`$E252` loads one; `$C165` points `$4B/$4C` at the first, `$FA7C`) lie in the
  fixed bank; level.ts' header has them byte by byte. The width mask (byte 1, `$0587`) and the
  sections less one (byte 0, `$0588`) always make 2048 px: a stage is one 2048-px section, two of
  1024, four of 512 or eight of 256; a section's pointers are 4 bytes each from byte 27
  (`$E26E`, `$17` the section). Each layout bank (0-2) holds ten 0x600-byte slots and the blocks at
  `$BC00`. `src/experiments/stage-pointers.ts`, `stage-banks.ts`, `records-on-run.ts`.
- **The sections are rooms**: the stage moves `$17` and loads another section when the hero leaves
  one (stage 4, `$000D` = 3: the run enters sections 0, 1, 2, 3 on frames 5 460, 6 026, 6 505,
  6 579, then climbs back through 2, 3, 1, 2 to 0; `out/levels/run-marks.json`). There is no vertical
  scrolling.
- **The palette** is the fade-in script's held step (bank 6, `$0507`, 17-byte steps, the last held
  255 frames); the background is drawn from the CHR half at PPU `$1000` (`$2000` = `$B4`), the 4 KB
  bank of record byte 5. Byte 12 is the music, not the palette (`$F4E1` loads eight channel
  pointers from bank 5).
- **The graph.** Each record has two ways out (bytes 19-20, 21-22: the second a warp). A way out can
  lead to a big stage, through a `$FE` record or straight into the chain at `$FE7A` (7 bytes an
  entry: `$FF`, the big stage's number, a kind, the next record). Walking it (`walk()`) gives all
  thirty stages `$00-$1D` and the six big stages `$80-$85`; the TAS plays 19 stages and 5 big ones.
- **Names.** The game names a stage only by its number on the card before it: "STAGE 5" for
  `$000D` = 4 (frame 11 540), "BIG MODE 1" for `$80` (frame 7 990) — sprites over a starry
  picture, not text in the nametable. The maps are "Stage 1"-"Stage 30".
- **The big stages** are one-screen arenas (`$0511` = 4): a plain colour and a scrolling floor,
  the big hero drawn in the background's own tiles (`src/experiments/big-nametables.ts`, frames
  8 100-38 000). There is no map to draw; the page's run passes them by.

## 5. The maps against the game

- **The run** (`src/check.ts`, every frame of the run, two points near each tile's corners, in
  play: `$0511` = 2, 5 on a stage's card): all 19 stages the TAS plays, every section it enters:
  **26 108 frames, 21.2 million tiles, all the map's but 11 546 on five stretches**. Those five
  are the only blocks the game changes in play: `$E0A0`-`$E0BF` stores block `$FE` (empty) into the
  column cache `$0300-$04FF` (`$DF62`) and `$F2F8` redraws that block (`$F29F`-`$F2BD`) — on frames
  4 181 (stage 3), 12 615 (stage 6), 32 997 (stage 24), 44 200 (stage 29) and 46 430 (stage 30)
  (`src/experiments/block-clears.ts`). The maps show the stages before them.
- **Every section, by visiting it** (`src/experiments/visit-stages.ts`): each of the 53 sections
  of the 30 stages entered as the game enters one (its record put in `$4B/$4C` at `$C1F0`/`$E252`,
  the section in `$17`), the lives held, the hero held left and high (`$EE`, `$EF` = `$40`: the
  game's camera stays, he never falls), the builder's side held to the way the camera goes
  (`$07A9`), the camera moved 1 px a frame from the start to the left end and on to the right end:
  **51 421 frames, 40.3 million tiles, none different.** Every tile column of every section is
  seen but column 1 (x 8-15), never on screen at the left end. Moving the camera 2 px a frame with
  the hero free let the game's own camera move too and the builder miss columns: stages 2 and 8,
  proven by the run, then differed in 2 % of tiles.
- So all thirty maps are the game's: nineteen on the run and all thirty by visiting.

## 6. The page

- `src/play/` on port 4391 (launch.json "maps-predator"): the shared maps page with the run over
  each stage. `src/take-pack.ts` also writes `out/levels/run-marks.json`: each stage's span of the
  run (the slider is over the stage before the run is played) and the frame the run first enters each
  section; a stage of several sections has a mark and the section's name on the slider there (stages
  4, 5, 24, 28, 30), a click on the name takes the run there. Checked in the browser on stages 1, 4
  and 24 (2026-12-04): the field sits on the map, the marks seek.

## 7. Objects and items in the stage's columns

- **The object slots**: eight of 12 bytes from `$05E4` (x low `& $F0`, x high, y, the kind `$05E7`,
  …), the busy ones a bit each in `$05E3`; the drawer walks them (`$E543`-`$E566`, the mask
  `$F5A9,Y`). **The item slots**: four of 8 bytes from `$0100` (the stack page's bottom: x, x high,
  y, the kind `$0103`, …), busy bits in `$051B` (`$C94E`-`$C9B6`).
- **Both are in the column records.** Bytes 0-1 of a 32-px column's record (level.ts reads bytes
  2-14) are one thing standing in that column: byte 0 `$D0 + kind` an object, `$C0 + kind` an item,
  byte 1 `$F0 + row` (16-px rows); `$FF $FF` or `$FE $FE` nothing. The column builder copies bytes
  0-1 into the block cache for the column's left 16 px (`$C86A`-`$C875`); `$E33E` reads them back
  when the column comes on, `$C929` sends `$C0-$CF` to the item spawner (`$C935` → `$C98B`) and
  `$E390` `$D0-$EF` to the object spawner (`$E3A5` → `$E440`), the y from byte 1 (`$E39C`).
- **Every spawn of the run is a column's** (`src/experiments/object-columns.ts`): 409 objects spawn
  on the run, all 409 from the column of their stage and section with the kind and row its bytes
  0-1 say (22 kinds, 0-`$15`).
- **Census** (to become `src/objects.ts`): 801 columns of the 30 stages carry
  something, 749 of them an object (`$D0-$E5`: 22 kinds, `$D3` the most, 95) or an item (`$C0-$C6`:
  92); the other 52 are `$FE $FE`.
- An item is the box the hero opens for a weapon (frame 3 920, stage 3: the box on the right, the
  status bar "ITEM-PUNCH" — the status bar is sprites, not the nametable).

## 8. The sections are floors of one stage: glued

- **How the game moves between them** (`$DFB9`-`$E007`, fixed bank): the hero's screen y `$EF` past
  the field's bottom (`$CA`-`$D0`) takes `$17` one on (unless it is the last, `$0588`) and `$EF` −
  `$C6`; above its top, one back and `$EF` + `$BA` (or `$C6`). The camera's x stays: the section
  under is under at the same x. On the run (`src/experiments/section-moves.ts`) every change is so:
  stage 4 down 1 → 2 → 3 → 4 (hero y 200 → 4, 201 → 7, 199 → 5) and back up 4 → 3 → 2 → 1 (y 0 →
  186), stage 5 down 1 → 2 (198 → 4), x the same each time.
- **Where they meet**: shifting by 198 down and 186 up, the game puts section k + 1's top 192 px
  under k's, and the tiles agree: k's last two tile rows (one 16-px block row) are k + 1's first two
  at 100 % on 13 of the 24 seams and 63-97 % on ten more (`/private` overlap count; the rest of
  those rows differ in a few blocks). Only stage 12's sections 1/2 share nothing there (section 1
  ends in a solid floor row; the stage starts in section 8 and is climbed up; the TAS skips it).
- So the maps glue every section under the one before it at 192 px (`render.ts` `STEP`), the lower
  section drawn over the shared row; stage pictures are 192 × (sections − 1) + 208 high.

## 9. The kinds: pictures and names

- **Pictures** (`src/objects-table.ts` → `out/levels/kinds.json`, `kinds/<id>.png`): the run's
  frames, each sprite given to its slot by the drawer's own state — the object drawer
  (`$E5A3`-`$E6FF`, fixed bank) lays a slot's sprites with `$0646` = 12 × slot, the item box drawer
  (`$CA30`-`$CA8E`) with Y = 8 × slot; drawn with the CHR the mapper maps at line 100 and the frame's
  sprite colours, the commonest look wholly on the field. 27 kinds: objects `$00`-`$13` and all
  seven item boxes. Objects `$14` (placed once, stage 30) and `$15` (twelve times, near a stage's
  right end) spawn on the run (1 and 6 times) but draw no sprite.
- **The status bar is the nametable's row 3** ("LIFE ▮▮▮… ITEM-PUNCH L-4"), its own font: `$E5` = A
  … `$FE` = Z, `$DB` = 0, `$AB` = "-", `$BF`/`$BE` a full / empty LIFE segment.
- **The item boxes** (`src/kind-names.ts`): `$CB01` holds seven handler addresses, one a kind
  (`$CB0F`, `$CB31`, `$CB53`, `$CB75`, `$CB97`, `$CBC1`, `$CBE6`). Kinds 0-3 set `$051F` = `$80` +
  the weapon, and the weapon `$07BA` names itself in the bar from the 8-byte names at `$C30D`
  (`$C300`): **PUNCH, MC.GUN, PINE, LASER** — the game's own names. On the run `$07BA` becomes 3,
  2, 3, 3, 1 (frames 4 174, 5 587, 6 645, 12 611, 19 612; `$D45F`); a stage's record byte 2 sets it
  back at its start (`$E1F1`). Kind 4: lives `$0504` + 1 (at most 9). Kind 5: `$0C` + 1 (at most
  10), kind 6: `$0C` = 10 — `$0C` is the LIFE bar's segments (10 on frame 400, 8 on 3 920, 4 on
  44 000, as many `$BF` in row 3).
- The enemies have no names in the game; theirs are by their pictures.
- On the page (`src/play/`, the "objects" switch): every column's thing where its sprites start
  (the slot's x, y + 1, less the 32 lines of the status bar; `src/objects.ts` → `objects.json`),
  its name on hover. Checked on stage 1: the grenade box at x 320, y 129 is where frame 520 shows
  its sprites (screen 41, 161, camera 279).

## 10. Hacks: the known codes first, then ours

- **Gathered** (`fceux/KNOWN-CODES.md`): GameHacking.org's "Predator (USA)" (CRC32 `A7DE65E4` = our
  PRG+CHR), 26 Game Genie sets and 8 RAM ones, by author. TASVideos and Data Crystal have no page for
  the game (404); TCRF's could not be read.
- **Every Genie code meets its byte** on our cartridge, and on the whole run each address is read with
  its compare value from one bank only (`src/experiments/genie-banks.ts`): the two that could collide
  by their bytes (`$B6D1` in banks 5 and 6, `$AD15`/`$A4D7` in 4 and 6) are never read in the other
  bank; the addresses the run never reads (a life lost, self-destruct) are in the fixed bank.
- **Measured**, each from a frame of the run with and without (`src/experiments/known-codes.ts`):
  - a fall into a pit on stage 1 (`$EF` put to `$EC`: `$8802` empties the LIFE bar when `$EF` ≥ `$E8`,
    and `$CCCE` takes a life when it is empty): lives 4 → 3; with Galoob's infinite lives or
    "don't die in a pit" no life is lost; with `0504:09` held, 9;
  - the run's two hits after frame 843: LIFE 9 → 7; megaman_exe's infinite health keeps 9, `000C:0A`
    10; megaman_exe's "invincible" lets one hit through (9 → 8); `0010:01` changes nothing;
  - the weapon at stage 2's start: 0; with the two laser codes 3;
  - stage 1's jumps: the hero's highest `$EF` 33; with Galoob's mega jump 1; `07AF:08` changes nothing;
  - a new game: frame 307, stage 1, 4 lives; Galoob's "more lives" 8; Ramdemann's "final stage"
    stage 30; his "ending after the intro" never comes to play (not looked at further);
  - big mode 1: on frame 7 963, stage 5 on 11 493; skipped, stage 5 on 8 124; the big Predator one
    hit (Ramdemann) 10 820, `0396:00` held 10 787;
  - right held on stage 1 for 400 frames: x 628; walking through walls (Pugsy) 789;
  - `0646:01` ("no enemies"): 15 spawned and 5 048 object sprites laid on stage 1, as without;
  - the Predator (kind `$15`, its spawn on frame 7 407) and the final one (`$14`, 46 516): the hit
    points the spawner gives them (`$E463`-`$E468`, `$F8E4` + kind) 15 and 38; with Ramdemann's
    one-hit codes 1 and 1. With them the run's input no longer fits the fight, so the fights
    themselves are not measured.
- **Ours** (`src/experiments/stage-select.ts`): Ramdemann's final-stage code puts another stage
  record's address where `$C163 LDA #$7C` / `$C167 LDA #$FA` load the first one into `$4B/$4C`; the
  same with each of the thirty records (level.ts `walk()`): **every one of the 30 new games starts on
  the stage asked** (stage 30's code comes out Ramdemann's own). And Galoob's laser code
  (`$8859` `LDA #$0B` → `#$03`, `$885B` `STA $07AE` → `STA $07BA`) with 1 and 2: every life starts
  with the MC.GUN, the PINE (`$07BA` 1, 2 at stage 2).
- **cheats.json** (`src/cheats.ts`): the 14 known sets that work, credited, the three weapons a life
  can start with (pick "weapon"), the 29 stage selects (pick "stage"); every code in
  `fceux/GAME-GENIE.md`. Not in it: the three RAM codes that changed nothing, and the known codes not
  tried yet (Continue on the title, blinking hands, self-destruct ×2, hit anywhere, jump in mid air,
  moon jump, Select skips a stage, Dutch's colours, doors, invincible in big mode).

## 11. The hacks' clips

- `src/hacks.ts` (after Terminator 2's) → `out/hacks/` (for xrom's Hacks chapter: §7 puts them in
  `~/xrom/public/hacks/predator`): `hacks.json` and per hack a clip (mp4, ×2, 60 fps) and its poster.
  Each is the headless NES from a frame of the run with cheats.json's codes through the player's own
  `Cheats` (alien-3/src/play/cheats.ts): the game above, the hack below (or one row a variant).
- Every poster looked at; each shows what its code does, by numbers too:
  - stage select: a new game on stage 30; skip big mode: the stage 5 card where the game is in the arena;
  - infinite lives: the card after the death in the pit "LIVES 3" against "LIVES 4"; no death in a
    pit: Dutch stands, the LIFE bar full; 8 lives: "L-4" against "L-8";
  - infinite health: LIFE 7, 9 and 10 (the game, the Genie code, the RAM one); invincible (most
    hits): the hit on frame 991 takes the game's segment (8 → 7), none with the code;
  - mega jump: A held 40 frames, Dutch's highest `$EF` 50 (the game, on frame 461) against 0 (473);
    the first try showed nothing: its poster was taken before the jump's top and A was held only 20;
  - walk through walls: right held, x 628 against 789 on frame 800;
  - the weapon a life starts with: "ITEM-PUNCH", "-MC.GUN", "-PINE", "-LASER" in the four rows;
  - the big Predator: with the codes on from frame 7 900 (its hit points are given when it comes,
    so from 10 600 the one-hit code did nothing) big mode 1 ends on 10 820 (one hit) and 10 787
    (held `$0396`), the game's still fights on 10 900.
- **No clips** for the Predator's two one-hit codes: the Predator at a stage's end is cloaked (no
  sprite to see), and with the codes the run's input no longer fits the fight — the final one fought
  on where the game had already ended, the opposite of what the code does. Their measure is §10's.

## 12. The local xrom (not committed there, not pushed)

- `src/public.ts` (after Tiny Toon Adventures') → `~/xrom/public/maps/predator` (1.1 MB, no ROM):
  `cart.bin.gz` keeps 28 of the 128 1-KB CHR banks (those the run's frames are drawn from), no PRG;
  the run packed (`take.pack.gz`, 464 KB), the route, the slider's section marks, the objects layer,
  and `kinds.json` in the site's own table form (xrom's objectKinds.ts `Raw`: enemies, the Predators
  as bosses, the item boxes as gear, each kind's count and stages from the columns). Then xrom's
  `scripts/repack-maps-png.mjs`: 801 KB of pictures → 336 KB, the same pixels.
- `src/previews.ts` → `~/xrom/public/art/predator`: `run.mp4` + `run.png` (stage 1 on the run, frames
  600-900), `maps.webp` (stage 1 above stages 4 and 24's top floors), `objects.webp` (every pictured
  kind). The hacks (§11) copied to `~/xrom/public/hacks/predator`.
- xrom's `src/content/games.ts`: Predator (1989, developer Pack-In-Video — Wikipedia; Activision the
  North American publisher), chapters Run (Tompa's TAS 6861M credited), Maps, Hacks, Objects; es/ru
  texts in `src/content/i18n`. The art from the cartridge's own pieces, no character pictures
  (`src/art.py`): the word in the status bar's font, stage 1's map, the LASER box; the RELEASES row;
  a bio for Pack-In-Video (Wikipedia, `checked: false`). Queued 2026-12-04 by /deploy-queue: xrom
  07967bb, built clean (the first build failed: hacks.json lacked `needs`, `for`, `fceux`), not
  pushed. Not seen in a browser: the running dev server on :4100 lists the games when it starts.

## 13. The cards between the stages

- Between two stages the game fades the field out, loads the next stage (`$0511` = 3), shows its
  card (`$0511` = 5: "STAGE n / LIVES n" with a picture, ~90 frames — 1 935-2 027 before stage 2),
  loads again and fades the stage in (frame trace of 1 880-2 100). The page showed the stage from its
  first frame on the map, so between stages only black was seen.
- Now a stage's span starts at its load: `take-pack.ts` gives the card and load frames their stage
  (only after a load of that stage: the title screen is mode 5 with `$000D` = 0 too, frames 4-187),
  and the page (`player.js`) plays them with the window where the stage begins. Spans: stage 1 from
  188, stage 2 from 1 934, stage 5 from 11 493. Checked in the browser: stage 3's card on frames
  3 378-3 398 in the window (4-5 colours where there was 1). The site's `cart.bin.gz` keeps 52 CHR
  banks now (the cards'), not 28.
