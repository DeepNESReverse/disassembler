# game-kit

What every game taken apart with `/game-v2` shares, in one place instead of a copy per game (the
cost study of 2026-12-05 found `machine.ts` in five diverged versions, and ~2 000 lines of plumbing
copied into every folder). A v2 game folder holds only what is its own — the level format
(`level.ts`), the world's geometry (`maps.ts`), the camera (`check.ts`, `src/place.ts`), the objects,
the hacks — and links here:

```
<game>/libs/kit      → ../../game-kit
<game>/libs/nes      → ../../game-kit/libs/nes        (xrom-nes, one pinned commit for every v2 game)
<game>/libs/maps-run → ../../game-kit/libs/maps-run   (xrom-maps-run: the canonical maps page)
```

Why a folder in this repository and not a package or a submodule of its own: a submodule pins a
commit per game, which is how the five machines drifted apart (a fix made in one game never reached
the others); a folder here is one version for every v2 game, cloned with the repository. A game that
must freeze replaces its `libs/kit` link with a copy. `~/xrom-libs/nes` is not touched (the site and
the workshop use it; the FCEUX quirks are for the TAS only). `~/xrom-libs/maps-run` is an older line
of the maps page (6 commits, nothing links it); `xrom-maps-run` (here in `libs/maps-run`) is the one.

## What is here

| Path | What |
|---|---|
| `src/game.ts` | `game.json` of the game folder (the current directory or `GAME_DIR`) |
| `src/machine.ts` | the FCEUX-matching machine, every quirk behind a flag (`DESYNC.md`), save states |
| `src/run.ts`, `src/states.ts` | `new Run(); run.to(f)` — the TAS in step with FCEUX, from cached states on disk (`runs/states/`) |
| `src/sync.ts` | the capture against this NES, frame by frame (`--json` for the numbers) |
| `src/rom.ts`, `movie.ts`, `capture.ts` | the cartridge in place, the `.fm2`, the FCEUX capture |
| `src/taint.ts`, `who-reads.ts`, `who-writes.ts`, `vram-origins.ts`, `dis.ts` | where a byte comes from, who reads or writes a cell, the disassembly |
| `src/game-genie.ts`, `shots.ts`, `replay.ts` | Genie codes on the machine, stills without the TAS, the movie straight from the `.fm2` |
| `src/experiments/` | the common experiments (their README) |
| `maps/take-pack.ts` + the game's `place(f)` | the run packed for the maps page (`maps/layout.ts`) |
| game.json `maps.chrRam: true` | a CHR RAM cart (no CHR ROM, e.g. The Blues Brothers): the take carries the 8 KB of CHR RAM per frame as changed bytes, the page draws from it, public.ts writes no cart.bin.gz |
| game.json `maps.seams: true` | the maps page takes POST /seams (the maps moved by eye in the workshop, `{ "<piece id>": { dx, dy } }`): the game's seams.json, its src/maps.ts run anew, the run re-packed in the background (The Terminator's player.js has the page side) |
| `maps/scene3d.js` | a level of maps.json as a 3D scene (each piece at its map place and a depth/turn the game gives it; the take played on it, the scene following the hero, nearer pieces faded; drag/Space/wheel): for places the game shows a part at a time that make one building (The Terminator's Los Angeles `src/play/la-3d.html`; its police station `police-3d.html`, hand-made, the first) |
| `maps/adapter.js` | the default run adapter of the maps page (the PPU drawn from the take) + the slider's section marks |
| `maps/serve.ts` | the game's maps page on its port (`launch.json` "maps-&lt;slug&gt;") |
| `maps/public.ts`, `maps/previews.ts`, `maps/vgmaps.py` | xrom's static maps (no ROM), the chapter cards' pictures, VGMaps' copies |
| `bin/new-game.mjs` | a new game folder from `template/`; `--from <dir>` starts from a run captured already (by `/ya`) |
| `bin/run-json.mjs`, `RUN.md` | `run.json` beside every FCEUX capture: the run (ROM, movie, hashes, TAS) and the music's song starts, so `/ya` and `/game-v2` capture and catch the driver once (`find <slug>`, `check`, `show`) |
| `bin/finish.mjs` | the mechanical finish: pack → public → repack → previews → art → tile → VGMaps → games.ts/es/ru stubs → build → seo-check |
| `DESYNC.md` | which flag for which desync |

Every tool runs from the game's folder: `node --experimental-strip-types --no-warnings libs/kit/src/sync.ts`.

## Checked on Predator (2026-12-05)

The kit against Predator's own files (`predator/game.json`, `src/place.ts`, `src/play/v2.js`,
`src/kinds-public.ts`): sync 23 of 48 619 frames as before (first 5 448); take.bin.gz, tas.json,
run-marks.json byte for byte; the public folder byte for byte but player.js (new code: on 502 frames
the same pixels, places and sound writes); the previews and the 30 VGMaps copies byte for byte.
Front Line through flags: 36 of 9 552 frames as its own machine. `run.to(f)` from the cache: the same
RAM and picture, 0.2-3 s instead of 7-52 s.
