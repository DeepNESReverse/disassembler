# The Terminator — status

Made by /game-v2 on 2026-12-05 (`~/disassembler/game-kit/bin/new-game.mjs`). Each section's claims are
proved by an experiment in `src/experiments/` or a kit tool (`libs/kit/src/`).

## 1. The cartridge and the TAS

- **The cartridge** (read in place, never copied): `~/roms/dendy/nes/Terminator, The (USA, Europe).nes`
  - NES 2.0 header: mapper 4, submapper 0, PRG 128 KB, CHR 128 KB, horizontal mirroring.
  - The whole file: SHA-1 `aa97b923de879b42dd70d00335c8196cff38d6a8`, MD5 `0b644a48b28649c8ca5988fe9190cc7e`.
  - PRG+CHR: SHA-1 `b57c4e9ce3212f4e75b71a733ff2907970521d40`, MD5 `81bdec267b0a1793e2af6b4d9f236148`.
  - The machine: the kit's defaults (FCEUX gives this board PRG RAM).
- **The TAS**: `fceux/akheon-terminator.fm2` — TASVideos [1725M](https://tasvideos.org/1725M), by AKheon.
  - 22741 frames; rerecords 14084; emulator 21040.
  - Its romChecksum `base64:gb3sJnsKF5Pir2tNnyNhSA==`: **this cartridge's PRG+CHR**.
  - The ROM it names: Terminator, The (U).

## 2. The capture

- `capture.sh` (2026-12-05): frames 1..22741 = the movie's length (`fceux/movie_capture.play.txt`,
  47 MB, gitignored).
- The stage cell: `$001E` (`capture-areas.ts --find`: 13 changes, all up) — `$9F` at frame 742, then
  `$A0 A1 A2 A3 A4 A5 A6 A7 A8 AC AE AF`; game.json `maps.levelCell` "1e". What its values mean is §4's.
- Where the run goes (`run-stills.ts --after 90`, runs/stills): ruins with pipes (`$9F-$A1`), a drive past
  a fence and a tank (`$A2/$A3`), city interiors (`$A4-$A6`), a top-down car chase (`$A7`), a yellow
  interior (`$A8`), a second top-down chase (`$AC`), the factory to the endoskeleton (`$AE/$AF`): the
  whole game. The stages' own names come in §4.

## 3. In step

- `npm run sync -- --quiet` (kit defaults, no flags): **off 0: first bad frame 3362, bad frames 38 of
  22739** — every one a single cell on a single frame that comes back the next frame
  (`--json runs/sync.json`, perFrame). `new Run(); run.to(f)` is FCEUX's game after movie frame f.

## 4. The levels from the cartridge

- **The records** (`src/level.ts`, `src/experiments/level-records.ts`): 17 level records of 40 bytes
  at PRG `$002F6`, read by the loader at `$E7F5`; the TAS loads all 17 in order (record `$0B` four
  times: its four rooms, shown one at a time — the camera at 0, 256, 512, 768+; maps.ts TOP_ROOMS). `$0537` = the record's number
  (its byte +7): the page's level cell (game.json `maps.levelCell` "537"; `$001E` of §2 is the
  record's byte +21, the high byte of a pointer).
- **A column** (`$C6C4`, `$C868`): a relative word table at the record's +10, the column's bits MSB
  first as 27 (33 in a vertical record) exp-Golomb-like codes into a 256-entry dictionary (+8);
  the first symbol is the column's run mark (`mark n t` = n tiles t). 26 tiles: nametable rows 4-29
  (the status bar is rows 0-3). Attributes: a word table at +12, 7 bytes a 32-px column (8 a row).
  Palette: 16 bytes at +25. CHR: R0/R1 = +1/+2. Mode +24: 0 horizontal, 1 vertical (records `$0C`,
  `$0E`, the top-down chases, rows top to bottom).
  `src/experiments/column-match.ts 1000 0`: 53 of 64 nametable columns are decoded columns whole
  (the rest not drawn yet).
- **The camera** (`src/camera.ts`, `camera-find.ts`): `$0738/$0739`, moved to the scroll of line 40
  (mod 256 / 240); a vertical record's field top is 134 px above it. `src/check.ts` over the run:
  **20 084 of 22 332 frames in play at 90 % or more**; the rest: the loads between records (17-33
  frames each), the title before the first load, record 3's first 170 frames (columns not drawn yet
  after the jump in), the drives `$05-$07` (parallax: the ground scrolls apart from the fence),
  record `$0B`'s second room, a few frames of `$0D` (85 %).
- **Record `$0B`'s second room in the TAS** (frames 11 579-11 784): the game does not draw its columns
  (32-63); the nametable keeps record `$0A`'s last screen (the escalator, "ROOF 4": 32 of 64 nametable
  columns are record `$0A`'s whole, frame 11 700) under record `$0B`'s tiles — garbage on screen. Not
  known why the drawing is skipped (the user, 2026-12-05: the TAS only takes a short way down to a
  ladder; in a longplay the room looks as the cartridge has it). The map draws it from the cartridge.
- **No level names**: the game shows six story texts between its parts (PRG `$133F9-$13550`,
  `story-texts.ts`: frames 692, 6 948, 12 527, 14 902, 16 059; the factory's after `$0F`'s load) and
  numbers nothing. The page's 14 levels (`src/maps.ts`) are grouped by them; the underground records
  0-3 glued one over another (the hero leaves each at its top and comes into the next at its bottom,
  same x; no shared rows). Named by the texts' words (the user's choice): The Skynet base (parts
  1-5), Los Angeles, 1984 (1-4), Hot pursuit, The police station, Get out of here, The factory (1-2).
- **The drives** (records 5, 6): 128 columns (4096 px) of one fence-and-helicopter stretch over and
  over, as the cartridge has them (the user: fine as the game holds it). The sky band (screen lines
  31-81) scrolls apart from the ground (lines 82-239, = `$0738`): frame 5 400 sky 16 / ground 100,
  frame 5 500 345 / 319 — the camera window's sky does not sit on the map's.
- **Shown** (src/place.ts): a level is loaded once `$05BF/$05C0` holds any record's column table (the
  TAS's ladder skip loads record 1's pointers in record 2, frames 2 508-2 678), and a frame stands on
  the map from 30 % of the field (the half-drawn room after the skip, record 3). The sewer under the
  ruins at x 1264 (maps.ts). take-pack: 21 025 of 22 741 frames on the maps.
- **The hero**: `$05D9/$05DA` his x on the record's map, `$05E6` his screen y (horizontal records).

## 6. Cheats (for the workshop's player; cheats.json from src/cheats.ts, src/experiments/cheats-prove.ts)

- **Start at a part**: `$0537` held (17 picks, named as the maps). The game starts the record `$0537`
  names ($803C, the table at $BE2D; $B5A7 clears it at power-on): held at 11, the TAS's start loads
  record 11's first room (its 32 columns whole). Held, the part comes again when it ends — so the
  cheat is now Genie codes instead (2026-12-06): $803C takes the part from the table at $BE2D (bank
  1; 3 bytes a part: the record's address, then the story text's number or $FF) and a new game reads
  row 0 only (addr-reads: $BE2D bank 1 read once); row 0 made part N's — up to three codes, compare
  row 0's F6 82 00 — and the part's record sets $0537 itself ($E826), so the game goes on from there
  (records 4, 8, 11, 13, 16: power-on, Start at 1 150 and 1 500 → the part's camera and $0537 held
  to 2 700). A first try on power-on's `LDA #$00` at $B5A5 broke the game: that A also clears
  $051C-$05BD in a loop ($B5A7), so it filled them with the part's number (back to the title).
- **The known codes** (fceux/KNOWN-CODES.md: GameHacking.org's page of this cartridge, CRC32 6272C549;
  src/experiments/known-codes.ts; every address's reads over the whole run by bank in
  out/known-addr-reads.txt — each compare byte its own bank's alone): pits GYUNLNNN ($0701 $7C not $FF
  after a fall below y $E9), grenades SXVYIEVK and 055B:63 ($055B never under 8 over 100-4 000; it
  is the grenades, 8 → 4 by 1 199), health SXNLNESE and 0701:7F (the lowest $7F against $6F at the
  TAS's hit, 2 178; 0701:6F holds 7 hearts), invincibility ATKSZPIA KGKSAOOU APEVAYEI (the same),
  lives SZXAGEVK and 0532:1B (the hero weakened at 2 170 dies at 2 178: $0532 27 → 26 without, 27
  with), weapons IEOLGGZA ($0526 5 not 2 at 1 200), skip APSAPPEI AUKALPEY (Start at 1 500 → record
  1). Jump in midair AANSEYLA: its compare holds ($DF78, bank 14), the effect not reproduced (pads given
  to the run moved nobody at 1 500, 7 000, 7 300, 7 800, 9 800) — left out. The "No damage" of ours was
  VisitntX's 0701:7F: credited to them now (`health-ram`).
- **The Hacks chapter** (src/hacks.ts → ~/xrom/public/hacks/terminator-the): nine hacks, a clip each.
- **No damage**: `$0701` held at $7F — the health, 8 hearts of $10 ($B576 and $B8F7 take $10 a hit);
  frame 2 200 of the TAS: a heart lost without, all 8 full with. Found by hand in the player's
  recorded screens (127 → 111 → … → 15, a heart emptied each time). `$055B` is not the health (8 → 4
  over the TAS's start, no heart lost; likely the grenades).
- **One hit kills**: `EAXUOKAP EAKUOUTP` — the hero's hits take $80, not $18 ($BC25-$BC2A, a punch or
  a kick) / $1E ($BB34-$BB4A), from the struck one's health `$0701,Y` (every object's: `$0701` the
  hero's, a policeman comes with $4F at $B4D3: four punches); under 0 is dead ($B1EE, $B813: BMI).
  The TAS's first punch on a policeman, frame 7 313: $4F → $37 without, → $CF with (codes on from 7 300).
  Shots in 2029 kill at once with it too.
- **Record 11's second room by hand** (the user, 2026-12-05, "Record screens" in the player, ~/.cache/
  xrom-player/snapshots/…/2026-12-05T19-31-53-475Z.jsonl, src/experiments/snapshots-check.ts): at the
  camera 256 (frame 4 744 on) all 32 of the room's columns stand whole in the nametables — the room
  is as the map draws it from the cartridge; the TAS's garbage is that run's own. The second session
  (2026-12-05T19-40-46-968Z.jsonl, with no damage): all four rooms (the camera at 0, 256, 512, 768)
  and the street to 894, 32 of 32 columns whole at every stop.
- **The page shows those rooms drawn** (the user: "a normal run, not the garbage"): on the frames the TAS
  shows a room undrawn (record 11's second room, 11 579-11 784; record 3's first, 2 679-2 850) the
  packed field is the cartridge's room at the camera (src/place.ts UNDRAWN, the kit's `patch`); the
  sprites and the status bar are the TAS's. The run itself is untouched (take-pack: 21 231 frames on
  the maps).

- **The police station** (record 13; the user's runs 2026-12-05T19-40-46-968Z and 20-57-14-570Z): the
  corridor drawn twice (0-1535, 1536-3071; 131 of 192 columns the same); the hall's three screens are
  passages from a door of one copy to that door of the other (portraits 1456/2992, lift 1184/2720,
  burning door 672/2208); the door at 1520/3056 leads into the desk (4096) from the first copy and the
  fire (4352) from the second; the portraits' passage has a door into the desk (x 222 in it); the
  cabinets (3840) not seen yet. Drawn in 3D: src/play/police-3d.html (the TAS played on it).
- **An impossible corner** (the user, 2026-12-05, in the 3D sketch): the desk entered from the portraits'
  passage (its door at x 1456, 32 px from the passage's front end) and the fire entered from the
  corridor's door (x 1520) take the same corner of the building (x 1456-1660, depth −200…0, each room
  as large as its door): one goes through the other. With the walls set the passage's length (256)
  apart — an assumption, the game sets no such distance — the doors stand too close for both rooms.
- **Every door gone into headless** (src/experiments/room-shots.ts; the hero is object 0: x $0659/$064D,
  y $0671, on screen $0521; put at a door, Up held): start half 225↑ desk, 993↑ fire, 497↓ cabinets,
  1521↓ fire, 481↑ ↔ 1505↑ stairs, 1009↓ ↔ other 465↑ stairs; other half 225↑ cabinets, 993↑ cabinets,
  1505↑ fire, 497↓ / 1009↓ / 1521↓ desk; the lifts 728↑ ↔ 728↑; the passages' doors (222): portraits
  and lift desk, burning door cabinets. Each room's screen taken with its things (the hearts differ
  door to door): out/levels/rooms/*.png + rooms.json, drawn behind its door in the 3D sketch.

## 7. xrom (2026-12-06)

- Run and Maps by the kit's finish (libs/kit/bin/finish.mjs); the art by xrom's scripts/game-art.mjs
  (recipe `terminator-the`: the logo's hollow letters kept by `cutBlack`, the font the story text's
  letters, CHR bank $4B — the text is drawn below line 184 from $12800, the MMC3 switched mid-frame).
- **3D** (the user: a chapter where one turns the camera and shows or hides rooms and things):
  src/public-3d.ts → ~/xrom/public/maps/terminator-the/3d/ (index.html the police station, la.html Los
  Angeles), run after the kit's public.ts. The pages are src/play/police-3d.html and la-3d.html,
  PUBLIC-aware (the adapter's `PUBLIC`: paths beside the maps, no play-here button, no door marks);
  Space or Shift + drag moves the scene along (the user's wording: "Shift with Space").


## 8. What this run cost (/game-v2 in one session; 2026-12-05/06)

Measured from the session's transcript as COST.md, Sky Shark's §6 and Alfred Chicken's §6 (turns =
model calls, context = tokens read per call; no subagents). Maps with the user's shaping, the police
station and Los Angeles in 3D, the cheats (known codes + ours, clips), xrom's Run, Maps, 3D and Hacks;
no objects (the user's choice).

| Part | Turns | Mean / peak context | Tokens read | Output |
|---|---|---|---|---|
| Main session (from the link to the xrom commit) | 893 | 470k / 966k | 419.6 M | 629k |

About $117-134 at the earlier runs' ratio ($0.28-0.32 per million read). Wall clock 9.6 h, active
5.9 h (gaps over 15 min cut). Against the others: Alfred Chicken (maps only) 291 turns, ~$15; Sky Shark
355 turns, $27-30; COST.md's dearest old /game, The Punisher, 825 turns, 10.8 h, $103 — this run is
the dearest yet. Where it went: not the kit's mechanical part (capture, sync, pack, finish were quick)
but the work no skill covers — the maps shaped with the user screen by screen (Los Angeles' overlapping
building, the TAS's undrawn rooms redrawn, the seams), and the police station's 3D scene built by hand
over dozens of rounds (doors, passages, rooms, live play beside it); then the hacks. One session carried
it all: the context stayed near 0.5-1 M a call (two compactions), so every turn re-read that. Next
time: a fresh session (or /compact) at each phase change — maps done, 3D, hacks — would cut the
tokens read several times over for the same work.
