// Adventures of Tom Sawyer's maps on the shared maps page (src/maps-run → libs/maps-run): the six
// stages drawn from the cartridge (src/maps.ts → maps.json), named as their cards name them. No run
// yet: the TAS (Lobsterzelda & Alyosha, 6386M) parts from FCEUX in stage 2 (STATUS §2), so the page
// shows the maps alone.
import { mountRunPage } from '/src/maps-run/run-page.js';

// xrom's copy (src/public.ts) sets MAPS_PUBLIC: the maps beside the page, no server.
const PUBLIC = !!window.MAPS_PUBLIC;
const LEVELS = PUBLIC ? '' : '/levels/';
const MAPS = (await (await fetch(LEVELS + 'maps.json', PUBLIC ? {} : { cache: 'no-store' })).json()).levels;

mountRunPage({
  title: 'Adventures of Tom Sawyer',
  levelWord: 'stage',
  levels: MAPS.map((l) => ({ n: l.n, label: l.label })),
  image: (n) => {
    const l = MAPS.find((m) => m.n === n);
    return { w: l.w, h: l.h, pieces: l.pieces.map((p) => ({ ...p, src: LEVELS + p.src })) };
  },
  field: { w: 256, h: 240 },
  zoom: 'fith',
});
