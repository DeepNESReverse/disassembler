# The TAS parts from FCEUX: which flag

`libs/kit/src/sync.ts` plays the FCEUX capture's pads on the headless NES and compares the RAM every
frame. The machine (`src/machine.ts`) has every FCEUX quirk the games have needed so far, each
behind a flag in game.json `"machine"`. **The defaults are Predator's machine** (2026-12-05: 23 of
48 619 frames one cell off and back) — start there; change a flag only on the desync it cures, prove
it with the frame numbers, and write the frame and the flag into STATUS §3. Try a flag without
editing game.json: `OPEN_BUS=1 node … sync.ts` (names in `fromEnv`).

Read this only when sync.ts reports a desync. Find the first bad frame, then:

| What you see (the first bad frame, its cells) | Flag (game.json `machine`) | Where it was found |
|---|---|---|
| Cells the game reads before writing differ from frame 1 (zeros here, `FF` in FCEUX) | `fceuxRam: true` (default) | Terminator 2 (title reads unwritten cells) |
| The game's random numbers part early and never come back | `seed: { at, cells, values }` — the instruction after the seed is made, FCEUX's values | Terminator 2: `at` `$A52D`, cells `$06FC/$06FD` = 02/02 |
| A cell reads `$5000-$7FFF` and gets the wrong byte | board **without** PRG RAM (AxROM, UxROM, CNROM, NROM): `openBus: true`; **with** it (MMC1, MMC3): `openBus: false` (default) | Battletoads & Double Dragon (AxROM, `$60xx` on frame 6 800) / Predator (MMC1, `$7FFD` from frame 4 193) |
| Low bits of a `$2002`/`$2004` read, or a write-only register read back | `ppuBus: true` (default) | Cliffhanger (`$CF32`, the floor walker, the last boss) |
| A second NMI in one frame; the game a frame ahead of FCEUX from then on | `lazyClear: true` (default: the `$2000` write that turns the NMI on reads FCEUX's cleared flag) | Predator (`$F2C5/$F2D7`, frame 6 565) |
| The game hangs polling `$2002` with the NMI on; NMI timing races | `fceuxStatus: true`, `fceuxFrame: true` (defaults) | Bad Dudes (`$F697`) |
| A main loop that spins a random number until the NMI drifts by a few cycles | `fceuxClock: true` (default: FCEUX's power-on at line 240, two dead frames, its dot clock) | TMNT III (`$43/$44`) |
| The run parts where DMC samples play | `dmcStall: true` (default: 4 cycles a fetch) | TMNT III's voices |
| MMC3 IRQ races (`SEI … CLI`, bank switches between two IRQs) | `fceuxFrame: true` (default: IRQ against `_PI`, MMC3 clocked at FCEUX's hook dot); `renderAtHook: false` only for a game that turns rendering off inside the pre-render line *and* wants the older line-start rule | Bad Dudes (frame 513), TMNT III (frame 79 166) |
| A sprite-0 wait leaves a pass early or late | `sprite0Dot: 1` (default: FCEUX's per-pixel `CheckSpriteHit`); `"line"` = the older line-start rule | Battletoads & Double Dragon (`$9401`, `$94AB`, `$97D8`) |
| A raster split a row off after a mid-line `$2006` | `fixY: true`, `fixYDot: 253` (defaults) | Battletoads & Double Dragon (frame 42 209) |
| A scroll Y of `$F0-$FF` (rows 30-31) draws the wrong rows; a sprite-0 wait never ends | `loopyY: true` (default) | TMNT (frame 701) |
| The game reads its pad in the main loop and is off by a frame on some frames | game.json `run.padsAt: 240` (pads at FCEUX's frame start) | Front Line (frame 7 444), Thexder |
| A main loop that runs over a frame (never idles) drifts off FCEUX by a few cycles where the pad changes, and tens of frames later the NMI catches it a frame's work behind (the scroll 2 px off); `padsAt: 240` alone makes it worse | `livePad: true` **with** `run.padsAt: 240` (FCEUX's `ReadGP`: every `$4016/$4017` read takes the pad as it is then, not a copy latched at the strobe; a read straddling line 240 gets the new pad's high bits). Find it with `frame-ends.ts` `DRIFT=1` (the first frame off 0) and a `CAPTURE_TRACE_REGS=1` trace of the pad loop | Fist of the North Star (`$D212`, read until two agree; frame 6 885: 13 419 → 111 of 26 547, all one cell) |
| The movie has a soft reset (an `.fm2` row with `1` in its first field) | nothing: `softReset()` is pressed by Run and sync.ts | Bad Dudes (frame 5) |
| Two-player movie | nothing: pad 2 is read from the movie (`buttons2`) | TMNT III, BT&DD |
| Sprite DMA timing | `dmaCycles: 512` (default) | Bad Dudes |

The older games' machines, for reference (do not copy them; set the flags): DuckTales, Chip 'n Dale,
TMNT II/III, Thexder, Front Line ran with `lazyClear: false`, `loopyY: false`, `fixY: false`,
`sprite0Dot: "line"` (Front Line checked on the kit: 36 of 9 552 frames, as its own machine).

## Still parting? (in a subagent: these searches are long)

- **Find where FCEUX and this NES first differ in time**: capture again with
  `CAPTURE_TIMING=1 capture.sh … <game>/fceux/timing` (a `t` line per mapper write with FCEUX's cycle,
  a `c` line per frame end) and run the kit's `experiments/cycle-compare.ts` / `frame-ends.ts`.
- **Find the instruction**: `CAPTURE_TRACE=<from>:<to> CAPTURE_UNTIL=<frame> capture.sh … <game>/fceux/trace`
  and `experiments/trace-compare.ts`. Two FCEUX runs need not share the cycle count's origin: align by frame.
- **A BizHawk movie** (`.bk2`) converted to `.fm2`: NesHawk reaches the first pad read a frame earlier
  (`LEAD=1`, Bart) and may count a frame more where a stage loads (Predator: `MEND=row:k`, twice in
  48 618 frames). `predator/src/bk2-to-fm2.ts`, `shift-search.ts`, `shift-play.ts`.
  **Not always**: Defenders of Dynatron City's NesHawk movie needs **no** lead frame (`LEAD=0`). With
  the default `LEAD=1` FCEUX and the headless NES agree frame for frame (sync.ts: 0 bad) on a game that
  is not the TAS's — the hero stuck on the first street. sync.ts compares FCEUX with this NES, never
  with BizHawk: **after the capture, check that the run goes where the TAS goes** (its levels in the
  author's notes / the publication's length, the level cell's sequence with `replay.ts --watch`), and
  try `--off -1/1` (`defenders-of-dynatron-city/src/experiments/mend-play.ts`) when it doesn't.
- `Run.follow()` (FCEUX's RAM laid over this NES's) is a last resort: Bad Dudes' picture froze.

A new FCEUX quirk goes into `src/machine.ts` **behind a new flag, off by default**, with a row here;
then run every v2 game's sync again (their game.json, `npm run sync` in each folder).
