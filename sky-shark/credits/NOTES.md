# Sky Shark — титры

Ступень: 1 (в `sweep.txt` — «PROGRAMMER/ARTIST/MUSICIAN» ×30: это тайл-коды, не ASCII) → прогон без всякого пока. ~12 минут, прогон 4 с.

- Кодировка: цифры $00–$09, A–Z $0A–$23, «.» $24, пробел $28. Текст титульника — список записей `$81 x y текст…` в PRG $0830–$095E
  (там же «PRESS START TO BEGIN», «SOFTWARE CREATIONS», «LICENSED BY NINTENDO OF AMERICA INC.»). Игра пишет в nametable те же коды,
  nametable читается той же таблицей.
- Запуск не нужен: после включения без нажатий титул сам показывает страницы: кадр ~20 — «© 1988 TAITO AMERICA CORP. / LICENSED BY
  NINTENDO / CONVERSION SOFTWARE CREATIONS», ~430 — HIGH SCORES, ~860 — PROGRAMMER STEPHEN RUDDY / ARTIST ANDREW THRELFALL /
  MUSICIAN TIM FOLLIN. Снимок через 30 кадров после того, как страница собрана целиком.
- Концовки с титрами в игре нет (сверх титула; TAS у игры собственный и без концовки) — искали только то, что есть на экране титула.
- Сверка: строки страницы 2 найдены в списке записей ROM; в строке 1 «1988…» в ROM идёт без ©-тайла, «CONVERSION» набирается
  отдельной записью по своим координатам — для страницы 1 ROM-сверка по записям не сошлась (напечатано при запуске), строки
  прочитаны с nametable.
- Композитор по титулу: MUSICIAN — TIM FOLLIN (музыкант, музыка и звук).
- Расхождение с xrom: в `~/xrom/src/content/games.ts` (sky-shark, строка ~4872) композитор не указан («No composer: none in the NSF
  header or the ROM's text…»), а титул называет Tim Follin музыкантом. Решает пользователь.
