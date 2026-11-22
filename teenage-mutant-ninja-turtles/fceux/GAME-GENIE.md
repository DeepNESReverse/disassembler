# Game Genie codes for Teenage Mutant Ninja Turtles (USA)

For the USA cartridge (PRG+CHR SHA-1 `b239c2d48e84ca676dee4461d4d6a1f77f34255d`). In FCEUX: Tools ›
Cheats… → the Game Genie field → Add, for every code of a line. Each one is tried on the run on the
headless NES (STATUS.md §9-§10, `src/experiments/hack-try.ts`); every 8-letter code's compare byte is
the one bank's at that address (`src/known-codes.ts`), but `APVLNAEI` (banks 4 and 5).

## Known codes (GameHacking.org, fceux/KNOWN-CODES.md), checked here

| Codes | What | By | Checked (STATUS §9) |
| --- | --- | --- | --- |
| `GXSOUAST` | Don't take most damage | Galoob | the hits of frames 646 and 701 take nothing: the health stays `$80` |
| `AOXPSPEY` | All enemies die in one hit | Abystus | `$99A5 BEQ` → `BPL`: the first hit ends an enemy |
| `EIEVEYEY` | Enemies and projectiles frozen in place | Mezmorize | the enemies stand where they are (their screen place moves with the camera only) |
| `GPUOLNZA` | 20 missiles on pick-up | Galoob | frame 20 573: the missiles `$BF` go to `$14`, not `$0A` |
| `TAKOPYLA` | Double rope on pick-up | Galoob | frame 31 265: the ropes `$A7` go to 6, not 3 |
| `SXVXTLVG` | Never lose rope | Galoob | frame 32 959: a rope used, `$A7` stays 3 |
| `AAEYUTPA` `SZNVZAVI` | Infinite sub-weapons for all turtles | Ramdemann | frames 25 217-25 268: the turtle's count `$AB` stays `$13` |
| `ZUNOATGP` | Pick up 50 weapons at a time | Galoob | works differently: only a new kind of weapon is set to 50; the same kind picked again adds 20 as without it (`$96FB`) |
| `SZSXXPVG` | Infinite time underwater | Ramdemann | the dam's clock `$BB` stays `$8C` |
| `NYKUUZPE` | Only one bomb to disarm in the dam | Ramdemann | the first bomb defused sets all eight bits of `$7D` (`$FF`) |
| `EYNUKLEI` | Shredder does nothing during the final battle | Ramdemann | frame 59 080 on: he stays at x `$60` |
| `AEOOGTZA` | Full energy boost from pizza slices | Galoob | the patch read (`$969B BCC` skips the full health), not met in the run (it takes whole pizzas) |

## Our own (STATUS §10)

| Codes | What | Checked |
| --- | --- | --- |
| `LANXYYZA` `KNEZPNSN` | Walks faster (×1.44): 3.25 px a frame in the interiors | the table `$A77D` (bank 4), Right held from frame 3 345 |
| `GANXYYZA` `UNEZPNSN` | Walks twice as fast (×1.9): 4.25 px a frame | the same: 46 px in 30 frames for 24 |
