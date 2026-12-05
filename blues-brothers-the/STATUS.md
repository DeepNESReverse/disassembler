# The Blues Brothers — status

Made by /game-v2 on 2026-12-05 (`~/disassembler/game-kit/bin/new-game.mjs`). Each section's claims are
proved by an experiment in `src/experiments/` or a kit tool (`libs/kit/src/`).

## 1. The cartridge and the TAS

- **The cartridge** (read in place, never copied): `~/roms/dendy/nes/Blues Brothers, The (USA).nes`
  - NES 2.0 header: mapper 2, submapper 2, PRG 128 KB, CHR RAM, vertical mirroring.
  - The whole file: SHA-1 `4b5835a98735a2d2233aa9be5b1c85e21b940c80`, MD5 `779a93bef2a3e5a12454cc3e66cb1771`.
  - PRG+CHR: SHA-1 `ac3f180c7ccb6ea35d24658b315e5afa72904f74`, MD5 `4b73a0499a798a4b754cf337a3dca291`.
  - The machine: `openBus` on (this board has no PRG RAM at `$6000-$7FFF` in FCEUX).
- **The TAS**: `fceux/j.y-blues-brothers-the.fm2` — TASVideos [1390M](https://tasvideos.org/1390M), by J.Y.
  - 13208 frames; rerecords 33700; emulator 9828.
  - Its romChecksum `base64:S3OgSZp5ikt1TPM3o9yikQ==`: **this cartridge's PRG+CHR**.
  - The ROM it names: Blues Brothers, The  (U).
  - The publication: 3:39.77, FCE Ultra 0.98.28 (an `.fcm` converted to `.fm2`), replayed by TASVideos on
    FCEUX 2.1.2; tags: deaths to save time, programming errors, luck. One pad (pad 2 never pressed).
    The game's other movies on TASVideos (6:19, 4:51, 4:37, 4:27 = 1172M) are older and slower.

## 2. The capture (FCEUX 2.6.6, `capture.sh`)

- `fceux/movie_capture.play.txt`: last `f` frame 13208 = the movie's length; 574 lag frames.
- **The movie does not play as recorded in FCEUX 2.6.6.** The `.fm2` presses Start on frames 37, 47
  and 55 and plays from 125 (Right+B, Left+Down, A jumps up to 1477); in the capture the licence
  screen stays until ~1500, the title ("JAKE") shows at 1548, chapter 1's text at 1650, play starts
  at ~1760, and the hero then mostly stands at the street's start. At frame 13208 (and on to 20000
  with no input) he is still in chapter 1's department store (`runs/stills`, `run-stills.ts --every 600`).

## 3. In step

- `npm run sync -- --quiet`: `off 0: first bad frame -1, bad frames 0 of 13206` — this NES is FCEUX
  2.6.6 on every frame, with game.json's defaults (`openBus` only). So the fault is the start, not
  the machine: see §2.
- **Why** (`src/experiments/start-variants.ts`, with `vblank-wait.ts`, `pad-reads.ts`, `pad-users.ts`):
  the licence screen's loop at `$F740` waits two NMIs (`JSR $FC22` twice; `$FC22` waits for `$75`,
  which the NMI counts at bank 5 `$BC3F`) and then reads the pad (`$F746` → `$B5F0` → bank 6 `$B62D`,
  into `$73`/`$74`; A or Start, `& $90`, leaves). On FCEUX 2.6.6's boot (two dead frames, then bank 5
  `$BE00` polls `$2002` for 15 vblanks) the reads fall on even frames only, and the movie's Starts on
  37, 47, 55 are odd. RAM plays no part: the boot (`$F499`, bank 5 `$BE3F`) clears `$00-$FF` and
  `$0300-$07FF`; `$00`, `$FF` and FCEUX's pattern play the same.
- **The fix, game.json only**: `run.first: 1` (the movie one frame earlier) plays chapters 1–3, then
  dies in chapter 4 (hits from 6913, a life lost at 8056, game over at 10377: its lag frames sit on a
  cycle edge, and one DMA cycle moves them from 6222 on); with `machine.fceuxClock: false` as well the
  run plays to the end. `$37` is the chapter (0–4; 5 = the ending, 6 = the band screen). Chapters
  start at 1698, 3071, 5420, 6913 (UNDERWORLD) and 8476; the ending at 13179, "WELCOME TO THE BAND"
  at 13208 (`runs/stills-v`, `run-stills.ts --cell 37`).
- **So the run is this NES's, not FCEUX 2.6.6's**: the capture (§2) is the wrong game from frame ~37,
  and `sync.ts` no longer applies. No FCEUX setting fixes it (RAM init plays no part); one leading row
  cut from the `.fm2` would give FCEUX the `first: 1` game, which dies in chapter 4.

## 4. The levels in the cartridge

- **One map per chapter**, `$37` = 0-4 (5 = the ending, 6 = a blank between screens). In this run the
  chapters are played over frames 127-1698, 1800-3071, 3133-5420, 5474-8476 and 8580-13179; `$37` steps
  at 1699, 3072, 5421, 8477 and 13180, as the chapter ends — the frames once noted as the chapters'
  starts are their ends. Then "NOT BAD BUT…" (1720, 3093, 5442, 8498), the next chapter's card (frame
  56 for chapter 1, then 1729, 3103, 5452, 8507) and the loader.
- **The names** are the cards' ("CHAPTER 1 : STAIRWAY TO HEAVEN", bank 5, file offset `$171C5`),
  read from the ROM by `level.ts titles()`. No chapter has areas of its own: the loader runs once,
  and chapter 1's street is the bottom of the same map as the department store above it — nothing to glue.
- **The format** (`src/level.ts`): bank 6 `$B477`-`$B4F5`, five-entry tables indexed by `$37` (loaders
  `$B4FB`, `$B5A1`, `$FCA7`). Map bank `$99` = the chapter; map at `$8000`, 72 rows × 128 metatile
  numbers (2048 × 1152 px); attributes at `$A400`, per 240-px page 8 rows × 64 bytes in the nametable's
  own order (offset ((row + page) >> 1) × 64, `$F83E`); four metatile tables in bank 6 (`$91`-`$98`:
  top-left, top-right, bottom-left, bottom-right; 117/114/96/125/128 metatiles). The column builder
  `$F960`, the attribute builder `$F92F`, the NMI copies `$B9B4` and `$B7D2`.
- **The CHR** is unpacked from the cartridge, not taken from a run: `$FCE7`-`$FDAD` unpacks the map
  bank's `$B4E2`/`$B4E7` … `$B46D`/`$B472` stream (chapter 1 `$B132`-`$BC1B` in bank 0, the others from
  `$AD80`) into `$1000`; `level.ts unpackChr` gives CHR RAM byte for byte but the tiles past the stream's
  end, which no map uses (`unpack-chr.ts`, `chr-uploads.ts`). Tiles `$00`, `$01`, `$0A`, `$0B` are
  animated in play from bank 5 `$BD4F`- (`chr-uploads.ts 1745 2600`); the maps show them as unpacked.
- **The palette**: bank 5 `$BCB8` + 16 × `$31` (`$31` = `$37` in play), `$FF` = black (`$BBA8`).
- **The pictures** (`src/render.ts`, `src/maps.ts`): `out/levels/chapter-1.png` … `chapter-5.png`,
  2048 × 1152 each, and `out/levels/maps.json`.
- **The camera**: `$07:$08` x, `$09:$0A` y (world px); the NMI scrolls by `$84`, `$3E` bit 0, `$85`.
  The picture after frame f has the scroll of the RAM after f − 1 (`scroll-cells.ts`); the scroll
  cells match it on all but 2 play frames, the camera cells on all but 147 (lag frames; a few frames
  with `$09:$0A` caught mid-use, `camera-cells.ts`). `src/camera.ts shownCamera` lifts the PPU's scroll to
  the place nearest the camera after f − 1 (f − 2 across a one-frame jump: 8 frames). Play = `$1A` = 7
  (set by the loader `$B4FD`, 0 on the title and the cards; `play-cell.ts`).
- **The hero**: x `$03EA:$03EC` (his middle), y `$03F0:$03F2` (his feet), world px, slot 0 of two (the
  loader `$B578`; chapter 1 starts at 70, 1024).
- **The check** (`src/check.ts`, 25 s): 12 740 play frames, 11.7 M tiles at two points each. Tiles: 0
  mismatches in every chapter. Palettes: 0 / 659 / 1121 / 1883 / 1616 in chapters 1-5, all of one kind —
  when camera y is not a multiple of 16 the view shows 16 metatile rows and the nametable holds 15, so
  the top and bottom rows share an attribute quadrant, and it holds the palette of the row 240 px away.
  Unexplained: 0. The nametables are never written but by the map's builders (no broken blocks).

## 4a. How the run leaves chapters 1 and 2 (the TAS's glitch)

- **The exit test** (`$E52E`-`$E545`, fixed bank 7): X = `$37`; the hero's cells `$03E6`,Y (his block
  column) and `$03E8`,Y (his block row) against bank 6's tables `$B3EC`,X = 7F 7F 7F 79 74 and
  `$B3F1`,X = 46 46 46 01 0F; equal → `$45` |= $10, and next frame `$E52A` → `$E555` (`LDA #$0A`,
  `JMP $E0E2`) ends the chapter (`$E0FC INC $37`). Every chapter's exit cell: (127, 70) for chapters
  1-3, (121, 1) for 4, (116, 15) for 5. The test always runs with bank 6 mapped (11 523 times;
  `experiments/exit-check.ts`).
- **Chapters 1 and 2: out past the map's left edge.** The hero stands at the left wall (x 17, y 1136
  at 1562-1582 in chapter 1; x 16 at 2935 in chapter 2, the camera at x 0), then his x is 2040: it
  went below 0 and wrapped to the map's right edge, column 127; he falls there to row 69-70 and the
  test finds him in chapter 1's exit cell (127, 70) on frame 1602 (chapter 2: 2975), with the camera
  still near the left edge (`experiments/exit-wrap.ts`). The map has no right-hand way out in the
  bottom row, so this is the skip. What pushes him through the wall (`$45` = $08 just before, likely a
  hit's knock-back: "takes damage to save time") is not traced yet.
- Chapters 3, 4 and 5 end at their exit cells the normal way (the hero walks into them: x 2032 at
  5323, 1938 at 8379, 1870 at 13082).
- TASVideos' forum on the run (topic 8738): "I thought it desynced too"; "what you did with the first
  stage" — the same skip, so the run on this NES is the published one.

## 5. The local xrom (finish.mjs, 2026-12-05)

- `finish.mjs`: take (12 736 of 13 208 frames on the maps, CHR RAM carried), public take.pack.gz
  263 KB, 5 maps repacked (577 → 247 KB), run.mp4 + maps.webp (game.json `finish.previews.mapsCard`:
  chapters 1 and 3), VGMaps copies + `posts/vgmaps/xrom-maps-blues-brothers-the.zip` (0.61 MB, made,
  not sent), build, seo-check 0 errors / 0 warnings. Chapters on xrom: Run and Maps.
- The card art: `src/art.ts` — the title (power-on, Start on frames 200-202, frame 320; the TAS skips
  it) on its background layer for the logo, Jake (OAM 0-7, `experiments/title-layers.ts`), the cover
  from the TAS's frame 4000 (chapter 3), og.png with chapters 1 and 3.
- games.ts: year 1991 and developer Titus from the licence screen ("SOFTWARE COPYRIGHT 1991 TITUS
  SOFTWARE CORP."); Wikipedia's article on the game says September 1992 (US release) — the user's call.
  Titus' bio added to bios.ts, `checked: false`.

## 6. Debt (the user, 2026-12-05): objects and cheats

- **Objects** (§5 of the checklist): not started. Leads: the object slots start at `$03E6`-`$03F8`,Y
  (the hero is slot 0 of two, `$B578` loads them); the chapter's objects come from bank 6 tables
  indexed by `$37` beside the map tables at `$B477`.
- **Cheats** (§6): not started — GameHacking.org / Game Genie codes first, then ours (lives `$0428`,X,
  the exit test `$E52E` for a chapter skip).

## 7. What this run cost (/game-v2, 2026-12-05)

Measured from the session's transcript and its subagents' (turns = model calls, context = tokens read
per call), from the link to the xrom build:

| Part | Turns | Mean / peak context | Tokens read | Output |
|---|---|---|---|---|
| Main session | 192 | 173k / 270k | 33.3 M | 86k |
| Subagent: the TAS's start (first 1, fceuxClock) | 71 | 121k / 171k | 8.6 M | 58k |
| Subagent: the maps (level.ts, render, check) | 87 | 152k / 228k | 13.2 M | 75k |
| Subagent: the kit's `maps.chrRam` | 30 | 108k / 135k | 3.3 M | 19k |
| Subagent: Titus' bio | 3 | 62k / 64k | 0.2 M | 1k |
| **All** | **383** | | **58.5 M** | **238k** |

About $16-19 at COST.md's ratio ($0.28-0.32 per million read); ~1.7 h of active model time, 3.4 h
of wall clock with the user's answers. Against COST.md's table (Tom Sawyer $27 … Punisher $103, mean
context 199-493k) and Sky Shark ($27-30, 92.7 M, maps only): a TAS game with run + maps for about
60% of Sky Shark's tokens, the main context under 270k all the way (no /compact needed). Objects
and hacks are not in it (§6).
