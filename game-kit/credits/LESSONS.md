# Титры: уроки по играм

Задание — `PROMPT.md` рядом. Ступени: 0 известное, 1 текст в ROM, 2 от текста к коду, 3 запуск, 4 конец TAS,
5 чтение.

## Ступень 1 на всех играх сразу (2026-12-09)

`python3 sweep.py > sweep.txt` — `romtext.py` по всем ROM из `roms.tsv` (игра → путь в `~/roms/dendy/nes`),
слова STAFF MUSIC SOUND PROGRAM DESIGN DIRECTOR PRODUCER GRAPHIC PRESENTED THANK SPECIAL COMPOSER. ~4 минуты на
45 ROM (питоний цикл; хватает).

В `romtext.py` исправлено: буква печаталась как `chr(b - off)`, а при переносе через $FF это отрицательное
число → ValueError. Теперь `chr((b - off) & 0xFF)`.

Титры простым текстом (A..Z подряд) нашлись у 20 игр:

| Игра | Код «A» | Что видно |
|---|---|---|
| alfred-chicken | $41 (ASCII) | PROGRAMMED BY JAMES SMART, GRAPHICS BY PETE TATTERSALL, MUSIC AND SFX BY DAVID WHITTAKER |
| alien-3 | $41 | PRODUCER JOE BONAR, MUSIC AND SOUND EFFECTS JEROEN TEL |
| bad-dudes | $0B | GRAPHICS, PROGRAMS, PRODUCERS, SPECIAL THANKS (инициалы) |
| cliffhanger | $41 | имена заменены точками в выдаче: у имён другая кодировка или строчные |
| defenders-of-dynatron-city | $41 | DESIGNED BY GARY WINNICK, PROGRAMMED BY JOHN VIFIAN…, EXECUTIVE PRODUCERS |
| double-dragon-2 | $D0 | S.T.A.F.F … SOUND COMPOSED BY K.YAMANE — **сделано**, см. ниже |
| double-dragon-3 | $41 | PROGRAMMER SATO SHIN, SOUND …, THANKS |
| double-dragon | $D0 | только PRESENTED BY (и HIRASAWA перед ним) |
| fist-of-the-north-star | $0B | EXECUTIVE PRODUCER, PROGRAMMER, GAME MUSIC J.WALK MITSUYASU |
| jackie-chan-s-action-kung-fu | $41 | PRESENTED BY HUDSON, PROGRAM TOSHI SAN, SPECIAL THANKS |
| menace-beach | $41 | PROGRAMMING VANCE KOZIK, GRAPHICS NINA |
| mighty-final-fight | $10 | PROGRAMMER, CAPCOM ALL STAFF, PRESENTED BY CAPCOM |
| punisher-the | $41 | PROGRAMMING BY JAMIE RIVETT |
| river-city-ransom | $90 | STAFF, PROGRAMMED BY TOMMY TANI |
| sky-shark | $0A | PROGRAMMER / ARTIST / MUSICIAN на титуле (x30 — таблица повторяется) |
| spelunker | $3A | MICRO GRAPHIC IMAGE (копирайт, не титры) |
| teenage-mutant-ninja-turtles-2 | $41 | T.M.N.T STAFF, DIRECTOR H.TOYODA, MUSIC DESIGN K.NAKAMURA, PRESENTED BY ULTRA |
| teenage-mutant-ninja-turtles-3 | $90 | STAFF, PROGRAMED BY SATOSHI KISHIWADA, GRAPHIC DESIGNED BY… |
| thexder | $DE | PROGRAMMED BY MOTO KANAYAMA, SHOJI SATOH |
| tiny-toon-adventures | $41 | STAFF, CHIEF DIRECTOR KAZUYUKI YAMASHITA, MAIN PROGRAMMER YUJI SHIBATA |

Ни одного слова (текст сжат, другая кодировка, титры тайлами или их нет): adventures-of-tom-sawyer,
battletoads, battletoads-double-dragon, blues-brothers-the, chip-n-dale 1–2 (у первой только THANKS из
диалога), circus-charlie, darkwing-duck, demon-sword, ducktales 1–2 (у первой — THANKS из диалога),
front-line, gyrodine, predator, raid-2020, simpsons, terminator-the, total-recall, xevious; die-hard, robocop-3,
super-mario-bros, teenage-mutant-ninja-turtles — только THANK из сюжетного текста.

**Terminator 2.** Экрана титров нет. В ROM пять копий одной подписи ASCII (банк данных, мусор от
линкера, игра её не показывает): «TERMINATOR 2. COPYRIGHT 1990 SOFTWARE CREATIONS LTD. PROGRAMMER STEPHEN
RUDDY. SOFTWARE CREATIONS LTD. FIRST FLOOR 2/4 OXFORD ROAD MANCHESTER…», адрес и телефон студии, «WIGAN
RUGBY LEAGUE FOOTBALL CLUB». Композитора нет. Итог: `credits: none` + скрытая подпись (сайт — решает
пользователь).

## По играм

| Игра | Ступень | Пок / прыжок | Время | Текст | Заметки |
|---|---|---|---|---|---|
| double-dragon-2 | 1 → 2 → 3 | `$35 \|= 1`, когда главный поток впервые дошёл до `$EDF2` после титула | ~40 мин, прогон 22 с | простой, A=$D0 | см. ниже |

### Double Dragon II (2026-12-09)

- Ступень 0: STATUS §2 — концовка идёт сама после TAS, титры с ~40 100 кадра. Не понадобилось.
- Ступень 1: `S.T.A.F.F` в PRG банке 13, `$AF8E-$B11E`. Над текстом — списки страниц: пары (адрес PPU,
  указатель на текст), конец `00 00`. Строки кончаются `$FF`, `$FD`/`$FE` — угловые скобки вокруг роли.
- Ступень 2 статикой, без прогона: процедура, что пишет строки в буфер PPU (`$AE5D`, `LDA ($29),Y`), → её
  вызывающий `$ADC0` (берёт указатель страницы из `$B11F,X`) → `JSR $ADC0` по адресу `$F253` в сценарии
  концовки `$F1A8` (сцены в `$FC`, на 7-й — титры) → `JSR $F1A8` по `$EE17` → развилка режимов главного
  потока `$EDF2`: `$34` бит 1, `$35` бит 0 (концовка), `$35` бит 2. Хватило `dis.ts` и поиска байтов
  `20 C0 AD` / `20 A8 F1` в ROM.
- `who-reads.ts` на кадрах 39 000-42 000 TAS ничего не нашёл и съел 4,7 минуты: титры идут позже, а прогон с
  нуля без кэша дорогой. Статика по указателям быстрее.
- Ступень 3: `src/credits.ts` — включение, Start на титуле, на первом `$EDF2` после кадра 200 — `$35 |= 1`.
  Концовка с 687-го кадра, титры с 3 612-го, 4 страницы, всё за 6 192 кадра, ~22 с. Снимок страницы — на
  `$AE15` (конец 150-кадровой выдержки, перед затуханием).
- Ступень 5: строки берутся из списка страниц в ROM, и каждая сверяется побайтно с nametable на снимке
  (иначе ошибка). Портреты — другие тайлы, читать nametable целиком мешают они.
- Композитор: SOUND COMPOSED BY — K.YAMANE. Отдельно SOUND PROGRAMMED BY — M.HIRASAWA (драйвер, не
  композитор). На xrom у игры нет музыки (`music` пуст), расхождения нет.

## Пачки агентов (2026-12-09)

Три агента на Sonnet, по 11–12 игр, бриф `AGENT-BRIEF.md`; итог по каждой игре — её `credits/NOTES.md`, сводка — `REPORT.md`.
Сделано: 18 игр с титрами, 12 без, 3 сдались (Double Dragon, Alfred Chicken, Tom Sawyer).

- **Демо на титуле — первым делом.** The Terminator и Dirty Harry показывают титры в демо от включения, без пока и
  без TAS. The Terminator сперва записали в «нет» по концовке, это стоило ~20 минут.
- **Конец TAS + без ввода** сработал у 7 игр: TAS часто кончается на последнем ударе, концовка идёт сама. Через кэш
  состояний (`runAt`/`runNear`); первый прогон 2–7 минут, потом 25–80 с.
- **Пок байта режима лучше прыжка PC.** Demon Sword: байт диспетчера `$44 & 7` (пункт 5 — концовка) запустил настоящую
  концовку, а прыжок на `$DF1A` повесил сцену. Thexder и The Punisher — прыжок, потому что вызывающего нет вовсе.
- **Буквы картинкой** (Dirty Harry, The Terminator): каждая часть строки — свой тайл, `romtext.py` пуст, nametable не
  читается. Только глазами, кадр через 30–40 кадров после того, как nametable и палитра замерли.
- **Не страницы:** затухающие страницы — брать самый яркий целый кадр; TMNT II — вывеска по слову (16 тайлов), Alien 3 —
  бегущая строка (на сайт — одна картинка и весь текст, `publish.py --ticker`); TMNT III — строки ниже y≈204, считать
  светлые пиксели по строкам; Tiny Toon — код цвета `$FE n` в тексте.
- `dis.ts` берёт смещения в PRG, не в файле: 16 байт заголовка стоили час на Tiny Toon. В банковом коде
  `m.prgOffset(pc)` в exec-хуке показывает, какой банк стоит на самом деле.
- Скрипты-помощники агентов — в своей подпапке scratchpad: общий `sheet.py` один агент затёр другому.
- Роли «SOUND» у японских студий (Konami SOUND DESIGNERS, Technos ( SOUND ), Data East SOUNDS, Hudson SOUND DESIGN) —
  это композиторы; глава называет их отдельной строкой.

## Общий рецепт (после 34 игр)

1. `sweep.py` → есть ли простой текст, код «A», адрес таблицы. Пусто — текст сжат, картинкой или титров нет.
2. 4 000–6 000 кадров демо от включения без ввода — титры на титуле?
3. Есть TAS — конец TAS и 3 000–12 000 кадров без ввода (Start/A изредка), из кэша состояний.
4. Нет — статикой от таблицы к вызывающему до развилки главного цикла, пок байта режима с титула (Double Dragon II,
   Tiny Toon, Fist of the North Star, Demon Sword, Raid 2020). Вызывающего нет — прыжок PC в безопасной точке
   (после NMI, со своим адресом возврата на стеке).
5. Страница — целым ярким кадром; текст из ROM-списка со сверкой по nametable, иначе глазами (`read: "by eye"`).
6. Выкладка: `publish.py <game> <страница превью> <blurb.json> [--pages …] [--ticker]` — только опубликованные игры.

## Второй заход по сдавшимся (2026-12-09, основная сессия)

- **Раздельный адрес в регистрах.** Alfred Chicken: вход в концовку — `LDX #$DC; LDA #$AB; JMP $CEEE` (дальний вызов,
  банк в Y). Ни слова `DC AB`, ни `JSR $ABDC` в ROM нет. Искать байты lo и hi рядом (до 64 байт) с соседями из
  $80–$BF — нашлось сразу. Пок состояния без его счётчиков ($D1, $C2/$C3) ничего не показывает: таймер тикает с $FFFF.
- **Шрифт экрана ≠ текст в ROM.** У Alfred Chicken список в ASCII, а на экране A = $D5; читать nametable по шрифту,
  сверять со списком ROM.
- **Неиспользуемые титры.** Double Dragon: свиток $BBBE не вызывает ничто ни в одной версии; ручной вызов (честное
  включение банка через `$FEEE`, свой адрес возврата) исполняется, но без нужного режима NMI текст не виден. Признак
  неиспользования — ни одного `LDA #hi` на его старший байт, кроме его собственного.
- **Скрытая подпись** (Terminator 2, Xevious): ASCII-строки там, где шрифт игры другой, без указателей. Ищется
  выпиской всех ASCII-строк ROM (`[\x20-\x5a]{10,}` с 6+ буквами) — 1 секунда.
- **Кодировка TAS как доказательство** (Tom Sawyer, где FCEUX-прогон рассинхронизирован): кадры последних 100 с раз
  в 5 с через ffmpeg.
