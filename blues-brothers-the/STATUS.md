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
