# Chip 'n Dale Rescue Rangers (USA) — the known codes

Gathered 2026-11-22 from **GameHacking.org**, the game's USA page:
https://gamehacking.org/game/29235 (`Chip 'n Dale - Rescue Rangers (USA)`, NES-RU-USA, 256K, CRC32
`8BF29CB6` — the CRC32 FCEUX reports for our cartridge, `fceux/capture_fceux.log`). The page was read
in the app's browser pane (scripts get a 403 there); each line is the page's own title, author,
device and codes. The page's notes ("Info/Note") sit behind buttons and were not read. Not checked:
the Galoob code book scans, TASVideos' resource page, Data Crystal and TCRF (the Galoob codes are on
GameHacking.org, credited "by Galoob").

`src/known-codes.ts` decodes every Game Genie code here and checks its compare byte against the
cartridge (STATUS §10); the ones measured on the headless NES are in STATUS §10 too.

| title | author | device | codes |
|---|---|---|---|
| 3x Longer Time in Bonus Stage | Letzter_wunsch | Game Genie | LEUKEAPA |
| Acorns And Some Flowers Stay | johnnie1 | Game Genie | XTSEOKSO |
| Almost No Audio | Mezmorize | Game Genie | ENOEIIEI EYVATAEI |
| Almost No Enemies | Mezmorize | Game Genie | ENXAZAEI |
| Always Stunned | johnnie1 | Game Genie | SLEIIEVS |
| Auto Defeat Bosses | Cyperium | Game Genie | AANLYUTA AESUALIA |
| Automatically Pick Up Boxes | Mezmorize | Game Genie | EIOGOLEY |
| Background Disappears Where You Are, 1ups Come Out | Mezmorize | Game Genie | EYETXLEI |
| Bombs Explode In Half The Time | hybrid | Game Genie | ZSONEAKU |
| Bombs Explode In More Time Than Usual | hybrid | Game Genie | NNONEAKU |
| Bombs Explode Right Away | hybrid | Game Genie | ENXAPPEI |
| Bombs Explosion Modifier | johnnie1 | Standard | 048A:?? |
| Bombs Never Explode | hybrid | Game Genie | OUONOEOO |
| Boss One-Hit Kill | Letzter_wunsch | Game Genie | GEKTTIAA VVKVASTU TUKVGSVV SXKVPISA |
| Bulldogs Cant Move | Mezmorize | Game Genie | EYUESYEI |
| Bulldogs Enemies Can’t Jump Over Obstacles | Mezmorize | Game Genie | ESXEUYEY |
| Bulldogs move instantly | Retrocheats | Game Genie | AAVAEYUY |
| Can Jump Normal With Heavy Object | johnnie1 | Game Genie | SXXKEP |
| Can’t Stand On Top Of Apples | Mezmorize | Game Genie | ENKYGYEI |
| Can’t Stand On Top Of Apples (alt) | Mezmorize | Game Genie | ENSYGYEI |
| Character Modifier | CRACKdown | Standard | 0340:?? 0342:?? 0344:?? 0346:?? 0348:?? 034A:?? 034C:?? 034E:?? 0350:?? 0352:?? 0354:?? 0356:?? |
| Chip 'n Dale Glide Instead of Walking | Rune | Standard | 0420:01 |
| Complete Current Zone Now | Abystus | Standard | 006D:01 |
| Crates & Hidden Items = Zipper Ability | Retrocheats | Game Genie | OXOASEOU AVOAVEYI XVOANEUE |
| Don’t Get Knocked Back From Taking Damage | Mezmorize | Game Genie | ENNSAAEI |
| Don't Get Stunned | johnnie1 | Game Genie | GAEIIEVI |
| Enemies Are Invincible | Retrocheats | Game Genie | ATOEETEL |
| Enemies Die When They Touch You | Mezmorize | Game Genie | EYKELAEI |
| Enemies Die When They Touch You (You Don't Take Damage) | Mezmorize | Game Genie | EIKAGAEY |
| Enemies Fly Off The Screen | Mezmorize | Game Genie | ENVNNPEI |
| Freeze bouncing boxes | Galoob | Game Genie | AVVOOUSL |
| Freeze buzz bomb | Galoob | Game Genie | AVNOLKSL |
| Freeze buzzer | Galoob | Game Genie | AVOPTESL |
| Freeze ditz | Galoob | Game Genie | ATSOYKSL |
| Freeze hawk bomber | Galoob | Game Genie | ATSPANSL |
| Freeze mechanical bulldog | Galoob | Game Genie | ATUEENSL |
| Freeze mechanical mice | Galoob | Game Genie | AVKAVNSL |
| Freeze racket-rod | Galoob | Game Genie | AVVPZSSL |
| Getting A Flower Item Makes A 1up Appear | Mezmorize | Game Genie | EYUYPGEI |
| Have Zipper Effect Randomly (Player 1) | AetherKnight | Standard | 04EE:60 |
| Hit Anywhere | Abystus | Game Genie | GXSNNPEL ASVYVPEP EYOEETEL |
| Infinite Continues | Fender_178 | Game Genie | ENXSYPVK |
| Infinite Continues | AetherKnight | Standard | 00F8:05 |
| Infinite Continues | Letzter_wunsch | Game Genie | SXXSYPVG |
| Infinite Energy | Orioe88 | Game Genie | TOOIIE |
| Infinite energy | Galoob | Game Genie | AOEITEEN |
| Infinite Energy P1 | VisitntX | Standard | 0210:18 |
| Infinite Health | Mezmorize | Game Genie | ENESZAEI |
| Infinite Hit Points | Letzter_wunsch | Game Genie | OUOIGEOO |
| Infinite Lives | Horacioatlanta | Game Genie | GAPITX |
| Infinite Lives | Unknown | Standard | 0005B682 |
| Infinite Lives | Ramdemann | Game Genie | GAOITXOO |
| Infinite Lives (Player 1) | Rune | Standard | 05B6:85 |
| Infinite Lives (Player 1) | Letzter_wunsch | Standard | 05B4:89 05B6:89 |
| Infinite Lives (Player 2) | Rune | Standard | 05E6:85 |
| Infinite Lives (Player 2) | Letzter_wunsch | Standard | 05E4:89 05E6:89 |
| Infinite Lives P1 | VisitntX | Standard | 05b6:82 |
| Infinite Time In Bonus Stages | AetherKnight | Standard | 004F:02 |
| Infinite Zipper Time | johnnie1 | Game Genie | OZSENOSO |
| Instant Death on Hit | Retrocheats | Game Genie | AEKSAEGL |
| Instant Death on Hit (alt) | Retrocheats | Game Genie | AAVIYAZP |
| Instrument Screwer | Rune | Standard | 0762:03 |
| Instrument Screwer #2 | Rune | Standard | 077E:00 |
| Invincibility | VisitntX | Game Genie | ESSEZAEY |
| Invincibility (Player 1) | AetherKnight | Standard | 005E:FA |
| Invincibility (Player 2) | AetherKnight | Standard | 005F:FA |
| Invulnerable To Attack | Unknown | Standard | 0021:a |
| Invulnerable To Enemies And Powerlines But Not Cactus Plants | Mezmorize | Game Genie | EYSNKPEI |
| Invulnerable To Tops Of Cacti Plants | Mezmorize | Game Genie | EYSKNPEI |
| Jump Height Modifier P1 | Abystus | Standard | 0099:?? |
| Jump in Midair | Abystus | Standard | 0054:00 |
| Jump in Midair | Abystus | Game Genie | AAKGSGPA SXXKEOZA |
| Less Zipper Time | johnnie1 | Game Genie | XTOESOSO |
| Longer Stun | johnnie1 | Game Genie | NYEIIEVS |
| Makes You Invincible After You Go To The Top Of The Screen | Dave Allwein | Game Genie | VITALE |
| Mega-jump | Galoob | Game Genie | ZEXKNPTE |
| No BGM, Only Sound Effects | Mezmorize | Game Genie | ENEKTYEI |
| No Enemies | Mezmorize | Game Genie | ESOAGAEY |
| No Zipper Time | johnnie1 | Game Genie | EYVASPEI |
| Press Start to Complete Current Level | Abystus | Game Genie | IVEKINEO |
| Really Cool Invincibility Mode Because Enemies Just Bounce Off Of You | Jon Giusti, Cal Leingang | Game Genie | AAKAYEPA |
| Reverse The Function Of The Left And Right Buttons (Enemies) | Mezmorize | Game Genie | ESEEUYEY |
| Reverse The Function Of The Left And Right Buttons (Players) | Mezmorize | Game Genie | ESSGOZEY |
| Sart At Level Modifier | hybrid | Game Genie | ?AEKLTA? ?AEGGVL? |
| Select Button Instantly Shows Give Up Menu | Mezmorize | Game Genie | ESKESPEY |
| Select Button Instantly Shows Give Up Menu (alt) | Mezmorize | Game Genie | ESSAUPEY |
| Select Button Removes Enemies And Apples | Mezmorize | Game Genie | EYOAUZEI |
| Select Button Shows Both Characters In 1P Mode | Mezmorize | Game Genie | EYXEVPEI |
| Select Button Shows Both Characters In 1P Mode (alt) | Mezmorize | Game Genie | EYUASPEI |
| Select Button Shows Both Characters In 1P Mode (alt2) | Mezmorize | Game Genie | EIUAUPEY |
| Select Button Shows Debug Mode | Mezmorize | Game Genie | PEOAXOGA |
| Select Button Shows Give Up Menu | Mezmorize | Game Genie | ENSASPEI |
| Slow Motion | Mezmorize | Game Genie | ENUGZAEI |
| Slow Motion (alt) | Mezmorize | Game Genie | ENXNETEI |
| Spawn At The Same Spot After Dying | nolberto82 | Game Genie | LGKSGZIX APKSLZEY |
| Stage "Zone" Select | AetherKnight | Standard | 0031:?? |
| Stand on Faucet to turn off | Retrocheats | Game Genie | AEVALVPP |
| Start On The Map And Pick Any Stage | Cyperium | Game Genie | SXEEKLSL TOEESUAL OKEEVUPU EEEENUTA XVOAEUVE SZNEKUGK KSEAKLKN KKOAKLKV GGEKZVOX EIEKLTAA NGEKGTSA AAEGGVLA GENPLPIA AANPAELA LXUPTGAE |
| Start with 9 Continues | Letzter_wunsch | Game Genie | PEEKTIZE |
| Start Without Continues | Letzter_wunsch | Game Genie | NNEKTIZE |
| Stun Modifier | johnnie1 | Standard | 0480:?? |
| Thrown Boxes become heavy blocks | Retrocheats | Game Genie | LXXKULZZ |
| Thrown Items Go The Opposite Direction | Mezmorize | Game Genie | EYEGXTEI |
| Thrown Items Travel At Ground Level | Mezmorize | Game Genie | ENSSAGEI |
| View Ending After You've Selected Player (Correct Music) | Cyperium | Game Genie | ZAEGGVLE AEEKPIYE |
| View Ending After You've Selected Player (Wrong Music) | Cyperium | Game Genie | ZAEGGVLE |
| Walk Over Apples Without Jumping | Mezmorize | Game Genie | EYSNAYEI |
| Walk Over Boxes Without Jumping | Mezmorize | Game Genie | ESNVUIEY |
| Walk Over Boxes Without Jumping | Mezmorize | Game Genie | EIXVOTEY |
| Walk Over Boxes Without Jumping (alt) | Mezmorize | Game Genie | EIEVXTEY |
| Walk Over Boxes Without Jumping (alt) | Mezmorize | Game Genie | EIUVXTEY |
| Walk Over Boxes Without Jumping (alt2) | Mezmorize | Game Genie | EIOTKTEY |
| Walk Over Boxes Without Jumping (alt2) | Mezmorize | Game Genie | EIKTKTEY |
| Walk Thru Walls | Mezmorize | Game Genie | EIEVVTEY |
| Walk Thru Walls | Mezmorize | Game Genie | EIUVVTEY |
| Walk Thru Walls (alt) | Mezmorize | Game Genie | EIOVETEY |
| Walk Thru Walls (alt) | Mezmorize | Game Genie | EIKVETEY |
| White Flower Modifier - One's Digit (0 - 9) | Rune | Standard | 05AE:8? |
| White Star Modifier - One's Digit (0 - 9) | Rune | Standard | 05B2:8? |
| X-Ray Vision (alt) | Mezmorize | Game Genie | ENSEXLEI |
| X-Ray Vision (Items Visible Thru Boxes) | Mezmorize | Game Genie | ENKESLEI |
| Zipper Lasts Until You Exit Screen (Player 1&2) | AetherKnight | Standard | 04BE:FA |
