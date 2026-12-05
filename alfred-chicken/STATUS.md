# Alfred Chicken — status

Made by /game-v2 on 2026-12-05 (`~/disassembler/game-kit/bin/new-game.mjs`). Each section's claims are
proved by an experiment in `src/experiments/` or a kit tool (`libs/kit/src/`).

## 1. The cartridge and the TAS

- **The cartridge** (read in place, never copied): `~/roms/dendy/nes/Alfred Chicken (USA).nes`
  - NES 2.0 header: mapper 2, submapper 2, PRG 128 KB, CHR RAM, horizontal mirroring.
  - The whole file: SHA-1 `a912e553b44ab419ba32c53d857a7e741fb59fff`, MD5 `a3ebdac6daf7297c431f8468da953c41`.
  - PRG+CHR: SHA-1 `aadca8dc793cd310fa0d1fe78ff1c8efd3dde843`, MD5 `2eecae9e49165a67f2015cbe946dcc98`.
  - The machine: `openBus` on (this board has no PRG RAM at `$6000-$7FFF` in FCEUX).
- **The TAS**: `fceux/induviel-alfred-chicken.fm2` — TASVideos [5767M](https://tasvideos.org/5767M), by Induviel.
  - 41010 frames; rerecords 0; emulator 22020.
  - Its romChecksum `base64:LuyunkkWWmfyAVy+lG3MmA==`: **this cartridge's PRG+CHR**.
  - The ROM it names: Alfred Chicken (USA).
  - The publication is a BizHawk movie (BizHawk 2.9.1, NesHawk, board UxROM, 41 009 input rows,
    13 012 rerecords; it obsoletes 3459M by link_7777). Kept: `fceux/induviel-alfredchicken-nes.bk2`.
  - The bk2's SHA-1 `c1bc357fce0aee0973e8d1f7aac75a68d52bea02` is this PRG+CHR behind a plain iNES
    header (`4E45531A 08 00 20 00 00…`). FCEUX gets that file, written outside every repo:
    `~/roms/tas/Alfred Chicken (USA) (iNES).nes` (MD5 `7d98e58e94078ab768a7ed3042f04501`).
  - Converted by `~/disassembler/game-kit/bin/bk2-to-fm2.mjs` (Predator's converter made general),
    `LEAD=1` (one empty frame in front), no `MEND` yet.

## 2. The capture

`capture.sh` with the iNES copy: frames 1..41010 captured (`fceux/movie_capture.play.txt`, the last
`f` line = the movie's length). **The movie as converted (LEAD=1, no MEND) does not play the game
through in FCEUX**: level 1 starts near frame 430, Alfred is lost there, the game is over by ~4 950
(title, "last score 000050") and the rest of the movie restarts and loses again (titles at ~12 350,
~18 750, ~31 700, 41 009). The level index `$AB` is 0 on every frame of the capture. The conversion
is being lined up (LEAD/MEND), see §3.

## 3. In step

`npm run sync -- --quiet` on the movie above: `off 0: first bad frame 8, bad frames 138 of 41008` —
each bad frame one cell, all scratch zero page ($0051-$0055, $0076), back the next frame; the last
at 37 188. So this NES plays the capture as FCEUX did (and loses the same way): the search for the
right conversion runs on this NES.

## 4. The level format (bank 0, the loader `$D05C`)

- **Stages** (`src/experiments/stage-table.ts`): `$C679` takes stage `$93`, pointer `$8263 + 2·$93`
  to a 73-byte record; bytes 0-3 → `$60 $61 $5E $5F` (start place), byte 4 → `$98` and is pushed as
  the **map level** for `$D05C` (`$C6AA PHA`, `$C6CB PLA`). Six records ($826F … $83AC): map levels
  00, 10, 03, 0A, 15, 06.
- **Levels** (`src/experiments/level-table.ts`): `$D05C` with A = level → `$AB`; header pointer
  `$83B9,X` / `$83D1,X`, the map's PRG bank `$83E9,X` → `$AC` (24 entries). The 12-byte header:
  [0] song (`JSR $CE3B`: bank 6's driver at `$8000`), [1-2] map pointer → `$25/$26`, [3] width shift
  (row length `$23` = 8 << n metatiles), [4] height in metatiles → `$24`, [5] → `$0F`, [6-7] → `$CD/$CE`,
  [8-9] → `$01AF/$01B0`, [10] → `$072C`, [11] the theme → `$1A`.
- **Theme** `$1A` (`$D139`): CHR source bank `$8C95,X`; an 8-byte record at `$8C9B + 8·X`: [0-1] the
  CHR data (copied by `$FDE9`, length `$03A4`?), [4-5] the metatile tables → `$29`, then `$2B/$2D/$2F`
  = +`$F0` each (top-left, top-right, bottom-left, bottom-right tile of 240 metatiles), [6-7] → `$27/$28`.
- **The map**: one byte per 16×16 metatile, rows of `$23` bytes from `$25/$26` in bank `$AC`
  (`$D330-$D3D0` draws a screen: `($21) = map + $31 + row·$23`). Bytes `$80-$BB` are pickups:
  `$DBB7` draws 0 instead once bit (b−$80) of `$009D…` is set (collected).
- **Any level on this NES** (`src/load-level.ts`): the TAS to frame 400, then `$D05C` entered with
  A = the level; `src/experiments/try-load.ts` checks `$AB`, `$1A`, `$23`, `$24`, `$AC` against the
  header (levels 0, 1, 3, 6, 10, 16, 21, 22, 23: all ok). The CHR RAM and palette are the game's.
- **The maps** (`src/maps.ts`, `src/render.ts`): the 24 levels whole → `out/levels/level-<n>.png`,
  `maps.json`; levels 2 and 5 share one map ($8917). Level 23's map starts at `$7F80` (below the
  switched bank: its first row is not in the PRG) — to explain.
- **Names**: the game's card "stage 1" (frame 380; text "stage" at PRG `$1BEFB`, letters = ASCII − 32).

## 2a. Why the converted TAS loses (2026-12-05, a subagent's search)

The game reads the pad once a pass of its main loop (`$8205` right after the NMI: `$12` held, `$14`
pressed, `$15` released), and a pass often takes two frames: the run depends on how many CPU cycles
are left in a frame, not only on which frame a press lands.
- **LEAD** (`src/experiments/movie-play.ts`, `deaths.ts`; a death = `$00C0` becomes `0F`): 0, 2, 4
  miss the title's one-frame Start (rows 302/347/379: the demo runs); 3 = 1 two frames later. LEAD=1
  dies at 1 156, 2 914, 3 422, game over ~4 950.
- **MEND** (`mend-search.ts`): one row in or out anywhere in rows 380-1 180 (+1/−1/+2): the first death
  at best 3 277. The pad's line in the frame (`line-boundary.ts`, lines 0-261): nothing.
- **The same inputs, DMA 512 vs 513 cycles** (`pass-compare.ts`): pass 372 (frame 825) parts — object
  B (`$AB9A-$ABBD`) gets one update more with 512: `$063B $05DB $060B $051B $00C6`. Re-timing the
  inputs per pass (`retime.ts`, 0 conflicts) still dies at 1 156.
- Power-on RAM (0 / FF), `dmcStall`, `fceuxStatus`, `lazyClear`, `fceuxClock`, `nmiDelay` 0-8: no change.
- **Only the CPU budget a frame matters**: `dmaCycles` 513 clears stage 1 ("stage clear", the bonus,
  stage 2: the ABC blocks) and dies at 5 704 (high score 10 340); 513.5 (513/514 alternating): first
  death 6 367; 513/514 by cycle parity: 5 703 or 1 156.
- So NesHawk's timing is not FCEUX's old PPU nor these approximations: no row edit converts it.
  Untried: FCEUX's new PPU (`FCEUX_ARGS="--newppu 1"` in capture.sh), which this NES does not model.
- **FCEUX's new PPU** (`FCEUX_ARGS="--newppu 1"` capture.sh → runs/fceux-newppu): the same loss —
  `$00C0` = 0F first on 1 156, `$AB` 0 to the end (deaths 1 156, 2 824, 3 414, 6 570 …).
- **The older publication 3459M** (link_7777, BizHawk 1.12.1, 41 591 rows, the same SHA-1) on this
  NES (`movie-play.ts`, `deaths.ts`): LEAD=1 dies at 909; LEAD=0/2 miss the title's Start (the game
  starts ~4 500) and die at 5 131 in stage 1; game over by 9 000. Both TASes need NesHawk's timing.

## 5. Maps only (the user's choice, 2026-12-05)

Neither TAS plays through (§2a), so the page has no run (game.json `maps.run` false, `src/play/player.js`
as Sky Shark's). The stage records (`src/experiments/stage-table.ts`): the start [y, x, level, $0E],
a count, then 6-byte door entries of the same shape. Five stages: maps 0, 16, 3, 10, 21; their rooms
(the doors' levels) 1 | 17 20 18 19 | 7 8 9 | 12 11 14 15 13 | 23 22 (22: the Monster Masher); the
bonus room 5 is behind a door of every stage (2 is the same map, left out); 4 (the starry sky) and 6
are behind no door. 23 maps on the page, `src/maps.ts` ORDER: "Stage N", "Stage N, room k" (the game
names only its stages: the card "stage 1"), "Bonus", "Level 4", "Level 6". The page: `maps-alfred-chicken`
(:4321; started from Bash on 2026-12-05 — the app's five preview slots were taken).

## 6. What this run cost (/game-v2 in a fresh session; 2026-12-05)

Measured from the session's transcript as COST.md and Sky Shark's §6 (turns = model calls, context =
tokens read per call). Maps only (the user's choice after both TASes failed), no objects, no hacks.

| Part | Turns | Mean / peak context | Tokens read | Output |
|---|---|---|---|---|
| Main session (from the link to the xrom commit) | 195 | 196k / 301k | 38.3 M | 103k |
| Subagent: the desync search (LEAD/MEND/flags) | 86 | 128k / 180k | 11.0 M | 56k |
| Subagent: TASVideos lookup | 5 | 21k / 29k | 0.1 M | 3k |
| Subagent: Twilight's bio | 5 | 64k / 68k | 0.3 M | 3k |
| **All** | **291** | | **49.7 M** | **165k** |

About $14-16 at the earlier runs' ratio ($0.28-0.32 per million read) — Sky Shark (maps only, no
TAS, a session carrying ~400k from building the kit): 355 turns, 92.7 M, $27-30; the old /game's
cheapest (Tom Sawyer): 295 turns, $27. Wall clock 1.5 h from the link to the xrom commit, the user's
answers and the waits on them included. Where it went: a fresh session's context stayed under 300k
(no /compact was run); ~11 M went into a TAS that could not be made to play (§2a) — the first thing
to cut next time is that search, once the capture shows the run dying in a BizHawk movie.

## 7. Debt (put aside by the user, 2026-12-05)

- **Objects** (§5 of the skill): not started. The lead: header bytes [6-7] (→ `$CD/$CE`) look like
  the object list's pointer (stage 2 `$AFE3`, stage 3 `$AD65`, stage 4 `$B2A9`, the boss room
  `$B3BB`), but stage 1, its room and stage 5 have `00 00` there while stage 1 has enemies (the snail,
  the balloons, the springs): a second way of placing them is to be found first. Any level loads on
  the machine without a run (`src/load-level.ts`), so the lists can be proved level by level; the
  pickups ($80-$BB) are already in the maps. Estimate: 100-200 turns, ~$8-15.
- **Cheats** (§6): not started — the known codes first (GameHacking.org, Game Genie books, TCRF),
  then ours. Without a run the clips would come from `load-level.ts` + held pads, not from the TAS.
