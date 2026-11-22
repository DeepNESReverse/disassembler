# River City Ransom (NES, USA) — Game Genie codes

Tried on the game (STATUS.md §9): each on the TAS on this repository's headless NES
(`src/experiments/hack-try.ts`). Most are the codes already known for the game (fceux/KNOWN-CODES.md, from
GameHacking.org), credited to their authors; "ours" were found in the code here. Every code is eight
letters, with the cartridge's own byte to compare (`src/known-codes.ts`). The codes at `$C000-$FFFF` lie
in the fixed banks; the ones at `$8000-$BFFF` were read-hooked over the whole run (`hack-try.ts reads`:
their compare byte is read in their own bank only).

**FCEUX:** Tools › Cheats… → type a code into the Game Genie field → Add (repeat for every code).

## Town

| code | what it does | by |
|---|---|---|
| ZAKYTTAA | Start in Grotto Mall (area 2) | Whipon |
| TAKYTTAA | Start in Waterfront Mall (area 6) | ours |
| PAKYTTAE | Start Downtown (area 9) | ours |
| ZAKYTTAE | Start at the W.S.L. Co. Warehouse (area `$0A`) | ours |
| PPKYTTAA | Start in Flatirons Mall (area `$11`) | ours |
| GPKYTTAA | Start at the Vacant 3rd Wheel Factory (area `$14`) | ours |
| APKYTTAE | Start in Oak Hill Mall (area `$18`) | ours |
| ZPKYTTAE | Start in Burb Village (area `$1A`) | ours |
| GPKYTTAE | Start at River City High (area `$1C`) | ours |

## Money

| code | what it does | by |
|---|---|---|
| GZEOKOSE GZOPXOSE GZOOEOSE | Free shopping: everything costs $0 | ours |
| PAENIYAA | Start with $100 extra ($120.00) | Galoob |
| ATSVEKTI | Keep your money when you are beaten | megaman_exe |
| LZXTXGLP | Every beaten enemy pays the most | Whipon |

## Ryan

| code | what it does | by |
|---|---|---|
| LVSNAVYA | Start with the eight fighting stats at 99 | Whipon |
| TOSNAVYE | Start with the eight fighting stats doubled (30) | Galoob |
| SZSAEGAX | Invincible: blows take no stamina | nolberto82 |
