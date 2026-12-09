# Spelunker (Japan) — титров нет

Ступень: 1 (хитов с именами нет) + беглый осмотр титула. ~20 минут. Концовку TAS не гонял (см. ниже).

- В ROM текст кодом «A» = $3A ($28 «.», $00 пробел, $0E «'», $0F «!», $5E «.», $5F «©») в PRG $5880–$5AB0: «MICRO GRAPHIC IMAGE / © 1985 IREM CORP. /
  LICENSED FROM BRODERBUND» (авторские права титула), «CONGRATULATIONS!! YOU'VE GAINED ALL THE TREASURES AT LAST! LET'S START ON ANOTHER
  ADVENTURE!!» (концовка), «GAME OVER / YOUR SCORE / HIGH SCORE». Имён людей нет. `credits.ts` читает эти строки из картриджа.
- Титул на включённой машине (400 кадров без нажатий, `credits/title.png`): «Broderbund PRESENTS SPELUNKER» (логотип и слово PRESENTS
  — тайлами); это издатель, не авторы.
- Ступень 4 (конец TAS) не делалась: игра v1 без собственной `run.ts`/машины, TAS воспроизводится только на ядре nes-explorer или
  с наложением RAM из capture (STATUS §1: на xrom-libs без наложения уходит в сторону). Текст концовки в ROM виден целиком (выше),
  поэтому после него экрана с титрами нет — вывод по ROM, не по экрану.
- Композитора в титрах нет (в играх 1985 г. от Irem/MGI его не называли).
