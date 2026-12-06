# disassembler

NES games taken apart straight from their cartridges: where the data lies in the ROM, the levels drawn whole from it
and checked against the game frame by frame, speedruns played over the maps, and what the automatic explorer found.
One folder per game:

| Folder | What is in it |
| --- | --- |
| [`alien-3/`](alien-3) | All twelve levels drawn whole from the cartridge, checked frame by frame, with a TAS over them. |
| [`battletoads/`](battletoads) | feos, Alyosha and Samsara's warpless TAS played on the headless NES in step with FCEUX and over the level maps, a profile of every instruction it runs set against the listing, and what the automatic explorer found. |
| [`gyrodine/`](gyrodine) | The whole flight gathered from a playthrough, checked frame by frame. |
| [`circus-charlie/`](circus-charlie) | The stages drawn from the cartridge with a TAS over them, the known Game Genie codes checked and our own, every object, and the explorer’s findings. |
| [`spelunker/`](spelunker) | The cave drawn whole from the cartridge with a TAS by yuigenron2 played over it. |
| [`xevious/`](xevious) | The sixteen areas gathered from the game, checked frame by frame, and a sandbox to fit them into one map. |
| [`simpsons-the-bart-vs-the-world/`](simpsons-the-bart-vs-the-world) | ktwo's "best ending" TAS converted from BizHawk and played in step with FCEUX; the levels next. |
| [`bad-dudes/`](bad-dudes) | Kirkq's TAS played on the headless NES in step with FCEUX cycle for cycle (its soft reset, FCEUX's NMI, IRQ and DMA timing); the levels next. |
| [`punisher-the/`](punisher-the) | XTREMAL93's maximum-kills TAS converted from BizHawk; FCEUX does not play it yet (the title's loaders race the vblank). |
| [`robocop-3/`](robocop-3) | dragonxyk's TAS converted from FCEU's old `.fcm` and played in step with FCEUX; the levels next. |
| [`teenage-mutant-ninja-turtles-3/`](teenage-mutant-ninja-turtles-3) | Geesk, GJJJGJJJ and aiqiyou's two-player TAS captured in FCEUX and played on the headless NES in step with it; the levels next. |
| [`teenage-mutant-ninja-turtles-2/`](teenage-mutant-ninja-turtles-2) | Baxter's one-player TAS converted from FCEU's old `.fcm`, captured in FCEUX and played on the headless NES in step with it; the levels next. |
| [`battletoads-double-dragon/`](battletoads-double-dragon) | Lobsterzelda and feos's two-player TAS played on the headless NES in step with FCEUX, all seven levels drawn from the cartridge (level 3's paged staircase, level 2's bike ride laid out) and checked against the run, every object the levels' lists place. |
| [`chip-n-dale-s-rescue-rangers/`](chip-n-dale-s-rescue-rangers) | All eleven zones drawn from the cartridge and checked frame by frame, Aglar's TAS played over them in step with FCEUX, every kind of object and what lies under the crates, the known Game Genie codes checked and our own. |
| [`chip-n-dale-s-rescue-rangers-2/`](chip-n-dale-s-rescue-rangers-2) | Every area drawn from the cartridge and checked frame by frame, feos's TAS played over them in step with FCEUX, every kind of object, the known Game Genie codes checked and our own. |
| [`ducktales/`](ducktales) | All five lands drawn from the cartridge and checked frame by frame, Aglar and MESHUGGAH's TAS played over them in step with FCEUX, every kind of object, the hidden diamonds and the places never drawn, the known Game Genie codes checked and our own. |
| [`ducktales-2/`](ducktales-2) | All seven levels of DuckTales 2 drawn from the cartridge (the secret underground of Scotland too), McBobX's best-ending TAS played over them in step with FCEUX, every kind of object, the map pieces and the hidden treasures, the known Game Genie codes checked and our own. |
| [`double-dragon-2/`](double-dragon-2) | All nine missions drawn from the cartridge (rows of tiles shared by screens, rooms unpacked from the pattern tables, the tank and the chopper drawn in column by column) and checked frame by frame, Xipo's Supreme Master TAS played over them in step with FCEUX, the areas' scripts and every kind of enemy the run meets, the known Game Genie codes checked and our own. |
| [`double-dragon-3/`](double-dragon-3) | All five missions (America, China, Japan, Italy, Egypt) drawn from the cartridge and checked frame by frame, Xipo's TAS played over them in step with FCEUX, every kind of enemy and boss, Chin and Ranzou who join, the items, the known Game Genie codes checked and our own. |
| [`teenage-mutant-ninja-turtles/`](teenage-mutant-ninja-turtles) | DreamYao's TAS played on the headless NES in step with FCEUX, the six areas' overhead maps and the side-scrolling interiors behind their doors drawn from the cartridge, the underwater dam, every kind of enemy and boss and the items, the known Game Genie codes checked and our own. |
| [`river-city-ransom/`](river-city-ransom) | All 35 areas of River City drawn from the cartridge (streets built column by column from row tables, malls and rooms unpacked from command streams in the pattern tables) and checked frame by frame, willbobsled's TAS played over them in step with FCEUX. |
| [`darkwing-duck/`](darkwing-duck) | Every stage drawn from the cartridge and checked frame by frame, DreamYao, J.Y and aiqiyou's TAS played over them in step with FCEUX, every kind of object and item, the known Game Genie codes checked and our own. |
| [`double-dragon/`](double-dragon) | All four missions drawn from the cartridge (rows of tiles shared by screens, the warehouse unpacked from a command stream) and checked frame by frame, Alyosha's TAS played over them in step with FCEUX, every kind of enemy, the weapons, the hearts and the moves they open, the known Game Genie codes checked and our own. |
| [`tiny-toon-adventures/`](tiny-toon-adventures) | All twenty-three stage parts of the six rounds drawn from the cartridge and checked frame by frame, Kaylee's TAS played over them in step with FCEUX, every kind of object, the keys and the items, the known Game Genie codes checked and our own. |
| [`jackie-chan-s-action-kung-fu/`](jackie-chan-s-action-kung-fu) | Jackie Chan's Action Kung Fu (USA): DreamYao's TAS captured in FCEUX and played in step on the headless NES; the stages, objects and hacks follow. |
| [`mighty-final-fight/`](mighty-final-fight) | All five rounds drawn from the cartridge and checked frame by frame, Xipo's TAS played over them in step with FCEUX, every kind of enemy and boss, the three heroes and their levels, the food and the weapons, the known Game Genie codes checked and our own. |
| [`super-mario-bros/`](super-mario-bros) | HappyLee and Mars608's warpless TAS captured in FCEUX and played on the headless NES in step with it; the levels next. |
| [`front-line/`](front-line) | The field drawn whole from the cartridge (16 pages of stamps, the colours a strip of the pattern tables) and checked on every frame, 0xwas's TAS played over it in step with FCEUX (the game runs in its main loop, so every cycle counts). |
| [`thexder/`](thexder) | The five maps drawn whole from the cartridge and checked on every frame; no TAS of the NES game exists, so the run over them is our own, found on the headless NES with the game as the physics (`src/route.ts`). |
| [`menace-beach/`](menace-beach) | Dimon12321's three-world TAS converted from BizHawk and played on the headless NES in step with FCEUX cycle for cycle (its sprite-0 split); the worlds next. |
| [`predator/`](predator) | All thirty stages drawn from the cartridge (their rooms one under another) and checked on every frame of the run and by visiting every room, Tompa's TAS (converted from BizHawk, mended where FCEUX and NesHawk count a frame apart) played over them in step with FCEUX. |
| [`adventures-of-tom-sawyer/`](adventures-of-tom-sawyer) | Lobsterzelda and Alyosha's TAS converted from BizHawk and captured in FCEUX, played on the headless NES in step with it; the game's random numbers count the CPU's idle loops, so FCEUX's game parts from the TAS's — a NesHawk-like timing takes it to the castle. |
| [`total-recall/`](total-recall) | MESHUGGAH's TAS captured in FCEUX and played on the headless NES in step with it, from the city to the reactor and the ending; the levels next. |
| [`die-hard/`](die-hard) | ajfirecracker and Coiser's best-ending TAS converted from BizHawk and played on the headless NES in step with FCEUX, from floor 34 to the roof; the floors next. |
| [`sky-shark/`](sky-shark) | Sky Shark: no TAS exists, so maps only — the levels drawn from the cartridge and checked against the game (/game-v2). |
| [`alfred-chicken/`](alfred-chicken) | Alfred Chicken: maps only — both TASes (BizHawk) lose stage 1 in FCEUX and on our NES; the five stages, their rooms and the bonus room drawn from the cartridge (/game-v2). Debt: objects, cheats. |
| [`blues-brothers-the/`](blues-brothers-the) | J.Y's TAS of The Blues Brothers; the capture, the sync and the levels next (/game-v2). |
| [`defenders-of-dynatron-city/`](defenders-of-dynatron-city) | ShesChardcore's TAS of Defenders of Dynatron City; the capture, the sync and the levels next (/game-v2). |
| [`terminator-the/`](terminator-the) | AKheon's TAS of The Terminator; the capture, the sync and the levels next (/game-v2). |
| [`demon-sword/`](demon-sword) | Xipo & Alyosha's TAS of Demon Sword; the capture, the sync and the levels next (/game-v2). |
| [`dirty-harry/`](dirty-harry) | Dirty Harry: no TAS exists, so maps only — the levels drawn from the cartridge and checked against the game (/game-v2). |
| [`fist-of-the-north-star/`](fist-of-the-north-star) | Lucky_Bacon's TAS of Fist of the North Star; the capture, the sync and the levels next (/game-v2). |
| [`raid-2020/`](raid-2020) | Raid 2020: no TAS exists, so maps only — the levels drawn from the cartridge and checked against the game (/game-v2). |

## Getting it

```sh
git clone --recursive https://github.com/DeepNESReverse/disassembler
cd disassembler/<game>
npm run setup
```

Each game folder stands on its own: its README says how to run it, its `STATUS.md` has every finding with the
experiment that proves it. The shared parts are git submodules in each game's `libs/`:
[xrom-nes](https://github.com/DeepNESReverse/xrom-nes), [xrom-maps-run](https://github.com/DeepNESReverse/xrom-maps-run)
and [xrom-nes-explorer](https://github.com/DeepNESReverse/xrom-nes-explorer).

The cartridges are not here and never will be: bring your own dumps. The FCEUX recordings of the speedruns are in the
`recordings` release, one archive per game.

Each folder used to be its own `disasm-<game>` repository; their histories are kept here.

## Cheats

Whatever taking a game apart finds that changes play — a cell that holds the health, a branch that makes a gun of
a fist — goes into that game folder's `cheats.json`, in one format, so every player here offers it: the player of
any cartridge (`alien-3/src/play`, `/?rom=<file>`, the workshop's Play button) finds the file by the cartridge
itself and shows its cheats as switches.

```json
{
  "game": "Terminator 2: Judgment Day",
  "for": "the USA cartridge",
  "roms": ["<SHA-1 of the PRG and CHR, the 16-byte header (and any trainer) left out>"],
  "source": "where the findings are proved (STATUS sections)",
  "cheats": [
    { "id": "gun", "name": "A gun from the start", "note": "…", "genie": ["XXKPOIVZ", "ZEKPXSOT"] },
    { "id": "pose-big", "name": "…", "pick": "pose", "needs": ["gun"], "genie": ["…"] },
    { "id": "lives", "name": "…", "ram": [{ "address": "$0711", "value": 9 }] }
  ]
}
```

- `genie`: Game Genie codes, 6 or 8 letters — the 8-letter ones compare the cartridge's byte, so a code changes
  only its own bank's code; they work the same in FCEUX (Tools › Cheats) and on a real Genie.
- `ram`: cells below $8000 held at a value — the CPU's reads of them answered, the game's writes kept
  under them, as FCEUX's own cheats do. Cells of the cartridge's RAM ($6000-$7FFF, where the game leaves
  it alone) can so hold a routine of the cheat's own, called by a Genie code's `JMP`/`JSR` — room the
  game's code has not (`terminator-2-judgment-day`, shooting in the jump).
- `pick`: cheats of a group exclude each other; `needs`: the cheats switched on with it.
- A code must be proved on the game as the rest of the folder's findings are (STATUS). Where a game builds the file
  from its experiments, rebuild it rather than edit it (`terminator-2-judgment-day/src/cheats.ts`).
