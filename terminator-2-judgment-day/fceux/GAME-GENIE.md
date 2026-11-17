# Terminator 2: Judgment Day (NES, USA) — a gun from level 1, Game Genie codes

A gun from the start: B fires instead of punching, from the truck stop on, and level 1's enemies
die of the shots — the plain ones of one, the bar's boss of seven. Found in the game's code and
tried on it (STATUS.md §17-§21); every code is eight letters, with the cartridge's own byte to
compare, so it changes the code only where it is meant to.

**FCEUX:** Tools › Cheats… → type a code into the Game Genie field → Add (repeat for every code).
The codes are for the USA cartridge.

## Start on any level (one of these)

A new game begins on that level instead of the truck stop, with its own scenes first (press Start
through them, as the game asks) and the gun the game gives there; the levels after it follow as in
the game.

| code | the game starts in |
|---|---|
| IAOAGAAA | the bar (level 1’s end) |
| PAOAGAAA | level 2 — the flood channel |
| ZAOAGAAA | level 3 — the hospital |
| LAOAGAAA | level 4 — Cyberdyne |
| GAOAGAAA | level 5 — the steel mill |

## The gun (8 codes)

| code | what it does |
|---|---|
| XXKPOIVZ | B always fires a gun, never a punch (the attack reads "gun in hand" as 2) |
| ZEKPXSOT | — the second half of the above |
| AENOVSUY | the rounds never stop a shot… |
| GGOPOTVK | …and none is spent: the count stays and the gun is never dropped |
| PPOPXVUV | |
| VPOPUTES | |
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

In the game B does nothing in the air. This one needs a small routine kept in the console's RAM (in
cells the game never uses), so besides 3 Genie codes it takes 23 plain cheats (Tools › Cheats… →
Address, Value → Add), every one — or the Lua script from xrom.dev, which does it all; with the gun
codes, B fires in the jump and the jump goes on.

Genie: GKVPKGSX · SSVPSGVN · YEVPVGAL

Cheats (address:value): 07DD:AD 07DE:17 07DF:07 07E0:10 07E1:0A 07E2:4E 07E3:17 07E4:07 07E5:20 07E6:BA 07E7:9D 07E8:A9 07E9:02 07EA:85 07EB:E8 07EC:A5 07ED:F6 07EE:30 07EF:03 07F0:20 07F1:B7 07F2:9E 07F3:60

## B kills every enemy at once (FCEUX cheats, not a Genie alone)

Press B (punch or shot, on the ground) and every guard, biker, SWAT officer and orderly about blinks
out as the game's fallen do; level 1's bikers count off their wave. The T-1000 and the bosses are
left to their own ends. Like the jump's shot it needs a routine kept in the console's RAM: 2 Genie
codes and 59 plain cheats (Tools › Cheats… → Address, Value → Add) — or the Lua script from xrom.dev.

Genie: UPEPEXXL · PAEPOXSP

Cheats (address:value): 0193:A2 0194:1E 0195:BD 0196:47 0197:05 0198:A0 0199:05 019A:D9 019B:C8 019C:01 019D:F0 019E:05 019F:88 01A0:10 01A1:F8 01A2:30 01A3:1D 01A4:C0 01A5:04 01A6:90 01A7:03 01A8:CE 01A9:44 01AA:07 01AB:BD 01AC:A7 01AD:04 01AE:9D 01AF:67 01B0:05 01B1:BD 01B2:A8 01B3:04 01B4:9D 01B5:68 01B6:05 01B7:A9 01B8:18 01B9:9D 01BA:A7 01BB:05 01BC:A9 01BD:08 01BE:9D 01BF:47 01C0:05 01C1:CA 01C2:CA 01C3:D0 01C4:D0 01C5:4C 01C6:BA 01C7:9D 01C8:07 01C9:0A 01CA:1D 01CB:22 01CC:0B 01CD:0D

## Every enemy of level 1 is the bar's boss (FCEUX cheats, not a Genie alone)

The truck stop's and the bar's bikers — on foot, in vests, on motorbikes — come as the bar's boss,
drawn and fighting as he does. Killed, one blinks out and counts off its wave as a biker does (so
the screen unlocks wave by wave); only the bar's own boss, at its end, ends the level as in the game. It needs a small routine kept in the console's RAM: 6 Genie codes and 11
plain cheats — or the Lua script from xrom.dev. Best with immortality: three of them at once can keep
the T-800 down.

Genie: KNNISUTT · YAXSNKOL · KNNIVUET · YAUIEKEP · KNNSEUEZ · YAUIXGEL

Cheats (address:value): 07F4:BD 07F5:E7 07F6:04 07F7:30 07F8:03 07F9:4C 07FA:7D 07FB:E1 07FC:20 07FD:46 07FE:9B

## The hospital's guards are T-1000s (FCEUX cheats, not a Genie alone)

Every guard of level 3 comes as the policeman T-1000 — he walks at the T-800, shoots, splashes apart
and comes back. Doors, the elevator and the hospital's own T-1000s stay as they are; Cyberdyne's
guards too (its sprite banks have no T-1000). A routine kept in the console's RAM: 2 Genie codes and
17 plain cheats — or the Lua script from xrom.dev.

Genie: SZOETALK · YAXAYAXP

Cheats (address:value): 07AD:88 07AE:B1 07AF:8B 07B0:C9 07B1:04 07B2:D0 07B3:07 07B4:C8 07B5:84 07B6:8B 07B7:A9 07B8:86 07B9:85 07BA:8C 07BB:4C 07BC:43 07BD:92

## The T-800 himself

| code | what it does |
|---|---|
| OXNVKXPK | immortal: no blow takes any of his health |
| SXOATOVK | lives never run out: dying costs no life |
| LAOOVZZA PTUOOXOX IAVOVAZA | walks faster, ×1.5: 3 pixels a frame for 2, and the camera keeps up (there is no run in this game) |
| IAOOVZZA VGUOKXUZ YAUOSXXP IAVOVAZA | walks much faster, ×2.5 — with 5 cheats more: 07C6:A9 07C7:05 07C8:4C 07C9:AB 07CA:9A (or the Lua script) |
| UNVOSOKN | jumps higher, ×1.8 (one of these three) |
| XNVOSOKN | jumps much higher, ×3 |
| ONVOSOKN | jumps to the top of the screen, ×4.3 |
| LESPKGZA LEVPEGZA IAVOVAZA | jumps farther, ×1.5 (one of these two) |
| IESPKGZA IEVPEGZA IAVOVAZA | jumps much farther, ×2.5 |
| AAUOULZA AAELLPZA | one punch knocks level 1's bikers and thugs out (without the gun codes: with them B fires) |
| PEKUSXAA PAXUVITA ELOPVPEI | level 1's bikers take blows faster: a moment's reel after a blow (not a quarter of a second), and a biker winding up his bat can be hit — best with the faster fists |
| UKOOSINU YEOOVSVP | punches faster, ×2 — with 11 cheats more: 07CB:20 07CC:B7 07CD:9E 07CE:24 07CF:E4 07D0:30 07D1:03 07D2:4C 07D3:B7 07D4:9E 07D5:60 (or the Lua script) |
| UKOOSINU YEOOVSVP | punches much faster, ×3 — with 18 cheats more: 07CB:20 07CC:B7 07CD:9E 07CE:24 07CF:E4 07D0:30 07D1:0A 07D2:20 07D3:B7 07D4:9E 07D5:24 07D6:E4 07D7:30 07D8:03 07D9:4C 07DA:B7 07DB:9E 07DC:60 (one of these two) |

## Level 1: the truck stop and the bar

| code | what it does |
|---|---|
| OSOXPKEY ENUZLGAI AEUXGGAE OZOPZPSX AAOPLPOI | the screen never locks: the truck stop and the bar are open to their ends from the start, no waves of bikers to beat first and no red TARGET PROGRAM screens for the ones walked past — walk right to the bar's door (at the very end: jump onto the step at the back, then up) |
| AAXZIGTE | the bar starts at its boss: the two waves of bikers before him are skipped |

## Level 2: the flood channel

| code | what it does |
|---|---|
| AOEUEUAU AANUSYEA GGEPYNOX PPEOAYPA NPEOPYAZ | the bike rides through everything: cars, the crate, the oil, the gates, the T-1000's truck |
| AESEPZOP | the bike rides slower: half speed (2 pixels a frame for 4) while A is let go; A still speeds it up |

## Level 3: the hospital

| code | what it does |
|---|---|
| EUOXOAEI | the elevator needs no card: it rides without a new key card each time |
| VLVZPKEU | the T-1000 walks faster, ×2.4: 3 pixels a frame for 1¼ — faster than the T-800 walks (one of these two; in the hospital and wherever he walks at the T-800) |
| VLVZPKEU GASXYGLA GASXLGLA | the T-1000 walks much faster, ×3.2: 4 pixels a frame |
| AUSXGXKU EUSXIZNA LOSXTZIA AENXTZIA | the T-1000 dies of the first blow: a shot or a punch and he is gone for good (in the game he splashes apart and comes back); his fights in the steel mill are the game's own wrestling and take no shot |

## Level 4: Cyberdyne

| code | what it does |
|---|---|
| PESLOVZA EUSLXTEY | the first bombs left at the deposit count as all ten: the planting starts |
| ZENLKTZE | carry all the bombs at once, not two at a time |
| SZVXVUVK | the bomb timer stops |

## More power (6 codes, optional)

Five shots may fly at once and the strongest shot, as Cyberdyne's gun at full power.

EXNONIKZ · TAEPEVXT · EZXPXTKZ · TAXPUVXT · EZUOUTKZ · TAUOKVXT

## Notes

- With the gun codes B never punches, on any level.
- Clear the first bikers fast, or walk past a wave, and the game shows its red "TARGET PROGRAM — FIND
  LEADER — USE ARROWS" screens for a while: that is the game's own, not a hang (the level-1 unlock's
  last two codes leave them out).
- The shots of level 1 are dark grey on the night: that level's sprite colours.
- From the hospital on, the game's enemies take shots in their own way; the codes do not change
  that.
