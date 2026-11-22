# Mighty Final Fight (NES, USA) — Game Genie codes

Tried on the game (STATUS.md §8): each on the TAS or on a game started from the title, on this
repository's headless NES (`src/experiments/hack-try.ts`). Most are the codes already known for the
game (fceux/KNOWN-CODES.md, from GameHacking.org), credited to their authors; "ours" were found in the
code here. Every code is eight letters, with the cartridge's own byte to compare (`src/known-codes.ts`:
the compare byte is in the bank the code is meant for). The codes at `$C000-$FFFF` lie in the fixed
banks; the ones at `$8000-$BFFF` were read-hooked over the whole run (STATUS §8).

**FCEUX:** Tools › Cheats… → type a code into the Game Genie field → Add (repeat for every code).
For the USA cartridge.

## Rounds

| code | what it does | by |
|---|---|---|
| PASGIYAA | Start on round 2 — Riverside | terpsfan101 |
| ZASGIYAA | Start on round 3 — Old Town | terpsfan101 |
| LASGIYAA | Start on round 4 — Factory | terpsfan101 |
| GASGIYAA | Start on round 5 — Bay Area | terpsfan101 |

## The hero

| code | what it does | by |
|---|---|---|
| EAXKNYAA | Invincible | gedowski |
| SZXNUPSA | Infinite health | terpsfan101 (Galoob's "Protection from most hazards") |
| SZKSNIVG | Infinite lives | Galoob |
| OZSATVOU AGSAYVEZ XTSEAVEE | Guy is much stronger | Galoob |
| OXKAXZSX AXKAUZIA | Experience 20 a blow | Galoob |
| SZSANASA | The special attack (A + B) costs no energy | terpsfan101 |
| AAUSZLLA AAKILLPA | The special move (B held + forward) from level 0 | ours |
| AEOAXXYZ AEXAOZAZ | Every blow raises a level | ours |

## Enemies

| code | what it does | by |
|---|---|---|
| GNVAITEO SNVATTGE | One hit kills | nolberto82 |
| APVYNEAU TASAXOPO | Hit anywhere | nolberto82 |

## RAM (FCEUX's Cheats window: address, value)

| cell | what it does | by |
|---|---|---|
| 006B = 05 | Maximum level | VisitntX |
