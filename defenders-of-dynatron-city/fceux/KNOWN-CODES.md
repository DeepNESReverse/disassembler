# Defenders of Dynatron City (USA) — the codes the game already has

Source: GameHacking.org, "Defenders of Dynatron City (USA)" (https://gamehacking.org/game/29352, read
2026-12-05 in the app's browser; scripts get 403). Its CRC32 `A725B2D3`, serial NES-DY-USA, is our
PRG+CHR's (STATUS §1). Each code with its author and the site's own description; what it does on our
cartridge is in STATUS §6 (`src/experiments/known-codes.ts`).

The other sources: TASVideos has no RAM or resource page for the game (`/GameResources/NES/DefendersOfDynatronCity`
404; the game page https://tasvideos.org/3448G and the movie 5035M give none). TCRF
(https://tcrf.net/Defenders_of_Dynatron_City) and Data Crystal (https://datacrystal.tcrf.net/wiki/Defenders_of_Dynatron_City)
answer with a bot check ("Just a moment…", 403): **not read**. No transcription of a Galoob code book
with this game was found (GameHacking.org credits none to Galoob).

## Game Genie

| what (the site's title) | author | code | the site's description |
| --- | --- | --- | --- |
| Infinite Health | Ugetab | SZUXEGSA | ROM $AC38: 85 → A5 (compare) |
| Infinite Time | Ugetab | SZUIISVK | ROM $D535: CE → AD (compare) |
| Infinite Time | Tony Hedstrom | XTUIISVK | ROM $D535: CE → EA (compare) |

## RAM (the site's "Standard": address:value held)

| what | author | cell | the site's note |
| --- | --- | --- | --- |
| Character Modifier (See Note) | Rune | 00E7:?? | "Don't turn this code on until you're in-game"; all your other characters become the one picked: 00 Toolbox, 01 Buzz Saw Girl, 02 Monkey Kid, 03 Jet Headstrong, 04 Radium Dog, 05 Ms. Megawatt |
| Fake Character Modifier (See Note) | Rune | 00E1:?? | "Don't turn this code on until you're in-game": 00 Radium Dog, 01 Ms. Megawatt, 02 Jet Headstrong |
| Infinite Maximum Money | Ugetab | 0702:FF | |
| Infinite Timer (Minutes) | Rune | 07FE:99 | |
| Infinite Timer (Seconds) | Rune | 07FF:99 | |
