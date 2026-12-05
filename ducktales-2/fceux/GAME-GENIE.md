# DuckTales 2 (NES, USA) — Game Genie codes

Tried on the game (STATUS.md §10-§11): each on the TAS, or on the TAS with the pads scripted from a
frame on, on this repository's headless NES (`src/experiments/hack-try.ts`). Most are the codes
already known for the game (fceux/KNOWN-CODES.md, from GameHacking.org), credited to their authors;
"ours" were found in the code here. Every code is eight letters, with the cartridge's own byte to
compare: the known ones all lie at `$C000-$FFFF`, the fixed bank; ours at `$895F` compares a byte only
bank 6 holds there.

**FCEUX:** Tools › Cheats… → type a code into the Game Genie field → Add (repeat for every code).
The codes are for the USA cartridge.

## Scrooge

| code | what it does | by |
|---|---|---|
| SZONTZSA | Infinite energy: a hit takes nothing off | VisitntX |
| GAONPXAA | Take less damage: half a dot a hit | Galoob |
| ZAONPXAA | Take very little damage: a quarter of a dot a hit | Galoob |
| APONPXAA | Take more damage: two dots a hit | Galoob |
| ESOTVAEY | Invincibility: the blink after a hit never ends | VisitntX |
| SGXGZGVG | Infinite lives | VisitntX |
| AAEKAPZE | Start with 9 lives | Galoob |
| ASNKPAAL | Start with full energy: five dots | Galoob |
| SXXTVLVG | Moon jump | Cyperium |
| AEOVELLA | Jump through the roof: higher jumps | Cyperium |
| PXVVPOVP ZKVVGOGK ENVVIPNP XOVVTPXT | Jump in midair (use all four) | nolberto82 |
| ESKTNPSZ EIXTXZSZ | Walk through walls (use both) | Cyperium |
| APOTOGZK SZEVVGVA | Walk on endless pits: a fall stops at the pit's bottom (use both) | Cyperium |

## The treasures

| code | what it does | by |
|---|---|---|
| YNNKIAAK | Start with all seven pieces of the treasure map | ours |
| XTSENPAV | The hidden treasures show at once: no strike needed | ours |
| PEKSPLPE | A small diamond is worth $9,000 for $1,000 | Galoob |

## The game

| code | what it does | by |
|---|---|---|
| AEEGTEVP OZESYTEN | Skip the intro screens (use both) | nolberto82 |

## The developers' debug mode (an FCEUX RAM cheat, not a Genie code)

Tools › Cheats… → Address `00D8`, Value `01`, Add. No hit hurts; pad 2's A goes to the next level and B to
the one before; Select on pad 1 freezes the game until pressed again. Ours: no code of the cartridge ever
turns it on (STATUS §11).
