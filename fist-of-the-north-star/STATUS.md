# Fist of the North Star — status

Made by /game-v2 on 2026-12-06 (`~/disassembler/game-kit/bin/new-game.mjs`). Each section's claims are
proved by an experiment in `src/experiments/` or a kit tool (`libs/kit/src/`).

## 1. The cartridge and the TAS

- **The cartridge** (read in place, never copied): `~/roms/dendy/nes/Fist of the North Star (USA).nes`
  - NES 2.0 header: mapper 2, submapper 2, PRG 128 KB, CHR RAM, vertical mirroring.
  - The whole file: SHA-1 `c3051cc517d661c164cedb4fc15d2958ab862ccc`, MD5 `86f8e2204160b5d25165d8faee8f7c5c`.
  - PRG+CHR: SHA-1 `f9809d020bc0aff976cd657e3f923d81ebd6c6b1`, MD5 `5560ab6bd04c8738728f55bbc23c992d`.
  - The machine: `openBus` on (this board has no PRG RAM at `$6000-$7FFF` in FCEUX).
- **The TAS**: `fceux/lucky_bacon-fist-of-the-north-star.fm2` — TASVideos [4563M](https://tasvideos.org/4563M), by Lucky_Bacon.
  - 22174 frames; rerecords 0; emulator 22020.
  - Its romChecksum `base64:VWCra9BMhzhyj1W7wjyZLQ==`: **this cartridge's PRG+CHR**.
  - The ROM it names: Fist of the North Star (USA).
  - Converted from the BizHawk movie (`luckybacon-fistofthenorthstar-nes.bk2`, BizHawk 2.6.2, NesHawk,
    22 173 frames, 1 635 rerecords) by `libs/kit/bin/bk2-to-fm2.mjs` with `LEAD=1` (one empty frame in
    front). The bk2's SHA1 `10D6D350…` is this PRG with a plain iNES header `4E45531A 08 00 21 00 …`.
  - The previous publication [2873M](https://tasvideos.org/2873M) (Alyosha & Kyman, FCEUX 2.2.2,
    `.fm2`, 26 549 frames, 7:21.76) names the same PRG+CHR (romChecksum `VWCra9BMhzhyj1W7wjyZLQ==`):
    the fallback if the bk2 will not play in step.

**The movie used: 2873M, not the current 4563M.** The current publication (Lucky_Bacon's BizHawk
`.bk2`, converted with `LEAD=1` and `LEAD=0`, kept in `fceux/lucky-bk2/`) does not play in FCEUX: in
both captures the stage cell `$00EE` stays 0 for all 22 173 frames — the hero dies in stage 1 and the
game ends (its lives `$000B` 3→2→1→0 at frames 2223 / 5194 / 8321, game over at 10 957). Finding where
NesHawk and FCEUX part (`MEND`) was not tried. The previous publication 2873M (Alyosha & Kaylee —
"Kyman" in the file —, FCEUX 2.2.2, 26 549 frames) plays the whole game in FCEUX with no life lost:
`$00EE` 0→7 at frames 2977, 6523, 9507, 10736, 14946, 23146, 26066. Its romChecksum is this PRG+CHR.

## 2. The capture

`fceux/movie_capture.play.txt` from `capture.sh` (frames 1..26 549, the movie's length). The stage cell
`$00EE` (the card prints it, `$CFFA`): the sequence above (`capture-areas.ts ee 0b`).

## 3. In step

`off 0: first bad frame 8, bad frames 111 of 26547` — every bad frame one or two cells
(`$00D9/$00DB/$00DD/$00E0/$0091`, OAM) that come back; stage 8 has none.
- Defaults gave 13 419 bad: from movie frame 6 885 the main loop's phase against the NMI drifted
  (`src/experiments/nmi-where.ts`, the kit's `frame-ends.ts DRIFT=1`), and on 6 924 and 15 811 the NMI
  did a frame's work less (the scroll `$0026` 2 px behind), parted for good from 15 809.
- The cause: the game reads the pad in its main loop (`$D1FE`, the read at `$D212`) until two reads
  agree; on 6 885 a read straddled line 240 where FCEUX's next pad comes in. FCEUX reads the pad live
  (`ReadGP`: each `$4016` read takes the pad's bit at that moment) — its first pass got 0x90 and agreed
  on the second; the kit's latched pad gave 0x80, then 0x90, a third pass. A FCEUX trace with registers
  of frames 6883-6886 (`fceux/trace/`, CAPTURE_TRACE) shows it.
- The fix: the kit's new flag `machine.livePad` (off by default, DESYNC.md) with `run.padsAt: 240`.

## 4. The maps (from the cartridge)

`src/level.ts` (the format, every table with its routine), `src/render.ts`, `src/maps.ts` →
`out/levels/maps.json` + `stage-0n.png`; the field only (nametable rows 6-29, 192 px; rows 0-5 are
the status bar), one strip a stage, 128 px a route half. Names from the stage cards (bank 5's text
table `$803A`, record `$EE`; the stills at the cards: frames 3030 / 6560 / 9540 / 10770 / 14990).

| Stage | Name (card) | Size | Route halves / pages | Seen in the run (check.ts) |
|---|---|---|---|---|
| 1 | Bask's County Capital | 4096×192 | 32 / 7 | all |
| 2 | Gayler's City Group | 8192×192 | 64 / 6 | 0-7682 (the red room at the end, halves 60-63, not) |
| 3 | Traitor Concentration Camp | 5120×192 | 40 / 6 | all |
| 4 | Solia's Army | 1536×192 | 12 / 2 | all |
| 5 | The Imperial Capital Gate | 6656×192 | 52 / 6 | all |
| 6 | Jakko's Army | 14848×192 | 116 / 7 | 0-13824 (the brick room at the end, halves 108-115, not) |
| 7 | Kenshiro vs. Falco | 5120×192 | 40 / 6 | all |
| 8 | Kenshiro vs. Shula | 512×192 | 4 / 5 | all |

- The CHR: level.ts' pattern table = the CHR RAM in play, 0 of 4 096 bytes off, stages 1-6
  (`src/experiments/chr-check.ts` 1500 4000 8000 9800 12000 15500). The palettes: `src/experiments/stage-palettes.ts`.
- **check.ts** (every frame, two points per tile on the 24 field rows, the camera from the scroll and
  `$28`): stage 1 2 796 frames clean; 2: 3 322 of 3 353 (31 frames scrolling left at x 2262-2302: the
  column coming in on the left is drawn a frame late — `$D474` draws `$28` − 2 then — 2 px of it);
  3: 2 791 clean (1 526 with broken blocks); 4: 1 048; 5: 4 018 (925 with a boss bar); 6: 7 996
  (302 broken blocks); 7: 2 728; 8: 402. The game's own changes, not counted, by who wrote them:
  `$DBC0` (NMI) a block the hero breaks, 2×2 tiles of `$4C` and `$FF` in the block cache `$0500`;
  `$DFF6` a boss's bar, 18 tiles down a nametable column (`$2000` = `$0C`) from `$E07B`.
- Not drawn: the route lists 8-11 (`$D60F`…, pages 0-3 of set 7) for `$EE` 8-11, which the cards
  name as stages 1-4 again; `$EE` = 8 starts the ending (`$C1BE`). Never reached in the run.
- The camera: `$27:$26` is the field's left edge in the world (± 2 px); check.ts and place.ts use the
  scroll of line 48 against `$28`. The hero: `$30` (screen x of his middle), `$32` (his bottom).

### 4a. Floors and rooms (2026-12-06, the user: Gayler's City Group and Jakko's Army as the game walks them)

- **Sections** (`$2D`): the camera's pages per section, `$D41A[$EE]` → pairs (`$1C`, `$1D`), the
  camera from page `$1C`+1 to `$1D` (`$D3EF`/`$D3FE`); together the whole route. Stage 2: 10
  (halves 0-12, 12-16, 16-20, 20-36, 36-40, 40-44, 44-56, 56-60, 60-62, 62-64); stage 6: 7
  (0-22, 22-44, 44-66, 66-88, 88-108, 108-112, 112-116). Stages 3, 5, 7 have 3 each; 1, 4, 8 one.
- **Stairs and doors** (`$E1F7`): `$E359[$EE]` → 4 bytes each, the page and x, the section it leads
  to, the kind (0 up: the hero leaves the field's top, `$32` < `$2F`; 1 down: the bottom, `$32` ≥
  `$F0`; 2 a door: Up held); none for `$EE` 0, 3, 4. Where it leads (`$E2A0`): `$E305[$EE]`, the
  camera's page (`$27`, `$28` = × 2) and the hero's x (`$30`); `$2D` = the section. Stage 2: 14
  stairs (up 1-2-3, down 3-2-1-0 on the far side, up to a short 1st floor at the end) and 4 doors
  to the two red rooms (60-61 from the ground floor, 62-63 from the 1st); stage 6: 4 stairs up,
  and 4 doors to two brick rooms (108-111 from the 2nd floor, 112-115 from the 3rd). Stage 3 has 3
  doors, stage 7 one stair up and one down (laid out as strips still).
- **The layout** (`src/layout.ts`, stages 2 and 6): a piece a section; up = a floor higher, down =
  lower; across, the stair's two ends one over the other (the stair up's x on A under the stair
  down back's x on B: the staircases join as switchbacks, checked by eye on stage 2's left tower)
  — **replaced the same day**: the hero's arrival right above (below) where he left, off[B] − off[A]
  = the stair's x on A − (the camera's page × 256 + his screen x) on B. The user's own play in the
  workshop's player (cheats.json: health `$73` held, the timer `$64/$65` held, the start `$FF`;
  "Record screens", ~/.cache/xrom-player/snapshots/f9809d02…/2026-12-06T16-39-47-211Z.jsonl,
  `src/experiments/play-stairs.ts`): 7 stairs taken (ground → 1 → ground → 1 → 2 → 3 → 2 → 1), each
  left within 4-12 px of the table's x and arrived within 0-17 px of its arrival — and he comes out
  in the middle of the next floor, not on a staircase: the game teleports, the drawn stairs never
  meet. The TAS over the new layout: the hero 15-20 px aside across each stair (was up to 450);
  the rooms below the ground, a row each, under their door. Stage 2: 4368×1216; stage 6: 13280×1408.
  The pieces `stage-01-s<k>.png`, `stage-05-s<k>.png`. place.ts: the camera's section → its piece.
- The rooms the run never shows (§4's table) are these door rooms: the TAS takes no door.

## 5. Published on the local xrom (not pushed)

`finish.mjs`: public/maps (take.pack.gz 196 KB, the 8 maps repacked 312 → 120 KB), previews (run.mp4
from frame 600; maps.webp from game.json `finish.previews.mapsCard`: a 256×192 piece of each stage),
the card art (`scripts/game-art.mjs fist-of-the-north-star`: the title screen's logo, frame 120;
Kenshiro and the cover at stage 1's start, frame 425; the font A = tile $0B, 0 = tile $01), the
home page tile, VGMaps copies (`posts/vgmaps/fist-of-the-north-star/` + `xrom-maps-fist-of-the-north-star.zip`),
games.ts (Run + Maps; developer Bear's — the title screen says Shouei System, whose games Bear's
made: the existing bio), es/ru, RELEASES, the build, seo-check 0 errors. Checked on :4100.

## 6. Debt

- **§5 objects** and **§6 hacks** (known codes first): not done (not asked for in this session).
- The current publication 4563M (Lucky_Bacon, BizHawk): a `MEND` search where NesHawk and FCEUX part
  was not tried; the run is 2873M.
- The last rooms of stage 2 (halves 60-63, the red room) and stage 6 (halves 108-115, the brick
  room): drawn from the route lists, never on screen in the run — check them in a normal playthrough.
- The route lists 8-11 (`$EE` 8-11, pages 0-3 of set 7): what reaches them.
- The other v2 games' sync was not run again after `livePad` (the flag is off by default).

## 7. What this run cost (/game-v2 in a fresh session; 2026-12-06)

Measured from the session's transcript by `src/experiments/cost.py` (turns = model calls, context =
tokens read per call), as Alfred Chicken's and Demon Sword's. §0-§4 and the local publication; no
objects, no hacks; no stop at checkpoint 1 (the user's brief).

| Part | Turns | Mean / peak context | Tokens read | Output |
|---|---|---|---|---|
| Main session (the brief to the xrom commit) | 254 | 236k / 366k | 60.0 M | 127k |
| Subagent: the desync on the bk2 (stopped once 2873M was chosen) | 40 | 98k / 131k | 3.9 M | 19k |
| Subagent: the desync on 2873M (found `livePad`) | 70 | 131k / 180k | 9.2 M | 44k |
| **All** | **364** | | **73.1 M** | **190k** |

About $20-23 at the earlier runs' ratio ($0.28-0.32 per million read). Wall clock about 0.8 h.
Where it went: no /compact (one sitting), so the main context grew past 300k by §4's end; the first
subagent was wasted on a movie that never played in FCEUX — checking the stage cell over the capture
first (`cell-values.ts ee`) would have shown it in one call.
