# Experiments

The questions every game's reverse engineering asks, answered for any game: run them from the game's
folder (or with `GAME_DIR=`), `node --experimental-strip-types --no-warnings libs/kit/src/experiments/<name>.ts …`.
They read `game.json` (the ROM, the TAS, `maps.levelCell`) and the FCEUX captures under `fceux/`; each
file's header has its arguments and the game it came from. `args.ts` is their shared command line.

On the FCEUX capture (`fceux/movie_capture.play.txt`, `--capture` for another):

- **capture-areas**: which stage/area is the run in, frame by frame, and which cell holds it? `capture-areas.ts [cell hex …] | --find | --seen frame:value,…`
- **capture-rare-cells**: which cells change seldom in FCEUX's run (level, area, lives)? `capture-rare-cells.ts [max 40] [min 3] [--from F] [--to T]`
- **counters**: which cells count something (few changes, small values) over a stretch? `counters.ts <from> <to> [max 30] [--maxv 20]`
- **cell-values**: every value a cell takes over the run, and on how many frames. `cell-values.ts [cell hex …]`

On the TAS played on the headless NES (`run.ts`):

- **rare-cells**: which cells change seldom on this NES? `rare-cells.ts [max 40] [--min 3] [--from F] [--to T]`
- **run-stills**: what does the run look like where the level cell changes (and on given frames)? `run-stills.ts [frame …] [--cell 0d] [--after 60] [--every n] [--show cells] [--to T] [--out dir]`
- **callers-of**: who calls the routine at a PRG offset, with X, Y and the return chain? `callers-of.ts <PRG hex> <from> <to>`
- **oam-writers**: which instructions build the sprite page, and which page does `$4014` send? `oam-writers.ts <from> <to> [--page 02]`
- **io-reads**: which I/O registers does the game read each frame, from where, and what does it get? `io-reads.ts <from> <to> [--only 2002,4016]`
- **lag-frames**: where does the game lag, here and in FCEUX, and where do the two part (`--nmi`: NMI entries, RTIs, cycles)? `lag-frames.ts <from> <to> [--nmi] [--idle cpu hex]`
- **free-ram**: which RAM does no access of the run touch (room for a hack)? `free-ram.ts [to] [--from F] [--min 4]`
- **addr-reads**: which banks and bytes does the CPU read at these cartridge addresses (a Genie code's compare)? `addr-reads.ts <address hex> … [--from F] [--to T]`
- **hack-try**: what does a hack change, the game and the hacked game side by side? `hack-try.ts <from> <to> [--cheat id,…] [--genie CODE,…] [--pin cell=value,…] [--cells …] [--every 10]`

Against FCEUX's timing (`fceux/timing/` from `CAPTURE_TIMING=1`, `fceux/trace/` from `CAPTURE_TRACE=<from>:<to>`):

- **cycle-compare**: are the two NESes in step to the cycle; where do their mapper/PPU writes first part? `cycle-compare.ts <from> <to> [--all]`
- **frame-ends**: where is the CPU as each FCEUX frame ends, here and there? `frame-ends.ts <from> <to> [--all] [--cells 43,44]`
- **trace-compare**: instruction by instruction, where do the two CPUs part? `trace-compare.ts [dir fceux/trace]`

From the cartridge alone:

- **code-refs**: which instructions name an address (a RAM cell, a register)? `code-refs.ts <address hex> … [--window 2000|4000|8000] [--illegal]`
- **states-check**: does a run from a cached state give the same game as one played from power-on? `states-check.ts <frame> …`
