# Circus Charlie (Japan) — maps with a TAS over them, hacks, objects: status

Same plan as ~/alien3-levels. Format only from the cartridge; what nes-explorer found on this game
(`explorer/STATUS.md`, every value by an experiment there) is taken as found. The ROM is read in
place from the library (`src/rom.ts`), never copied.

The TAS: TASVideos 5270M, captured in FCEUX by `fceux/movie_capture.lua` →
`fceux/movie_capture.play.txt` (12 097 frames; the last line cut off as FCEUX closed).
Captured again on 2026-11-18 with the /game skill's `capture.sh` (unattended, its own FCEUX settings)
from `fceux/klmz-circuscharlie.fm2`: 12 101 frames, the whole movie, and `src/sync-explorer.ts` finds
our core's RAM equal to FCEUX's after every one of them.

## 1. The TAS replays here exactly (`src/sync-explorer.ts`)
On nes-explorer's core (`~/nes-explorer/src/core/core.ts`, made to run in step with FCEUX for this
game: power-on RAM 00×4/FF×4, two PPU-dead frames, DMC timing), the movie's pads pressed from
power-on give FCEUX's whole RAM after **every one of 12 096 frames**; the only difference is
`$0410` on frame 12 097, the cut-off last line. So, unlike Alien 3, the run is played on our core
with its own PPU — nothing of FCEUX's laid over it.

xrom-libs' NES does not stay in step from power-on (its first frames run 1-2 frames off FCEUX's and
the RAM differs on every frame after): not used for the run.

Stages over the run (`$0063`): 1 from frame 10, 2 from 3 139, 3 from 5 998, 4 from 8 571, 5 from
10 943.

## 2. The arena: decoded from the cartridge (`src/level.ts`, `src/check-arena.ts`)
`src/vram-origins.ts` (the run with nes-explorer's taint shadow; `--palette` for $3F00) names every
nametable writer: at each stage card the nametables are cleared ($C3E0, tile 0) and two screen
scripts run ($D2FD → $D342 → $D389, writes at $D395 and $D3A2); during play only the buffer at
$0700 is flushed ($D280, writes at $D2BA/$D2C3) and the status bar is updated ($C529/$C647/$D590).
The palette is one for every stage: 32 bytes at PRG $0CE8 ($C4B1 at the card); only the goal's
flash ($D618/$D62D) changes it.

The script format is in `level.ts`' header (table $D32E by `$0064`; per strip an address — the
first strip always, the rest unless bit 7 of the head — and a stream; $57 n v a run, $5A the end).
Stages 1, 3, 4 run $D3AA + $D3B9; stage 2 $D3E1 + $D3C8; stage 5 $D3EA + $D3C8.
Check, on the frame each stage was built in the run: **every cell the scripts write equals the
console's video RAM**; the only other cells (140-141 of 2 048) are the status bar (page 0 rows
2-5) and the distance boards (rows 26-28, 6 cells a page), written after the scripts.

## 3. The stage maps: the arena placed along the world by the run (`src/replay.ts`, `src/capture.ts`, `src/render.ts`)
The field's scroll, read off the core per visible line (`replay.ts` wraps its line drawer): on play
frames the screen splits at line 44 (43 on one frame); below it the field is the nametable plane
at **x = the camera of the frame before ($006B:$006A) mod 512, y = the line** (no vertical scroll).
So a world column c is plane column c mod 64.

In play the game writes shapes into the nametables through the $0700 buffer ($D1C4 draws shape
`$8F` from the table at $D2DD at a nametable address): the distance boards, the fire pots, stage 4's
springboards and obstacles, stage 3's balls, the goal. Where they stand in the world is taken from
the run: every play frame (`$0000` 5 or 8) every field cell is read into world coordinates; a cell
keeps every value it was shown with; the map shows the most frequent one.

| stage | play frames | camera | map (columns × rows 5-29) | as the arena | shown more than one way |
|---|---|---|---|---|---|
| 1 lion, fire rings | 2 881 | 2-2 369 | 329 × 25 | 94.25 % | 49 (the pots' flames) |
| 2 tightrope | 2 693 | 1-1 601 | 233 × 25 | 95.30 % | 1 |
| 3 balls | 2 406 | 2-1 857 | 265 × 25 | 95.32 % | 525 (the rolling balls) |
| 4 horse | 2 205 | 6-4 931 | 649 × 25 | 93.55 % | 108 (the springboards pressed) |
| 5 trapeze | 989 | 1-936 | 149 × 25 | 93.26 % | 0 |

The 4 frames a stage not drawn at the camera are the card → play hand-over. Stage 3's balls are
background cells that move a column every 48 frames: on the still map the most frequent value is
the floor, so they vanish there; the player draws each frame's own nametables.
Row 5 is shown only from line 44 (its last 4 lines).

## 4. The run packed with its sound (`src/take-pack.ts` → `out/stages/take.bin.gz`, 0.29 MB)
Per frame, from our replay: the stage, the phase, the field's camera, PPUCTRL/PPUMASK, Charlie's
screen X/Y, the sprite memory as drawn, the palette and both nametable pages (only the cells that
changed). So the player draws the game's own field, the balls of stage 3 and the pressed
springboards of stage 4 included.

The sound driver ($F87C, NMI) keeps one slot per channel (X = $10 + $11·channel, the sound's
number at $02,X); a request ($F80D) is a byte, top two bits the channel, low six the number; a
higher number takes the slot (`runs/probe-sfx.ts`: every request of the run with its caller):

| number (channel) | requested from | when | owner |
|---|---|---|---|
| 14/15 (pulse 2/triangle) | $CBB1/$C82D | stages 1 and 4 start | music |
| 16/17 | same | stages 2 and 3 start | music |
| 18/19 | same | stage 5 starts | music |
| 20 (pulse 2) + 21 (noise) | $CBDC + $C274/$CE5E | the game starts, each goal | music (jingle) |
| 1, 2, 3, 5, 6 (pulse 1) | $DB06, $DA3E, $F4C0, $D488, $C737 | in play | effects |
| 7 (pulse 2) | $C18E, 1 462 times | the bonus counted at each goal | effect |

Each write is tagged by the number its slot holds (in the request, the new number in $2F); a
write while the slot is empty (a stop, the power-on set-up) is both's. Music 9 147 writes, effects
4 140, both 390. Our writes equal FCEUX's on every frame. No DMC is used.

## 5. The page (`src/play/server.ts` → http://127.0.0.1:4325/, `src/play/player.js`)
The page is the shared one, `~/xrom-libs/maps-run` (linked here as `src/maps-run`): `player.js` is
only Circus Charlie's run adapter and its own switch. Laid out and behaving as ~/alien3-levels' page (`src/viewer.py`, `src/take-player.js`): the stage
select with ◀ prev / next ▶, zoom ¼/½/1×/2×/fit width/fit height, the run bar (▶, ×1/×4/×16, the slider over the stage,
follow, sound with volume, music, effects, the time), the TAS path (`out/stages/tas.json`, only the
way ahead while the run plays), the full-screen button in the corner (only the run bar, fading after
2.5 s), Space to play. Extra here: "drawn by play" tints the cells the game writes during play.
The field is drawn as the PPU draws it (the first eight sprites a line, behind-background priority).
`/chr` serves the pattern tables read in place.

**The sound needs the power-on enable.** The game writes $4015 once, on frame 4 (`runs/probe-sound.ts`):
a chip brought anew from the 3 s before a frame stayed silent on every channel. The player now gives
it the last $4015/$4017 written before, then the 3 s. Checked in the page: the blocks it sends to the
audio worklet, RMS 0.088 with everything, 0.042 with music alone (was 0).

## 6. What a player never sees: nothing on these maps
The field is the whole height of the stage (no vertical scroll), and PPUMASK in play is $1E (the
left 8 pixels shown, background and sprites): every cell of a map was on screen in the run —
the maps are made of exactly what the camera showed (§3). What lies outside them (left of
camera 0, past the goal's board) the camera never shows.

## 7. On xrom.dev (2026-11-02, xrom 6b31337)
https://xrom.dev/games/circus-charlie/maps — `src/public.ts ~/xrom/public/maps/circus-charlie`: the
shared page and the run bundled, no ROM: `cart.bin.gz` holds only the 341 of 512 pattern-table
tiles the maps and the run's shown frames draw (no PRG; the game uses no DMC). The card's preview
(`src/preview.ts` → `src/preview.py`, `art/circus-charlie/maps.mp4`, 692 × 392, 15 s): the run over
stage 1 from frame 300, the core's own picture. Credit: the TAS by klmz (TASVideos 5270M, 3:21.35,
FCEUX 2.2.2, Circus Charlie (Japan)).

## 8. Hacks: the known codes first, then ours (`src/hack-sets.ts` → `cheats.json`, `fceux/GAME-GENIE.md`, `src/hacks.ts`)
**The known codes** (`fceux/KNOWN-CODES.md`, with their sources): five Game Genie codes and one RAM
code from Almar's Guides' lists for Circus Charlie (Japan). GameHacking.org, Data Crystal and TCRF
answered with a bot check and were not read; the game had no US release, so no Galoob book. Each code
decoded (`src/game-genie.ts`, `src/experiments/known-codes.ts`): every compare byte is this
cartridge's.

Tried from each stage's first play frame of the run, the pads scripted (`src/experiments/known-try.ts`,
2 000 frames: idle / Right held / Right with A every 40 frames):

| code | patches | without it | with it |
|---|---|---|---|
| SXOKYZVG lives | `$C29F` `DEC $60` → `LDA $60` | Right held: 3 lives lost on each of stages 1-4 | lives 3→3, 4→4 on every stage; no game over |
| SZETEPSA AEETSVZA AAUNLPPA no hit kills | `$E900` `STA $0F` → `LDA`; `$EE85` `BCS $EE90` → `BCS +0`; `$F13B` `LDY #$01` → `#$00` | idle / Right: 1-3 lives lost on stages 1-4 | none lost on any stage, idle or Right |
| the same, jumping | | | stages 3, 4, 5 still lose 3-4 lives: falls |
| AOXKEPAI time | `$C9A8` `BVC` → `BPL` | with no hits (the codes above), idle 9 000 frames: one life lost on every stage at frame ~8 200 | none lost |

**Who kills** (`src/experiments/death-writers.ts`, writes of `$0F` ≠ 0 and of `$0000` = 6): a touch
sets `$0F` = 1 at `$E900` (stages 1, 2: rings, pots, monkeys), `$EEE7` (stage 3, after `$EE84`'s
branch: the balls), `$F13E` (stage 4: the obstacles); a fall sets it at `$DAA6` (stages 3, 4: Y ≥ $C0)
or `$F60B` (stage 5); the time-out at `$C9B6`; then `$DCE9` counts the dying 2, 3, 4 and `$C2A9` sets
the phase to 6. The three known codes close the three touches; the falls stay — "works differently"
from "invincibility".

**The time code** skips, in play, the bonus's tick (`$D544`: `$0341-$0343` less one every 16 frames,
10 points) and the time-out test (`$CA04`). The bonus stays where it was.

**Ours:**
- **Start on stage n** (`src/experiments/start-try.ts`). A new game copies `$FFF6-$FFF9` (`04 01 02 01`)
  into `$60-$63` at `$C578`: the lives, the stage shown, `$62`, the stage. `$FFF7` and `$FFF9` → n:
  stages 2, 3, 4, 5 begin from the title (the stage card, `$63`, `$61` and `$64` = n - 1 as the game
  sets them), lives 3 as always. `src/experiments/addr-reads.ts`: over the whole run `$FFF6-$FFF9` are
  read only by `$C578`, once.
- **Jumps higher** (`src/experiments/jump-try.ts`). A's jump (`$DA2D`) takes its first speed and its
  pull from the pair at `$DBAA + 2·$64` (`04 1A`, `04 1A`, `04 1C`, `04 1C` for stages 1-4; `$DBB2-$DBB5`,
  `03 25` / `06 25`, are read only by the bounce `$DB13`). Measured from each stage's start, A for 2
  frames: speed 4 (the game) 51-54 px up; 5 86-92 px; 6 130-140 px; 7 up to the screen's top. Stage 2's
  rope is high: 5 takes Charlie to Y 8, into the status bar. So the code is speed 5 on stages 1, 3, 4
  only (`$DBAA`, `$DBAE`, `$DBB0`); every jump lands where it began.

**In FCEUX** (`capture.sh` with `CAPTURE_GENIE`, the TAS's pads; `src/experiments/genie-sync.ts`): the
five known codes — the RAM equal to ours on all 12 101 frames, and 11 848 of them differ from the plain
run (the bonus); our own five (stage 3 + the jump) — equal on all 12 101, 12 092 apart from the plain run.

**The clips** (`src/hacks.ts` → `~/xrom/public/hacks/circus-charlie`): the run's state at a frame, the
codes on, the pads scripted, the core's own picture; the game above, with the code below. The moments
come from `src/experiments/clip-moments.ts` (stage 1, Right held from frame 254: the lion meets the
first fire ring on frame 395, dies until 604, the life is taken off at 770 as play comes back).

## 9. The objects (`src/objects-table.ts` → `out/objects/kinds.json`, `out/objects/kinds/`)
An object is a 16-byte record from `$0070`: +0 in use, +1 the kind, +2 its first sprite in the page,
+3 Y, +4 X, +5 X's page, +6 the look (`$D158` + 2·look). The drawer `$D001` walks seven records
(`$78` = `$00`…`$60` at `$D041` over the whole run, never more) and lays each record's sprites at
`$D0BB`/`$D0C2`/`$D0DA`/`$D0EB` (`src/experiments/oam-writers.ts`); `$D12A` hides the rest, `$CFD3`
is sprite 0. So every sprite of the page is given to the record that laid it.

One kind byte is two things on two stages: `$04` is the money bag on stage 1 and a monkey on stage 2;
`$FE` the small fire ring on stage 1 (with `$FF` the big one: two records a ring, its halves) and the
trapeze on stage 5 (the rope's record and its bar's `$01`). Rows are kept per kind and stage, the
pairs drawn together:

| id | what | stages | in the run |
|---|---|---|---|
| `$06` | Charlie | 1-5 | record 0 |
| `$08` | the lion | 1 | 1 |
| `$09` | the ball he rides | 3 | 38 (a new record each hop) |
| `$13` | the horse | 4 | 1 |
| `$FE` + `$01` | trapeze | 5 | 9 |
| `$FF` | fire ring | 1 | 20 |
| `$FE` | small fire ring | 1 | 5 |
| `$04` | monkey | 2 | 22 |
| `$04` | money bag | 1 | 5: worth 1 000, 500, 1 000, 500, 1 500 (counted in steps of 500, `src/experiments/score-steps.ts`) |
| `$12` | the tower | 2 | 1, on screen only at the goal (camera 1 553-1 601, `src/experiments/tower-when.ts`) |

Never drawn, so not in the table: `$10`/`$20` (stage 4, the pressed springboard), `$00` (stages 4, 5),
`$12` on stage 5. The table on xrom: `~/xrom/public/maps/circus-charlie/kinds.json`; its card
`src/objects-preview.ts` → `art/circus-charlie/objects.webp`.
