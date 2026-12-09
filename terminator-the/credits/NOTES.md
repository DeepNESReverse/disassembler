# The Terminator: титры есть, в заставке (атракт-цикле)

- Сначала я пошёл по ступени 4 (TAS до конца + 6 000 кадров) и записал `none`: концовка — одна карточка «Congratulations… Good work soldier!», затем игра
  перезапускается. Потом прогнал **заставку с включения без нажатий** (6 000 кадров, снимки каждые 90) и нашёл в ней страницы с именами. Урок: перед концовкой
  смотреть атракт-цикл (титул ждёт Start, а игры вроде Dirty Harry и Terminator показывают в нём титры).
- Атракт: «LICENSED BY NINTENDO», юридический текст (THE TERMINATOR © 1984 Cinema'84… Sublicensed by Bethesda Softworks.), титул с логотипом Mindscape, «CREATED BY: Radical
  Entertainment» (логотип), страница «Produced by: Chris Robertson, Alan Blouin, Rory Armes, Paul Wilkinson / Executive Producer Ian Mc Gee», «FIGHT YOUR WAY TO THE SKYNET BASE…», демо; цикл ~1 900 кадров.
- Текст не ASCII и не буквенная таблица (в ROM нет «Robertson», «Executive», «Bethesda» ни в ASCII, ни с постоянным сдвигом): страницы нарисованы битмап-тайлами.
  Читал глазами с увеличения (`read: "by eye"`); «Alan Blouin» и «Rory Armes» — по написанию на экране (мелкий шрифт), стоит сверить пользователю.
- Экран прокручивается по горизонтали, так что имена на снимке сидят справа; снимки берутся на неподвижных кадрах (`src/credits.ts`, ~40 с вместе с TAS-проверкой концовки).
- Композитор в титрах не указан: `composer: null`. На xrom у игры music.composer нет, расхождения нет.
- Время ~50 минут (первая половина ушла на ложный `none`).
