# Титры: итог прохода (2026-12-09)

Задание — `PROMPT.md`, бриф агентов — `AGENT-BRIEF.md`, уроки — `LESSONS.md`, выкладка — `publish.py`.

## Счёт

Пользователь сузил проход до игр, которые реально на xrom (`origin/main`): 34 из 45 папок. Плюс Double Dragon II —
первая игра, сделанная до сужения; её запись в games.ts ещё не выложена, глава ждёт вместе с игрой.

- **С титрами, выложено главой Credits на локальный xrom — 19:** Alfred Chicken, Alien 3, Bad Dudes, Cliffhanger, Defenders of
  Dynatron City, Dirty Harry, Double Dragon III, Fist of the North Star, Jackie Chan's Action Kung Fu, Menace Beach,
  Mighty Final Fight, The Punisher, Raid 2020, Sky Shark, TMNT II, TMNT III, The Terminator, Thexder, Tiny Toon
  Adventures. Коммит на игру в xrom и в `~/disassembler`, ничего не запушено.
- **Титров на экране нет — 12:** Terminator 2 (только скрытая подпись в ROM), Blues Brothers, Demon Sword, Die Hard,
  Front Line, Gyrodine, Predator, Simpsons: Bart vs. the World, Spelunker, Super Mario Bros., Total Recall, Xevious.
  Плюс RoboCop 3 (лишь имена по умолчанию в таблице рекордов) и Circus Charlie («BY SOFT PRO» на титуле) — на сайт
  не пошли.
- **Второй заход (основная сессия):** Alfred Chicken — найден (пок состояния `$072C = 18`, выложен). Double Dragon —
  свиток титров в картридже есть (US, Japan, Europe), но его не вызывает ничто; вызванный вручную идёт на экране
  титула без текста — не выложен, решение пользователя. Adventures of Tom Sawyer — титров нет (кодировка TAS до
  конца: «The End» и таблица времени; после таблицы не проверено). Xevious — нет на экране, но в ROM скрытая
  подпись ASCII: MAIN KEI CROSS, SOUND UHOHOY OHNOGI, ASSIST EVEZOO END & HAL UDAGAWA, TESTER SHIDASHI YAMAMO.
  Gyrodine — в ROM нет текста, кроме надписей счёта. Simpsons — текст сжат (таблица $E59C); два простых обрывка
  «CHRISTINE» и «ROBERT, SCOTT, VICTOR» не объяснены, скрытый экран не исключён.
- **Скрытое в картридже — отдельным блоком главы (решение пользователя 2026-12-09):** Terminator 2 (подпись
  Software Creations, Stephen Ruddy), Xevious (подпись Namco: KEI CROSS, UHOHOY OHNOGI…), Double Dragon (неиспользуемый
  свиток с прозвищами Technos). Поле `hidden` в credits.json, блок «Hidden in the cartridge»; глав Credits на
  локальном xrom теперь 22.

## Самый дешёвый универсальный путь

1. **Демо на титуле** — 4 000–6 000 кадров без ввода от включения (The Terminator, Dirty Harry, Sky Shark).
2. **Конец TAS + без ввода** — сработал у 7 найденных игр (MFF, TMNT II–III, Bad Dudes, Jackie Chan, Double Dragon III,
   Dynatron City…): TAS часто кончается на последнем ударе, концовка идёт сама. С кэшем состояний — 25–80 с.
3. **Пок байта режима на развилке главного цикла** — Double Dragon II, Tiny Toon, Fist of the North Star, Raid 2020,
   Demon Sword: статикой от таблицы текста к вызывающему (поиск `20 lo hi`), один пок с титула.
4. **Прыжок PC** — когда вызывающего нет (Thexder, The Punisher, Cliffhanger, Alien 3); хуже пока: может повесить сцену.

## Композиторы: титры против xrom

Титры называют музыку, на xrom композитора нет (по правилу «есть в титрах — пишем»; на сайте `music.composer` не
трогал — решает пользователь; у этих игр на xrom и раздела музыки нет, кроме отмеченных):

| Игра | Роль в титрах | Имена как в титрах |
|---|---|---|
| Alien 3 | MUSIC AND SOUND EFFECTS | JEROEN TEL |
| Cliffhanger | MUSIC BY | Mark Cooksey |
| Defenders of Dynatron City | MUSIC BY (+ SOUND FX AND ARRANGEMENTS BY) | GEORGE SANGER (+ DAVE WARHOL) |
| Dirty Harry | MUSIC BY | STEVEN SAMLER, ELLIOT DELMAN |
| Fist of the North Star | GAME MUSIC | J-WALK MITSUYASU |
| Mighty Final Fight | SOUND COMPOSE | SETSUO, YUKO |
| Sky Shark | MUSICIAN | TIM FOLLIN |
| TMNT II | MUSIC DESIGN | K.NAKAMURA |
| Double Dragon II (не выложена) | SOUND COMPOSED BY | K.YAMANE |
| Alfred Chicken | MUSIC AND SFX BY | DAVID WHITTAKER |

Только роль «sound» (у Konami, Technos, Data East, Hudson так подписаны композиторы; глава показывает их строкой
«The sound, by the cartridge's own credits»): Tiny Toon — JUN FUNAHASHI, MASAE NAKASHIMA, SATOKO MINAMI; TMNT III —
YUICHI SAKAKURA, TOMOYA TOMITA, KOUZOU NAKAMURA; Bad Dudes — M.IWASAKI, S.SAKAI, T.MIURA, Y.SUZUKI, Y.TAKAHAMA,
I.UCHIDA; Jackie Chan — SINKON KIYOSHI; Double Dragon III — INOUE NAZAKI, HIRARIN KAME.

На xrom стоит композитор, титры его не называют (по гибкому правилу 2026-12-09 — остаётся, если так пишут люди):
Super Mario Bros. (Koji Kondo), Circus Charlie (Shinya Sakamoto), Xevious (Yuriko Keino, arranged by Nobuyuki Ohnogi — скрытая подпись в ROM называет SOUND: UHOHOY OHNOGI), Raid 2020 (Dan Burke;
титры: «a Waung and Burke production»), The Punisher (Gavan Anderson and Tania Smith — оба среди «THE PUNISHERS»
без ролей).

**Спорные — пользователь решил оставить как есть (2026-12-09):**
- **Menace Beach:** на xrom «Vance Kozik and Roger Deforest»; титры называют Kozik только программистом, Deforest — нигде.
- **Thexder:** на xrom «Hibiki Godai»; в титрах он под CREATED BY, музыки там нет.

## По играм

| Игра | Итог | На сайте | Музыка по титрам | Как запущено |
|---|---|---|---|---|
| adventures-of-tom-sawyer | нет | — | — | the TAS's own encode watched to its end (the FCEUX replay desyncs at frame 3 277): the dragon, Tom and Beck… |
| alfred-chicken | 8 стр. | да | DAVID WHITTAKER | poke at the main loop ($C728, the level running): $072C = 18 (the ending state, a far call of $ABDC), $D1 =… |
| alien-3 | 29 стр. | да | JEROEN TEL | poke at the level-card loop: $A8 = 11 and PC = $E272 at the first $E077 — the ending scenes (bonus, ticker)… |
| bad-dudes | 15 стр. | да | — | end of the TAS: run to movie frame 48401 (state-cache) and press nothing; the game plays the ending and the… |
| blues-brothers-the | нет | — | — | TAS 1390M played to its last frame (13208), then 6000 frames on (A and Start tapped from frame 300): the ba… |
| circus-charlie | 1 стр. | — | — | title read by eye (frame 120); TAS played to its last frame (12101) and 2 400 frames on: the game plays on … |
| cliffhanger | 5 стр. | да | Mark Cooksey | call at the main wait loop: A = 18, PC = $ECCC with return $EE1F, at the first $EE20 after frame 500 — the … |
| defenders-of-dynatron-city | 6 стр. | да | GEORGE SANGER | end of the TAS: run to movie frame 37560, then 1873 frames without input — the ending's credit loop (6 page… |
| demon-sword | нет | — | — | poke $44 = $85 at the stage loop ($DE6F, frame 500) → dispatch entry 5 = the ending ($DF1A, script $5A); wa… |
| die-hard | нет | — | — | ROM text search + the ending played on past the TAS (src/experiments/after-end.ts, runs/after-end: frames 6… |
| dirty-harry | 2 стр. | да | STEVEN SAMLER, ELLIOT DELMAN | none needed: the attract loop from power-on shows the legal page (frame ~868) and the credits page (frame ~… |
| double-dragon | не используется | — | — | never called by the game (no caller in the USA, Japan or Europe cartridge); called by hand it runs but the … |
| double-dragon-2 | 4 стр. | ждёт игру | K.YAMANE | poke at the mode dispatch: $35 /= 1 when the main thread first reaches $EDF2 after the title |
| double-dragon-3 | 4 стр. | да | — | end of the TAS: run to movie frame 36286 (state-cache) and press nothing; the game plays the epilogue and t… |
| fist-of-the-north-star | 1 стр. | да | J-WALK MITSUYASU | poke at the main loop: $6B /= $40 and $EE = last stage − 1 (7, or 6 when $FF != 0) when the loop first reac… |
| front-line | нет | — | — | title watched 4 500 frames from power-on (copyright line only: TAITO CORP. MCMLXXXIV); TAS 2127M played to … |
| gyrodine | нет | — | — | title and attract mode watched 6 000 frames from power-on (copyright line only); no TAS exists; endless sho… |
| jackie-chan-s-action-kung-fu | 11 стр. | да | — | end of the TAS: run to movie frame 59427 (state-cache runNear) and press nothing; the game plays the ending… |
| menace-beach | 1 стр. | да | — | the title screen: power on, no input, 400 frames (the credits box is on the title nametable); no staff roll… |
| mighty-final-fight | 14 стр. | да | SETSUO, YUKO | end of the TAS: run to movie frame 29217 (state-cache) and press nothing; the game plays the ending by itself |
| predator | нет | — | — | ROM text search (no staff word in any code) + the TAS (6861M, 48618 frames) run on past its end for 9000 fr… |
| punisher-the | 1 стр. | да | — | jump to the ending routine $E63A (S=$FF) from the title wait loop $E862 after frame 400; the credit page is… |
| raid-2020 | 1 стр. | да | — | poke: scene cell $0500 = $87 when $CEEF (PRG $4EEF) first reads $81 (the way into briefing 1); the ending t… |
| robocop-3 | 1 стр. | — | — | end of the TAS (movie frame 18 500) plus the ending running on its own; the credits are the default names o… |
| simpsons-the-bart-vs-the-world | нет | — | — | TAS 6760M played to its last frame (36286), then 12000 frames on (A and Start tapped from frame 5300): the … |
| sky-shark | 2 стр. | да | TIM FOLLIN | no poke: the title attract cycle shows the credit pages by itself (frame ~20 and ~860 from power-on, no input) |
| spelunker | нет | — | — | ROM text search (romtext.py: STAFF MUSIC SOUND PROGRAM DESIGN DIRECTOR PRODUCER GRAPHIC PRESENTED THANK SPE… |
| super-mario-bros | нет | — | — | ROM text search (STAFF MUSIC SOUND PROGRAM DESIGN DIRECTOR PRODUCER GRAPHIC PRESENTED THANK SPECIAL COMPOSE… |
| teenage-mutant-ninja-turtles-2 | 20 стр. | да | K.NAKAMURA | end of the TAS: run to movie frame 97405 (state-cache) and press nothing; the game plays the ending, the ep… |
| teenage-mutant-ninja-turtles-3 | 6 стр. | да | — | end of the TAS: run to movie frame 97137 (state-cache) and press nothing; the game plays the ending, the ca… |
| terminator-the | 4 стр. | да | — | none needed: the attract loop from power-on (frames 0-1400) shows the legal page, the Radical Entertainment… |
| thexder | 1 стр. | да | — | jump: power on, 400 frames of title, then call the staff screen routine $8FA7 (push a return, PC = $8FA7) a… |
| tiny-toon-adventures | 5 стр. | да | — | poke at the mode dispatch: $4C = $10, $05BA = 0 when the NMI first reaches $D5BB in mode 5 (after the title) |
| total-recall | нет | — | — | TAS played to its last frame (17195) and 3500 frames on with Start tapped: only the ending story text, then… |
| xevious | нет | — | — | every string of the ROM in the game's font (A=$0A) and in ASCII listed: the screen's words and a hidden ASC… |
| terminator-2-judgment-day | нет | — | — | экрана нет; скрытая подпись Software Creations (Stephen Ruddy) в ROM |
