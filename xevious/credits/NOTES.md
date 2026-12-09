# Xevious: титров нет

- Ступень 1: слов титров в ROM нет. Заставка 6 000 кадров с включения: «XEVIOUS / ▶ 1 PLAYER 2 PLAYERS / TM AND © 1982 1986 NAMCO LTD. BANDAI CO. LTD. IS LICENSED BY NINTENDO OF AMERICA INC.»
  и демо-полёт с «GAME OVER» по кругу. Других страниц нет.
- TAS нет, концовку пок'ом не искал: игра — бесконечный шутер (16 зон по кругу), в ROM нет признаков концовки. Это вывод из устройства игры, не проверка пок'ом.
- Итог: `none: true`, композитора в титрах нет. **Расхождение с xrom:** там `music.composer` = «Yuriko Keino, arranged by Nobuyuki Ohnogi» (из внешних источников);
  по правилу решает пользователь. Время ~10 минут (`src/credits.ts`, ~15 с).

## Второй заход (основная сессия, 2026-12-09)

Шрифт игры — A = $0A (GAME OVER, PLAYER, SCORE, NAMCO). Все строки ROM в этой кодировке и в ASCII выписаны
(`strings.py` в scratchpad): кроме надписей экрана — **скрытая подпись разработчиков в ASCII**, PRG $7F20–$7FAF,
строки через CR: «COPYRIGHT 1983 1984 NAMCO LTD. ALL RIGHTS RESERVED / MAIN: KEI CROSS. / SOUND: UHOHOY OHNOGI. /
ASSIST: EVEZOO END & HAL UDAGAWA. / TESTER: SHIDASHI YAMAMO». Указателей на неё нет, шрифт не тот — игра её не
показывает (как подпись Software Creations в Terminator 2). SOUND — Нобуюки Ооноги (UHOHOY OHNOGI), он же на
xrom («arranged by Nobuyuki Ohnogi»). Экрана титров нет: игра бесконечная, после 16-й зоны идёт по кругу.
