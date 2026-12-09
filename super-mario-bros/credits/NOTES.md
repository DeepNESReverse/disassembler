# Super Mario Bros. — титров нет

Ступень: 0 (STATUS §15 — слова концовки уже прочитаны) → 1. ~5 минут.

- Относительный поиск (`credits.ts`: STAFF, MUSIC, SOUND, PROGRAM, DESIGN, DIRECTOR, PRODUCER, GRAPHIC, PRESENTED, THANK, SPECIAL,
  COMPOSER, CREDIT, CAST, с любым постоянным смещением кода) даёт только сюжетный текст концовки: «THANK YOU MARIO!», «THANK YOU LUIGI!»,
  «BUT OUR PRINCESS IS IN ANOTHER CASTLE!», «YOUR QUEST IS OVER…» (PRG $0D57–$0DB0, код «A» = $0A). Ни одного имени.
- Игра, как известно, после замка 8-4 показывает только эту фразу и предлагает новый квест; экрана со списком авторов в ROM нет
  (проверять ступени 2–5 было не на чем). Итог: `credits: none`, композитора нет.
- Расхождение с xrom: в `~/xrom/src/content/games.ts` (super-mario-bros, строка ~673) стоит `composer: 'Koji Kondo'`, а в игре композитор нигде не назван — решает пользователь.
