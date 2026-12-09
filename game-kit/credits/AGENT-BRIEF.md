# Brief for a credits agent (one batch of games)

You extract the **staff credits** (staff roll, ending credits, "STAFF", "PRESENTED BY", "THANK YOU FOR PLAYING")
of NES games that are already taken apart in `~/disassembler/<game>/`, **without playing to the ending by hand**:
you find in the code how to start the credits programmatically, run them on the headless NES, and read them.

Read first, in this order:
1. `/Users/alex.m/disassembler/game-kit/credits/PROMPT.md` — the full task (written in Russian): the ladder of
   methods (steps 0–5), the composer rule, the forbidden things. The site part of it is NOT yours (see below).
2. `/Users/alex.m/disassembler/game-kit/credits/LESSONS.md` — step 1 already run on every game (which games have
   plain-text credits, the "A" code, the offsets), and the worked example Double Dragon II with the recipe.
3. `/Users/alex.m/disassembler/double-dragon-2/src/credits.ts` and `/Users/alex.m/disassembler/double-dragon-2/credits/credits.json`
   — the worked example: one poke at the main loop's mode dispatch from the title screen, the page taken when its
   hold ends, the lines read from the cartridge's own list and checked byte by byte against the nametable.
4. `/Users/alex.m/disassembler/game-kit/credits/sweep.txt` — the step-1 hits per game; `roms.tsv` — each game's ROM.

Tools: `romtext.py <rom> WORD…` (relative text search), the game's own tools — v2 games (with `game.json`) run the
kit from the game folder: `node --experimental-strip-types --no-warnings libs/kit/src/dis.ts|who-reads.ts|taint.ts …`;
v1 games have their own `src/dis.ts`, `src/machine.ts`, `src/run.ts`, `src/who-reads.ts`. Read the game's
`STATUS.md` first (step 0): the ending, the game-mode byte or the TAS's end are often already known.

Lessons from Double Dragon II: static search was much cheaper than dynamic — find the text table, the pointer to
it (byte search in the ROM), the code that reads it (`dis.ts`), its caller (search `20 lo hi` / `4C lo hi`), up to
the main loop's dispatch; then one poke from power-on. A `who-reads` over 3000 TAS frames from frame 0 without a
state cache cost 4.7 minutes and found nothing. Running from power-on with a poke is ~150 frames/s.

## For each game of your batch

Deliver in `~/disassembler/<game>/`:
- `credits/credits.json`, the same keys as Double Dragon II's:
  `{ game, method, trigger: { pokes | jump | tasFrame, frames, … }, read: "nametable" | "by eye", encoding?,
  pages: [{ frame, png, lines: [...] }], roles: [{ role, names: [...] }], composer: [...] | null }`;
  with no credits at all: `{ game, none: true, method: "<what was tried>", pages: [], roles: [], composer: null }`.
  `lines` and `names` exactly as the game writes them (capitals, initials, dots kept). `composer`: the names under
  a MUSIC / SOUND COMPOSER / COMPOSED / 音楽 role, as written — not a sound programmer, not "sound effects" alone
  unless it is "music and sound".
- `credits/page-<n>.png`: each page, the whole 256×240 frame, taken when the page is complete (not mid-fade or
  mid-scroll; for a scrolling roll take a frame each time a new block of text is fully on screen, no duplicates).
- the script that repeats it all with one command: `src/credits.ts` (or `credits.ts` beside game.json for v2 games),
  doc comment at the top saying the poke/jump and why, like Double Dragon II's.
- `credits/NOTES.md` (Russian): the ladder step that worked, the poke or jump, time spent, how the text is stored
  (plain / compressed / tiles), dead ends, and the composer vs `music.composer` in `~/xrom/src/content/games.ts`
  (read only) — any mismatch goes here.

Check every page picture yourself (Read the PNG) before declaring the game done.

Give up on a game after ~45 minutes: write what you tried into its NOTES.md, `credits.json` with
`"gaveUp": true`, and go on. A failing game never stops the batch.

## Do not

- Do not touch `~/xrom` (read only), `LESSONS.md`, `REPORT.md`, other games' folders, or `game-kit/` sources. The
  main session puts the results on the site and merges the lessons.
- No git commits (the main session commits), no `git add`, no stash, no checkout.
- No requests to xrom.dev. No FCEUX windows (headless NES only). No new TAS downloads. Never copy a ROM.
- Do not start long jobs in parallel: one game at a time.

## Report back

One line per game: game — found / none / gave up — method (poke/jump) — pages — composer as written — anything the
main session must know (mismatch with xrom, a page read by eye, a doubt). Keep it short; details are in NOTES.md.
