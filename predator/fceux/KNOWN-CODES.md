# Predator (USA) — the codes the game already has

Source: GameHacking.org, "Predator (USA)" (https://gamehacking.org/game/30570, read 2026-12-04 in
the app's browser; scripts get 403). Its CRC32 `A7DE65E4` is our PRG+CHR's (STATUS §1). Each code
with its author as the site gives it; what it does on our cartridge is in STATUS §10
(`src/experiments/known-codes.ts`).

The other sources the game skill lists: TASVideos has no resource page for the game (404), Data
Crystal none (404); TCRF's page could not be read (its fetch returned no game text).

## Game Genie

| what (the site's title) | author | code(s) |
| --- | --- | --- |
| Always have Continue selected on the title screen | Ramdemann | EUSEYGEZ OAKATIEA |
| Always have the laser | Ramdemann | SZSSYKSE LASEOELA XLSEUEVX |
| Disable the blinking hands | Ramdemann | SXSKPUSE SZOGPKSE |
| Disable the self destruct button | Ramdemann | AUXKPIEI |
| Don't die from falling down a pit | Galoob | NTEENEGE ATOAEEOZ |
| Hit anywhere | nolberto82 | ATEVEISZ AVNTKGSZ ATXTOISZ ATVTEISZ AVOVSISZ |
| Infinite health | megaman_exe | AVUGVGSA VVVAXUVK |
| Infinite lives | Galoob | SZNGGXVK SXXGZOVK |
| Invincible | megaman_exe | VASAOASA OGKKNGVK |
| Invincible in big mode | Ramdemann | AEUASLEA |
| Jump in mid air | nolberto82 | SXUYEVNY NEUYOVNN ZKUYXVNN EOUYUVNY GEUYKVNY OXUYSVNN AEUYVVNY SEUYNVNY UNUNEVNY AVUNOVNY ELKAPOYI VYKAZPOE |
| Mega jump | Galoob | AEOETOPE |
| Moon jump | nolberto82 | SXUYEVNY SEUYOVNN ZKUYXVNN EOUYUVNY GEUYKVNY OXUYSVNN AEUYVVNY SEUYNVNY UNUNEVNY AVUNOVNY ELKAPOYI VYKAZPOE |
| Press Select instead of B to self destruct | Ramdemann | GEXKAILA |
| Press Select to skip the current regular stage | Ramdemann | GAVGPLEG GAVGLLEG GAVKGLPA |
| Restore Dutch's movie colors | Ramdemann | AESLPTPE YUSLZTTL POSLLTIX |
| Skip the big mode stages | Ramdemann | EEVAGIEI |
| Start every life with the laser | Galoob | LASEOELA XLSEUEVX |
| Start on the final stage | Ramdemann | GZVGGOGN VYVKAOXN |
| Start with more lives | Galoob | AAVKGPGE |
| The big Predator dies with one hit | Ramdemann | PASZPOAA |
| The final Predator dies with one hit | Ramdemann | PENNEATZ |
| The Predator dies with one hit | Ramdemann | PENNOEYA |
| Unlock all of the locked doors | Ramdemann | AAOZSSNY AESZYKNY |
| View the ending right after the intro | Ramdemann | KZVGGOGY VYVKAOXN |
| Walk through walls | Pugsy | AOOISNAU |

Also there, long sets not repeated here: "Invincible with Dutch's movie colors" (megaman_exe,
Ramdemann: Invincible + Restore Dutch's movie colors + 16 more) and "Play through all 30 stages
regardless of which path is taken & remove all big mode stages" (Ramdemann, 30 codes).

## RAM (the site's "Standard": address:value held)

| what | author | cells |
| --- | --- | --- |
| Infinite health | VisitntX | 000C:0A 038C:08 |
| Infinite lives | Rune, VisitntX | 0504:09 |
| Invincibility | VisitntX, adamL | 0010:01 |
| Item modifier | Rune, Dracula GSHI | 07BA:?? |
| Level modifier | Dracula GSHI, Ramdemann | 004B:?? 004C:?? |
| No enemies | lrdrokol | 0646:01 |
| Super jump | CRACKdown | 07AF:08 |
| The big Predator dies automatically | adamL | 0396:00 |
