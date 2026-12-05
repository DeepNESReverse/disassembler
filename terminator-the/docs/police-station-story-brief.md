# Brief: "The police station that cannot exist" — a short and a Reddit post

For an agent who takes this over. Chat with the user in Russian; files in English. Everything below
was found in one session on 2026-12-05/06 (the session that took The Terminator apart with /game-v2);
the proofs are in `/Users/alex.m/disassembler/terminator-the/STATUS.md` (§4 and §6) and the
experiments named there. Do not re-derive the facts: use them, and say where each comes from.

## What to make

1. **A vertical short** (YouTube Shorts + TikTok, the xrom channel; 9:16) telling how the level's map
   was worked out, ending on the impossible corner. Use the workshop's shorts tooling and notes
   (memory: `shorts-index.md`, `short-first-second.md`, `cover-no-spoiler.md`); the first second must
   hook (e.g. the 3D building turning, "this building can't exist"). Do not render before the user
   has seen it in the browser (memory `no-video-render-without-browser-check.md`).
2. **A Reddit post** (u/xromdev, r/romhacking first): use the `reddit-post` skill (a draft at
   `reddit/<slug>.md` in the workshop, pictures in `reddit/<slug>/`, shown at
   http://localhost:4000/posts). Rules from memory `reddit-promotion.md`: short, plain words, no long
   dashes, no bold lists, no link in the body (a link goes in a comment), a gallery with captions,
   nothing that reads as AI-written; the game's name in the title.

Show the user a storyboard / draft first; expect corrections.

## The story, in the order it happened (with the numbers)

1. **The level.** The Terminator (NES, 1992, Bethesda/Radical? — check the credits before naming a
   developer), Los Angeles 1984, the police station (level record 13, one strip 4640 px wide in the
   cartridge). The TAS used: AKheon's TASVideos 1725M.
2. **"It's one picture, but the game never shows it as one."** The camera jumps around the strip:
   the TAS walks the corridor, steps into a doorway and the camera leaps 700 px to the right, then
   back, then 2300 px to the left (frames 15 239, 15 442, 15 636).
3. **The corridor is drawn twice.** Columns k and k + 192 (1536 px apart) are the same for 131 of 192
   columns. The level is one corridor copied, two wings (the user's idea: a building like a П).
4. **The passages.** Three short screens (portraits, lift, burning door) each join the *same* doorway
   of the two copies: in at one wing, out at the same spot of the other wing, 1536 px away, through a
   passage only 256 px long. Found from the user's own play recorded in the workshop's player
   ("Record screens"): 1456 ↔ 2992, 1184 ↔ 2720, 672 ↔ 2208.
5. **The 3D scene.** The two wings stood as two walls 256 px apart (the passage's length — an
   assumption, the game sets no distance), the passages square between them, floors levelled (the
   passage floor 64 px lower: the hero stands at y 152 there, 216 in the corridor). The TAS played on
   it, the scene turning as the hero goes into a passage. Page:
   http://127.0.0.1:4333/src/play/police-3d.html (served by `npm run maps` in
   `/Users/alex.m/disassembler/terminator-the`; buttons Front / From above / the passages / ▶ Run;
   drag turns, Space + drag moves, wheel zooms; the panel top-left shows/hides kinds of rooms).
6. **Stairs and lifts that jump.** Four links that are not passages (letters A–D on the scene): a
   stair from the lower floor at 1008 to the other wing's upper floor at 472, a lift 720 ↔ 736, a
   stair 1504 ↔ 480 inside one wing, the burning passage's lift ↔ the wing's lift.
7. **The rooms are templates.** Only three rooms exist in the cartridge (a desk, cabinets, a fire),
   but behind many doors: the agent (headless) walked into every door — `src/experiments/room-shots.ts`
   — and 13 doors lead into these three. A room's own doorway, drawn on its right wall in
   perspective, *is* the corridor door it is entered by (the user's insight), so each room stands
   square to the wall of its door. Things in rooms: the desk room holds one heart, the cabinets three,
   the same behind every door.
8. **The impossible corner.** With the rooms set at their doors, the desk entered from the portraits'
   passage (its door 32 px from the passage's front end, at x 1456) and the fire entered from the
   corridor's door (x 1520, 64 px further) take the same corner of the building: one room goes
   through the other (STATUS §6, "An impossible corner"). Honest caveat: it rests on the 256 px wall
   distance; the doors are too close for any distance to clear it fully.
9. **Side findings worth a caption** (optional): the TAS shows two rooms undrawn (garbage on screen,
   frames 11 579-11 784 in the building before; 2 679-2 850 in the sewer) — the maps page now draws
   those rooms from the cartridge; cracked doors cannot be entered (told apart by their black pixels:
   155 against 42); the way out (Sarah Connor) is the other wing's upper door at x 17.

## The pictures to take (headless where possible)

- The 3D scene: "From above" (two walls and three passages like a ladder), turning into a passage,
  the impossible corner close up (the desk and the fire crossing), the room doors with their rooms.
  Take them from the page (Playwright/Chromium against :4333; the server is the game's own, start it
  with `npm run maps` in the game folder if it is down; never touch :4000).
- The strip as the cartridge has it: `/Users/alex.m/disassembler/terminator-the/out/levels/record-0d.png`.
- The rooms' shots: `out/levels/rooms/*.png` (+ `rooms.json`, door → room).
- The TAS's garbled room (frame 11 678) and its explanation: `src/experiments/room-redraw.ts`.

## Rules

- No requests to xrom.dev; ~/xrom stays uncommitted; commit only your own files (in `~/disassembler`:
  `git add <paths>`, no Co-Authored-By).
- FCEUX only through the game skill's capture.sh if ever needed (it should not be).
- Facts as above; anything new must be proved on the cartridge and added to STATUS with its
  experiment.
