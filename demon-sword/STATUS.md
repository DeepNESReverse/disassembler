# Demon Sword — status

Made by /game-v2 on 2026-12-06 (`~/disassembler/game-kit/bin/new-game.mjs`). Each section's claims are
proved by an experiment in `src/experiments/` or a kit tool (`libs/kit/src/`).

## 1. The cartridge and the TAS

- **The cartridge** (read in place, never copied): `~/roms/dendy/nes/Demon Sword (USA).nes`
  - NES 2.0 header: mapper 1, submapper 0, PRG 128 KB, CHR 128 KB, horizontal mirroring.
  - The whole file: SHA-1 `c213baecd412c9ad3dcb84263b3c8e1944b168ab`, MD5 `e1707a665e3ece2ee1fff7b3149f4fb1`.
  - PRG+CHR: SHA-1 `7f6e6176a4faa7ece178bddc1ccaed8c5675565c`, MD5 `e734ad3125a2dc0d1d1f07becd2b6478`.
  - The machine: the kit's defaults (FCEUX gives this board PRG RAM).
- **The TAS**: `fceux/xipo-alyosha-demon-sword.fm2` — TASVideos [6782M](https://tasvideos.org/6782M), by Xipo & Alyosha.
  - 22070 frames; rerecords 18042; emulator 22020.
  - Its romChecksum `base64:5zStMSWi3A0dHwe+zStkeA==`: **this cartridge's PRG+CHR**.
  - The ROM it names: Demon Sword (USA).
  - TASVideos' game version 5843 ("Demon Sword (USA).nes", MD5 `e1707a66…`) is this very file.
  - The publication is a BizHawk 2.10 movie (NesHawk, `xipo,alyosha-demonsword.bk2`, 22 069 frames,
    "baseline" goal = the whole game; its Comments say it was first made in FCEUX 9825 as an `.fm2`).
    `src/bk2-to-fm2.ts` writes the `.fm2` from its Input Log: one empty frame in front (`LEAD=1`,
    FCEUX's power-on), no mends. Pad 2 is never pressed; no four score.

## 2. The capture

- `capture.sh` (FCEUX 2.6, its own mute window) played the 22 070 rows: `fceux/movie_capture.play.txt`,
  last frame 22 070, 5 713 lag frames.
- **It is not the TAS's game.** The hero loses a life at 906 (lives `$7D` 2 → 1), the game is over at
  ~3 450 and the movie then sits on the title and starts again (`runs/stills`, `run-stills.ts`).
  The same in the kit at offsets −2…4 with `fceuxClock` on and off (`replay.ts --off N`,
  `src/experiments/lead-flags.ts`). The author's own words: a console-verified BizHawk run.
- The cause, as far as found: the main loop spins `$41 = $41·5 + $13` at `$DE63-$DE71` until the
  NMI sets `$44` bit 7, so the random numbers are the count of spins in a frame — cycles that
  NesHawk (and the console) and FCEUX count differently. `dmaCycles: 514` (the console's DMA on an
  odd cycle) lives to 4 303; nothing tried plays through yet (STATUS §3).
- Xipo's older run (1163M, FCEU 0.98.25 `.fcm`, on the GoodNES overdump) converted by
  `src/fcm-to-fm2.ts` (`fceux/xipo-demon-sword-1163.fm2`, captured in `fceux/1163/`) does not
  play either: it sits on the title. Its first 18 rows are 6782M's: the BizHawk run began from it.

## 3. In step

- FCEUX and the kit agree on the capture's game: `npm run sync` → `off 0: first bad frame 106, bad
  frames 206 of 22068`, every one the single cell `$0041` (the spinning RNG above, read mid-spin
  at FCEUX's frame end), back the next frame. But that game is not the TAS (§2): the run for the
  maps waits on a machine that plays the BizHawk movie through.
- **The search for one** (a subagent, ~30 min; `src/experiments/d-grid.ts`, `rng-shift.ts`,
  `course.ts`, `rng-*.ts`, `nmi-*.ts`, `lag-cmp.ts`; results in `runs/`, not kept):
  - Only the RNG's low 4 bits matter (read through `$E25C`: `$EBF1`/`$EDB1` `AND #$0F`, `$F9E8`
    `AND #$03`): the spin count mod 16.
  - The NMI handler waits for sprite 0 every frame (`$DF50` BVS / `$DF55` BVC on `$2002`), which ties
    each frame back to the hit: DMA length and frame length hardly move the count. Only the power-on
    frames 0-22 (1 168 spins) have no such wait, so most of NesHawk's difference is one offset at
    power-on.
  - Best found, now in game.json: the kit's defaults + `seed` `$41` = `$FC` when `$DE63` first runs
    (12 steps from 0). The run plays stage 1-1 to its boss (5 kills, camera x `$1FE9` at 3 000) and
    loses its first life at **3 269**, in the boss fight. A further shift (+3 at 2 700, +4 at
    2 900/3 000) kills the boss and starts stage 1-2 (`$57` = 1) by ~4 000, then the run sticks at
    x ~`$0A07` from ~5 000-6 000 and dies at 11 000-15 600: FCEUX's sprite-0/`$2002` timing is near
    NesHawk's but not the same, and drifts.
  - Lag frames are not the cause (459 of the first 900 lag alike on every machine tried); LEAD=1 and
    offset 0 are right.
  - Ruled out (each with the 16 RNG offsets): `sprite0Dot` −15/−12, a machine with every FCEUX timing
    flag off, `fceuxClock` off + DMA parity — all die at 905; `dmaCycles` 513/514 and DMA by parity
    reach 2 600 only stuck at the cliff x `$0A77`. (The DMA-parity flag tried was taken out of the
    kit again: it cured nothing.)
  - Next, if wanted: a console-accurate `$2002`/sprite-0 model in the kit behind a new flag (hit at
    dot x+1/x+2, `$2002` read on BIT's last cycle, the flag cleared at line 261 dot 1, the odd-frame
    dot skipped only while rendering), its alignment searched with the 16 offsets.

## 4. The levels in the cartridge

- The format: `src/level.ts` (every field with the address that reads it). Ten maps, `$57` = 0…9:
  a header per map (width and height in screens, six pointers), a grid of screens, each screen a
  64-byte attribute table and 240 blocks of 2×2 tiles; the field's CHR bank `$DD3C[$57]`.
- `src/maps.ts` → `out/levels/map-00…09.png` + `maps.json`:

  | n | map `$57` | label | screens | pixels |
  |---|---|---|---|---|
  | 1 | 0 | Stage 1-1 | 32×6 | 8192×1440 |
  | 2 | 1 | Stage 1-2 | 24×8 | 6144×1920 |
  | 3 | 2 | Stage 2-1 | 3×16 | 768×3840 |
  | 4 | 3 | Stage 2-2 | 24×8 | 6144×1920 |
  | 5 | 4 | Stage 3-1 | 4×17 | 1024×4080 |
  | 6 | 5 | Stage 3-2 | 12×10 | 3072×2400 |
  | 7 | 6 | Stage 4 | 16×12 | 4096×2880 |
  | 8 | 7 | Statue room | 1×1 | 256×240 |
  | 9 | 8 | Blue room 1 | 2×2 | 512×480 |
  | 10 | 9 | Blue room 2 | 2×2 | 512×480 |

- **Names**: the game names no level. Its only text is STAGE CLEAR, PLAYER READY, MISS MATCH and
  GAME OVER (PRG `$1AB98-$1AC08`, letters from `$C0`). The stage is `$57 >> 1` (`$DEC1` → `$0210`);
  after map 6 `$DEA2` branches to the end. Maps 7-9 are rooms entered from a stage and left back to
  it (`$EF8C`: `$57` from `$0287`); their labels say what they show, not the game's words.
- **The camera** (`src/camera.ts`): `$25`·256 + `$23`, `$28`·240 + `$26` (`$DA9C` hands them to the
  column writer), already the next frame's when FCEUX's frame ends: it leads the drawn scroll by
  0-3 px, so it is moved back to the scroll of the field's line 16 (one-screen mirroring: the
  nametable is 256×240). `src/check.ts` on frames 170-880 (every 10th, the stretch where the run
  is still the TAS's): 72 frames, 205 344 points, 454 wrong (0.2 %), all on the row or column the
  game is writing at the edge as it scrolls. The field is 23 tile rows (184 lines); the left 8
  pixels are hidden (`$2001` = `$18` at `$DE5E`) and not compared.
- **The hero**: `$83:$82` (x), `$85:$84` (y, screens of 240), restored together by `$EF80` when a
  room is left; ~145 px from the camera's left (`src/experiments/hero-cells.ts`, `hero-vs-camera.ts`).
- `src/place.ts`: page level = `$57` + 1, shown = `fieldMatch` > 0.5, the camera and the hero above.

## Debt (put aside by the user, 2026-12-06: "maps only for now")

- **The run.** TAS 6782M (BizHawk/NesHawk, console-verified) does not play on FCEUX 2.6 nor on the
  kit's machine (§2-§3): the RNG `$41` is spun in the main loop until the NMI, the NMI waits for
  sprite 0, and NesHawk's timing gives other spin counts. Best so far: game.json `machine.seed`
  (`$41` = `$FC` at `$DE63`) → stage 1-1 to its boss, first life lost at 3 269. The page is maps only
  (game.json `maps.run: false`); `src/place.ts` and `src/check.ts` are ready for a run.
- **The way on**, cheapest first:
  1. A console-accurate `$2002`/sprite-0 model in `game-kit/src/machine.ts` behind a new flag, off by
     default (the hit at dot x+1/x+2 of its line, the `$2002` read on BIT's last cycle, the flag
     cleared at line 261 dot 1, the odd-frame dot skipped only while rendering is on); search its
     alignment with the 16 RNG offsets (`src/experiments/d-grid.ts`, `par-grid.sh`) and the
     power-on seed again. Then every v2 game's sync once more (the flag is off for them).
  2. Or BizHawk/Mesen on this Mac (none now: no mono): play the bk2 there and capture its RAM per
     frame, then lay that over the kit (`Run.follow()`, DESYNC.md's last resort).
  3. Or the RNG steered: the TAS's pads with `$41` shifted where the run parts (`rng-shift.ts`,
     `course.ts --shifts`: +3 at 2 700 or +4 at 2 900 reaches stage 1-2) — the TAS's route, but not a
     game the console plays; the page would have to say so.
- **Objects** (§5) and **hacks** (§6): not started.

## 7. On the local xrom (2026-12-06, maps only)

- `finish.mjs`: public/maps/demon-sword (10 maps, 2052 KB → 748 KB with a palette), the VGMaps copies
  (`posts/vgmaps/xrom-maps-demon-sword.zip`, 1.76 MB, made, not sent), the build, seo-check 0 errors.
- The card art: `src/art.ts` → logo (the title's DEMON and SWORD on one line, power on, frame 900),
  hero and cover (frame 400 of the TAS, stage 1-1), og.png; the maps card from game.json
  `finish.previews.mapsCard` (stages 1-1, 2-2, 3-1, 3-2, 4). Year 1989 and Taito from the title
  screen ("© 1989 TAITO AMERICA CORP.").

## 8. What this run cost (/game-v2 in a fresh session; 2026-12-06)

Measured from the session's transcript as Alfred Chicken's §6 (turns = model calls, context = tokens
read per call). Maps only (the user's choice after the TAS would not play), no objects, no hacks.

| Part | Turns | Mean / peak context | Tokens read | Output |
|---|---|---|---|---|
| Main session (from the brief to the xrom commit and the push) | 253 | 229k / 381k | 58.0 M | 143k |
| Subagent: the desync search (machines × the 16 RNG offsets, shifts) | 89 | 134k / 181k | 11.9 M | 66k |
| **All** | **342** | | **69.9 M** | **209k** |

About $20-22 at the earlier runs' ratio ($0.28-0.32 per million read). Wall clock 7.9 h, the night's
wait for the user's answers included. Where it went: no /compact was run and the context passed 300k
in the maps and the publishing; ~20 M went into a TAS that could not be made to play (the replays,
the flag grids, the subagent). Next time: once the capture shows a BizHawk run dying, try the 16 RNG
offsets once and go to the maps.
