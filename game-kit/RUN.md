# run.json — one capture, one search for the music, shared by /ya and /game-v2

A game's TAS is found, downloaded and captured in FCEUX once. Whoever captures it (the workshop's
`/ya` for a video's clips, or `/game-v2` for the maps) leaves a `run.json` beside the capture; the next
command finds it and starts from it instead of capturing again and catching the sound driver again.

## Where it lies

Beside `movie_capture.play.txt`, in one of:

- `~/disassembler/<slug>/fceux/` — a game taken apart by `/game` or `/game-v2`;
- `~/xrom-art-prep/tas/<slug>/` or a folder under it (`fceux/`, `fceux-lead1/`) — a run `/ya` made for a
  game that had no folder yet.

`node ~/disassembler/game-kit/bin/run-json.mjs find <slug>` lists every one, newest first.

## Who writes what

- **The run** — `capture.sh` (`.claude/skills/game/fceux/capture.sh` in the workshop) writes it after
  every pass: `run-json.mjs capture <dir> --rom <rom> --movie <fm2>`. A pass over another movie or
  another ROM drops `music` (its frames were of the old capture) and keeps the old file as `run.json.old`.
- **`tas`** — whoever downloaded the movie: `run-json.mjs set <dir> --tas 2717M --author MESHUGGAH`.
- **`music`** — whoever caught the driver: `/ya` step 2.3 (the table frame → song → screen), or the
  music pass from the cartridge. Edit the JSON by hand, then `run-json.mjs check <dir>`.

## Who reads it

- `/game-v2` §0: `new-game.mjs <slug> <rom> --from <dir>` takes the movie, clones the capture (APFS
  clone, no extra disk) and this file into `fceux/`, and writes STATUS §1–2 from them: §2 (capture) is
  done. Refused when the capture's ROM is not the game's PRG+CHR. The song starts are a first guess at
  where levels begin (§4: the levels' names and the run slider's marks).
- `/ya` step 2.1: a capture with `run.json` is a run we already have; with `music` filled, step 2.3 is
  done too — check one start on the headless NES and cut the clips.

## The format

```jsonc
{
  "rom": "~/roms/dendy/nes/Silent Assault (USA) (Unl).nes", // as passed to capture.sh (.nes or .zip)
  "romSha1": "…",          // SHA-1 of the iNES file (out of the zip when zipped)
  "prgChrMd5": "…",        // MD5 of PRG+CHR = an .fm2's romChecksum
  "movie": "~/xrom-art-prep/tas/silent-assault/meshuggah-silentassault.fm2",
  "movieSha1": "…",
  "movieFrames": 19650,    // input rows
  "capture": "movie_capture.play.txt", // beside this file
  "captureFrames": 19647,  // the last `f` line
  "captured": "2026-12-09",
  "fceux": { "args": "", "genie": "", "ram": "" }, // capture.sh's FCEUX_ARGS, CAPTURE_GENIE, CAPTURE_RAM
  "tas": { "id": "2717M", "author": "MESHUGGAH", "url": "https://tasvideos.org/2717M" },
  "music": {
    "by": "/ya 2026-12-09",
    "driver": {
      "init": "$C9F5",     // the routine that starts a song
      "song": "A",         // where it takes the song: a register or a RAM cell
      "songRam": "$57",    // the current song in RAM, if there is one
      "play": "",          // the per-frame routine, if known
      "how": "a song starts when INIT runs; the id is A on entry" // how to catch a start in a capture
    },
    "starts": [
      // frame: the capture's `f` number (= the movie's frame). from: run | after-run | own-play | poke.
      // track: the workshop collection's track (public/tracks/<slug>/notes), name: the clip's name.
      { "frame": 398, "song": 0, "track": 1, "name": "theme", "from": "run", "screen": "round 1, the night road" },
      { "song": 1, "track": 2, "name": "ending", "from": "after-run", "screen": "the Sphinx of round 8",
        "how": "left to itself after the movie's last frame: frame 19725" }
    ]
  }
}
```

A start with `from: "run"` has a `frame` inside the capture; any other has `how` (the pokes, the
pads, the frame of our own play) so it can be played again.
