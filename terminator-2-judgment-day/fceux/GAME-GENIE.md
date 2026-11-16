# Terminator 2: Judgment Day (NES, USA) — a gun from level 1, Game Genie codes

A gun from the start: B fires instead of punching, from the truck stop on, and level 1's enemies
die of the shots — the plain ones of one, the bar's boss of seven. Found in the game's code and
tried on it (STATUS.md §17-§21); every code is eight letters, with the cartridge's own byte to
compare, so it changes the code only where it is meant to.

**FCEUX:** Tools › Cheats… → type a code into the Game Genie field → Add (repeat for every code).
The codes are for the USA cartridge.

## The gun (5 codes)

| code | what it does |
|---|---|
| XXKPOIVZ | B always fires a gun, never a punch (the attack reads "gun in hand" as 2) |
| ZEKPXSOT | — the second half of the above |
| AENOVSUY | the rounds never stop a shot |
| XXVOVZVZ | the T-800 holds the gun… |
| PEVONXOT | …the big one Cyberdyne gives (use **ZEVONXOT** instead for the bar's, held at the shoulder) |

## Shots that kill on level 1 (12 codes)

On level 1 the game has no gun: its enemies only ever ask whether a fist is on them. These make
them ask about the shot instead.

| code | what it does |
|---|---|
| ZKSLOEZE | the enemies of level 1 feel a shot's hit… |
| EOSLXAAP | …instead of a fist's |
| VSVUXAVV | the hit is used once (5 codes, one change of 5 bytes) |
| EVVUUAVV | |
| GEVUKEOZ | |
| AUVUSAAE | |
| AVVUVAKZ | |
| AAUOULZA | one hit kills a plain enemy |
| GKVULEOX | the bikers in white vests die of one shot too, from anywhere… |
| ENVUGAAO | (4 codes: they have a fist's reach test and their own health) |
| EUVUIAAZ | |
| AAELLPZA | …|

## The bar's boss (2 codes)

| code | what it does |
|---|---|
| AEXTIOPZ | the boss takes a hit from afar, not only from a fist's reach |
| AEUVGOZA | every hit takes a point of health off (seven shots kill it) |

## The biker on a motorbike (8 codes)

In the game he cannot be killed at all — no punch, no shot: he runs the T-800 down, rides off and
comes back. With these, a shot kills him as the others die (he blinks out). Only the gun codes are
needed with them.

| code | what it does |
|---|---|
| SLELOZSX | the biker on a motorbike dies of a shot… |
| ETELXZTV | |
| GAELUXPZ | |
| ZGELKXYO | |
| EPELSZEI | |
| GGELNZAX | |
| YZEUEXTV | |
| OLEUOZNK | …(8 codes, one change of 9 bytes; his engine's random roar is gone for it) |

## Shooting in the jump (FCEUX cheats, not a Genie alone)

In the game B does nothing in the air. This one needs a small routine laid in the cartridge's RAM, so
besides 3 Genie codes it takes 23 plain cheats (Tools › Cheats… → Address, Value → Add), every one;
with the gun codes, B fires in the jump and the jump goes on.

Genie: GKVPKGSX · AEVPSGVY · AVVPVGAL

Cheats (address:value): 6000:AD 6001:17 6002:07 6003:10 6004:0A 6005:4E 6006:17 6007:07 6008:20
6009:BA 600A:9D 600B:A9 600C:02 600D:85 600E:E8 600F:A5 6010:F6 6011:30 6012:03 6013:20 6014:B7
6015:9E 6016:60

## More power (6 codes, optional)

Five shots may fly at once and the strongest shot, as Cyberdyne's gun at full power.

EXNONIKZ · TAEPEVXT · EZXPXTKZ · TAXPUVXT · EZUOUTKZ · TAUOKVXT

## Notes

- With the gun codes B never punches, on any level.
- Clear the first bikers fast and the game shows its red "TARGET PROGRAM — FIND LEADER — USE ARROWS"
  screens for a while: that is the game's own, not a hang.
- The shots of level 1 are dark grey on the night: that level's sprite colours.
- From the hospital on, the game's enemies take shots in their own way; the codes do not change
  that.
