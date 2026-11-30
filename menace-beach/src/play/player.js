// Menace Beach's maps on the shared maps page (src/maps-run → libs/maps-run): the twelve worlds
// drawn whole from the cartridge (src/maps.ts → maps.json, STATUS §5-§6). No run over them yet:
// Dimon12321's TAS covers worlds 1-3 only and is not packed for the page.
import { mountRunPage } from '/src/maps-run/run-page.js';

/** On xrom.dev the page's files lie beside it (src/public.ts sets MAPS_PUBLIC); here, under /levels/. */
const LEVELS = window.MAPS_PUBLIC ? '' : '/levels/';
/** The page's levels (src/maps.ts → maps.json). */
const MAPS = (await (await fetch(LEVELS + 'maps.json')).json()).levels;

mountRunPage({
  title: 'Menace Beach',
  levelWord: 'world',
  levels: MAPS.map((l) => ({ n: l.n, label: l.label })),
  image: (n) => LEVELS + MAPS[n - 1].src,
  field: { w: 256, h: 192 },
  zoom: 'fith',
  onMouse: (x, y) => {
    const pos = document.getElementById('pos');
    if (pos) pos.textContent = `x ${x} y ${y}`;
  },
});
