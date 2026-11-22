# Chip 'n Dale Rescue Rangers (NES, USA) — Game Genie codes

Tried on the game (STATUS.md §10-§11): each on the TAS or on a zone started from the title, on this
repository's headless NES (`src/experiments/hack-try.ts`). Most are the codes already known for the
game (fceux/KNOWN-CODES.md, from GameHacking.org), credited to their authors; "ours" were found in
the code here. Every code is eight letters, with the cartridge's own byte to compare: the ones at
`$C000-$FFFF` lie in the fixed bank, and the two at `$8000-$BFFF` (`ESSEZAEY`, `ESOAGAEY`) have a
compare byte that only their own bank has at that address over the whole run
(`src/experiments/addr-reads.ts 80da 8094`).

**FCEUX:** Tools › Cheats… → type a code into the Game Genie field → Add (repeat for every code).
The codes are for the USA cartridge.

## Chip

| code | what it does | by |
|---|---|---|
| AOEITEEN | Infinite energy: a hit never takes a heart away | Galoob |
| ESSEZAEY | Invincible after the first hit: the blinking never ends | VisitntX |
| GAOITXOO | Infinite lives | Ramdemann |
| ZEXKNPTE | Mega-jump: 2.2 times as high (146 px for 67) | Galoob |
| AAKGSGPA SXXKEOZA | Jump in midair (use both) | Abystus |
| EIEVVTEY EIUVVTEY | Walk through walls and crates (use both) | Mezmorize |
| ZAEKNPPA | Runs faster: 2.8 px a frame for 1.8 | ours |
| LAEKNPPA | Runs twice as fast: 3.8 px a frame, the camera keeping up | ours |

## The zones

| code | what it does | by |
|---|---|---|
| ENUGZAEI | Slow motion: the game at half speed | Mezmorize |
| ESOAGAEY | No enemies: the zones' lists place nothing | Mezmorize |
| GEKTTIAA VVKVASTU TUKVGSVV SXKVPISA | Bosses fall at one hit (use all four) | Letzter_wunsch |

## Start in a zone (one of these)

hybrid's template `?AEKLTA?` (GameHacking.org), found again in the code: the game's start sets the
zone with `LDA #$00 / STA $31` at `$C60A`.

| code | zone |
|---|---|
| PAEKLTAA | A |
| ZAEKLTAA | B |
| LAEKLTAA | C |
| GAEKLTAA | D |
| IAEKLTAA | E |
| TAEKLTAA | F |
| YAEKLTAA | G |
| AAEKLTAE | H |
| PAEKLTAE | I |
| ZAEKLTAE | J |
