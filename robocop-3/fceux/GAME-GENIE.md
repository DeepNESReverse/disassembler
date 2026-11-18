# RoboCop 3 (NES, USA) — Game Genie codes

Found in the game's code and tried on it (STATUS.md §12): each on the TAS on this repository's NES, and in
FCEUX itself (`fceux/hack/try-all.sh`). Every code is eight letters, with the cartridge's own byte to
compare, and that byte is its bank's alone among the banks the game puts at its address — so a code
changes only the instruction it is meant for.

**FCEUX:** Tools › Cheats… → type a code into the Game Genie field → Add (repeat for every code).
The codes are for the USA cartridge.

## RoboCop

| code | what it does |
|---|---|
| SUXYPOSO | Immortal: no hit takes efficiency from his head, torso, arms or legs |
| SXXSANVK | The jetpack's fuel never runs out (level 3's flight) |
| ZEOKPAAA | Both weapons at their best from every level's start: the gun at 3 WAY, the missiles at BANG… |
| GXOKTESE | …and the weapon in hand kept as it was (use both) |
| GZOSOIVG | The weapons never run down: BANG never drops to HOMING… |
| GZUSKIVG | …RAPID and 3 WAY never drop… |
| GZKSXIVG | …HOMING never drops to MISSILE (use all three) |

## His shots

| code | what it does |
|---|---|
| AEENAEUT | Hit anywhere: every shot of his hits an enemy wherever it is on the screen, behind him too |
| AEENAEUT PAEYYOYE | …and one shot hits every enemy on the screen (use both) |
| AOKYAAEP | One hit kills |

`AEENAEUT` and `AOKYAAEP` are the same bytes as the codes known for the game (Almar's Guides: Hit
Anywhere, One Hit Kills); found here again in the code, tried, and `PAEYYOYE` added.

## Walks faster (one of these)

RoboCop walks 1 px a frame. These take the game's own walking step two or three times a frame — on
every level he walks (1, 2, 4, 5 and the rooms behind the doors), with its walls, its screen's edges
and its camera. A Game Genie alone cannot do it: the four codes call a small routine kept in the
console's RAM (`$07E0`-`$07FB`, cells the game never uses after the title), so add its plain cheats
too (Tools › Cheats… → Address, Value → Add), every one — or take the Lua script from xrom.dev, which
does it all.

| codes | how fast |
|---|---|
| AZVIYISZ UYVSAILA YAVSPSOG ATVSZIGA | ×2 — with 25 cheats more: 07E0:A5 07E1:03 07E2:C9 07E3:04 07E4:D0 07E5:03 07E6:4C 07E7:0D 07E8:D6 07E9:C9 07EA:03 07EB:D0 07EC:03 07ED:4C 07EE:7C 07EF:D9 07F0:4C 07F1:77 07F2:D5 07F3:20 07F4:E0 07F5:07 07F6:4C 07F7:E0 07F8:07 |
| AZVIYISZ UYVSAILA YAVSPSOG ATVSZIGA | ×3 — with 28 cheats more: 07E0:A5 07E1:03 07E2:C9 07E3:04 07E4:D0 07E5:03 07E6:4C 07E7:0D 07E8:D6 07E9:C9 07EA:03 07EB:D0 07EC:03 07ED:4C 07EE:7C 07EF:D9 07F0:4C 07F1:77 07F2:D5 07F3:20 07F4:E0 07F5:07 07F6:20 07F7:E0 07F8:07 07F9:4C 07FA:E0 07FB:07 |

## Jumps higher (one of these)

| code | how high |
|---|---|
| XNNIGKUN | ×1.4: 90 px up for 65 |
| ONNIGKUN | ×1.8: 119 px — up to the park's ledge |
| ENNIGKUN | ×2.3: 152 px, near the top of the screen |

## Double jump

One more jump in the air: press A again while he is up (once a jump; not while 65 px more would
take him over the screen's top). Start still pauses. 57 codes — FCEUX only (a Game Genie takes
three): they write a small routine into the cartridge's empty bytes at `$FCE0`. Not with the higher
jumps above: two of those leave the screen.

GGXSGISX ETXSIIAA KYXSTSPX SXVYEGAA PXVYXGAE AOVYUGAA ENVYKGAA AEVYSGAE IXVYVGAA ZEVYNGAA ESVNEGAA
GEVNOGAA OXVNXGAE PEVNUGAA SEVNKGAA LUVNSGAA SXVNVGAA YOVNNGAA PXNYEGAE OENYOGAA OKNYXGAE PENYUGAA
ESNYKGAA YONYSGAE SXNYVGAE AVNYNGAE LENNEGAA SKNNOGAE KNNNXGAA KSNNUGAA ENNNKGAA YONNSGAA SXNNVGAA
OONNNGAA OGEYEIAE AGEYOIAE EPEYXIAA PPEYUIAA SZEYKIAA ZAEYSIAA ALEYVIAA IAEYNIAE SZENEIAA APENXIAA
PAENUIAE SZENKIAA YPENSIAA PAENVIAE EAENNIAA SAOYEIAA YPOYOIAA GGOYXIAE VTOYUIAE KIOYKIAA GGOYSIAE
ZLOYVIAE SIOYNIAA

## Start on any level (one row)

A new game begins on that level instead of the street; the levels after it follow as in the game.

| codes | the game starts on |
|---|---|
| OXOAYISE PEOEAILA | level 2 — the factory |
| OXOAYISE ZEOEAILA | level 3 — the jetpack's flight |
| OXOAYISE | level 4 — the tank |
| OXOAYISE GEOEAILA | level 5 — the last building |
