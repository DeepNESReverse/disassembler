/**
 * Screen swap's before / after page (STATUS §40): every swapped screen drawn by the headless NES from the game's
 * own ROM and from the patched one, side by side and big (pixels kept sharp), a button (or holding the picture)
 * to flip one into the other, and the photo it was made from. Run it again after any change, then reload.
 *   node --experimental-strip-types --no-warnings src/screen/page.ts [patched .nes] → out/screens/index.html
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../../libs/nes/src/png.ts';
import { Machine } from '../machine.ts';
import { render } from './screen.ts';
import { SCREENS, stillScreen } from './t2-screens.ts';

const romPath = resolve(process.argv[2] ?? 'out/t2-boss-screens.nes');
const out = resolve('out/screens');
mkdirSync(out, { recursive: true });
const patched = new Uint8Array(readFileSync(romPath));

const ITEMS: { key: string; title: string; note: string; photo?: string }[] = [
  { key: 'title', title: 'Title screen', note: 'The head and the robot half → the bar\'s boss; the logo kept.', photo: 'art/title-clean.png' },
  { key: 'hand', title: 'After level 2 — the stop-hand', note: 'Only the head swapped; the hand, jacket and shirt are the game\'s. Shown three times (after level 2, before both parts of Cyberdyne).', photo: 'art/swear.png' },
];

const cards: string[] = [];
for (const it of ITEMS) {
  const s = SCREENS[it.key];
  writeFileSync(resolve(out, `${it.key}-before.png`), encodePng(render(stillScreen(s)), 256, 240, 1));
  writeFileSync(resolve(out, `${it.key}-after.png`), encodePng(render(stillScreen(s, new Machine(patched))), 256, 240, 1));
  let photo = '';
  if (it.photo && existsSync(it.photo)) {
    const name = `${it.key}-photo.${it.photo.split('.').pop()}`;
    copyFileSync(it.photo, resolve(out, name));
    photo = `<figure class="photo"><img src="${name}" alt=""><figcaption>the photo</figcaption></figure>`;
  }
  cards.push(`
  <section class="card" data-key="${it.key}">
    <header><h2>${it.title}</h2><p>${it.note}</p></header>
    <div class="pair">
      <figure><img class="nes" src="${it.key}-before.png?v=${Date.now()}" alt="before"><figcaption>before — the game</figcaption></figure>
      <figure class="flip"><img class="nes" src="${it.key}-after.png?v=${Date.now()}" data-other="${it.key}-before.png" alt="after"><figcaption>after — hold to see before</figcaption></figure>
      ${photo}
    </div>
  </section>`);
}

writeFileSync(resolve(out, 'index.html'), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Screen swap — before / after</title>
<style>
  :root { --bg: #121212; --card: #1c1c1c; --ink: #e8e8e8; --dim: #9a9a9a; --line: #2c2c2c; }
  body { margin: 0; background: var(--bg); color: var(--ink); font: 15px/1.45 system-ui, sans-serif; }
  main { max-width: 1400px; margin: 0 auto; padding: 24px 16px 48px; }
  h1 { font-size: 20px; margin: 0 0 4px; } .sub { color: var(--dim); margin: 0 0 24px; }
  .card { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 16px; margin-bottom: 24px; }
  .card h2 { font-size: 17px; margin: 0 0 4px; } .card header p { color: var(--dim); margin: 0 0 14px; }
  .pair { display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start; }
  figure { margin: 0; } figcaption { color: var(--dim); font-size: 13px; margin-top: 6px; }
  img.nes { width: 512px; max-width: 100%; height: auto; image-rendering: pixelated; display: block; background: #000; }
  .flip img { cursor: pointer; }
  .photo img { width: 220px; max-width: 100%; display: block; border-radius: 4px; }
  .zoom { margin-bottom: 18px; color: var(--dim); } .zoom button { background: #2a2a2a; color: var(--ink); border: 1px solid #3a3a3a; border-radius: 6px; padding: 4px 10px; margin-left: 4px; cursor: pointer; }
</style></head>
<body><main>
  <h1>Screen swap — Terminator 2, boss mode</h1>
  <p class="sub">Drawn by the headless NES from the game's ROM and from <code>${romPath.split('/').slice(-2).join('/')}</code>. Hold (or tap) the "after" picture to see the game's.</p>
  <div class="zoom">Size: <button data-w="256">×1</button><button data-w="512">×2</button><button data-w="768">×3</button></div>
  ${cards.join('\n')}
</main>
<script>
  for (const img of document.querySelectorAll('.flip img')) {
    const after = img.src, before = img.dataset.other;
    const show = (b) => { img.src = b ? before : after; };
    img.addEventListener('pointerdown', () => show(true));
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) img.addEventListener(ev, () => show(false));
  }
  for (const b of document.querySelectorAll('.zoom button')) b.addEventListener('click', () => {
    for (const img of document.querySelectorAll('img.nes')) img.style.width = b.dataset.w + 'px';
  });
</script>
</body></html>
`);
console.log(resolve(out, 'index.html'));
