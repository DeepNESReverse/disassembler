// Defenders of Dynatron City's run for the shared maps page (libs/maps-run's run-page.js): the drawing is the kit's
// default adapter (libs/kit/maps/adapter.js, the take packed by libs/kit/maps/take-pack.ts with
// src/place.ts). This file holds only the page's words and the game's own layers — the worked example
// is ~/disassembler/predator/src/play/v2.js (objects from the levels' lists, the sections' names).
import { Apu, mixApu, OutputFilters } from '/libs/nes/node_modules/@xromdev/apu/dist/index.js';
import { mountRunPage, iconToggle } from '/src/maps-run/run-page.js';
import { ppuRun, sectionTicks, fetchJson, SECTION_TICKS_CSS, LEVELS, PUBLIC } from '/libs/kit/maps/adapter.js';

const MAPS = (await fetchJson('maps.json')).levels;
const MARKS = await fetchJson('run-marks.json');
// The Run chapter (the site's frame passes `?view=run`) opens where the run begins, C Street, not on
// level 1 — the whole city, which the run never plays on (its frames are on the streets' own levels).
// The page follows `#level=n` (run-page.js); an address that names a level keeps it.
if (new URLSearchParams(location.search).get('view') === 'run' && !/level=\d+/.test(location.hash) && MARKS?.spans?.length)
  history.replaceState(null, '', `${location.pathname}${location.search}#level=${MARKS.spans[0][0]}`);
// The things in each area (src/objects.ts → out/levels/objects.json), keyed by the area `$80`.
const OBJECTS = await fetchJson('objects.json');
// The field: the lines under the status bar (game.json maps.fieldTop) — change both numbers.
// The field is 24 rows (192 lines); the status bar under it is a raster split at line 190 (STATUS §4).
// A span per visit (game.json maps.spansPerVisit): the run comes back to C Street, 1st Ave and others.
const run = ppuRun({ top: 0, h: 192, perVisit: true });

const OBJ_CSS = '#objLayer{position:absolute;left:0;top:0;pointer-events:none}#objLayer img,#objLayer i{position:absolute;image-rendering:pixelated;pointer-events:auto}#objLayer img.list{filter:drop-shadow(0 0 1px #000) drop-shadow(0 0 2px #f2b36b)}#objLayer img.script{filter:drop-shadow(0 0 1px #000) drop-shadow(0 0 3px #ff7ad9)}#objLayer img.run{filter:drop-shadow(0 0 1px #000) drop-shadow(0 0 3px #6bc8f2)}#objLayer i{box-sizing:border-box;border:2px solid #f2b36b;border-radius:50%;color:#fff;background:#0008;font:600 9px system-ui;font-style:normal;text-align:center}#objLayer i.script{border-color:#ff7ad9}#objLayer i.run{border-color:#6bc8f2}';

// Set once mounted: the page may call onPick/onZoom while it mounts.
let page = null;
page = mountRunPage({
  title: 'Defenders of Dynatron City',
  spans: MARKS?.spans,
  levelWord: 'place',
  levels: MAPS.map((l) => ({ n: l.n, label: l.label })),
  image: (n) => ({ w: MAPS[n - 1].w, h: MAPS[n - 1].h, pieces: MAPS[n - 1].pieces.map((p) => ({ src: LEVELS + p.src, x: p.x, y: p.y, w: p.w, h: p.h })) }),
  field: run.field,
  zoom: 'fitw',
  run,
  apu: { Apu, mixApu, OutputFilters },
  soundWorklet: PUBLIC ? new URL('maps-run/sound.js', import.meta.url).href : '/src/maps-run/sound.js',
  runName: 'the TAS',
  trail: { url: PUBLIC ? 'tas.trail.gz' : LEVELS + 'tas.json', label: 'route', title: "ShesChardcore's TAS (TASVideos 5035M), played in FCEUX and replayed here frame for frame" },
  css: SECTION_TICKS_CSS + OBJ_CSS,
  layersAbove: '<div id="objLayer"></div>',
  headerHtml: iconToggle({
    id: 'objBox',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="8" cy="8" r="3.5"/><circle cx="16" cy="16" r="3.5"/><path d="M14 5h6M17 2v6"/></svg>',
    label: 'objects',
    colour: '#f2b36b',
    checked: true,
    title: 'The monsters of the sewers and the mall where their list puts them (orange), the things a place&#39;s own code puts (pink), and on the streets, which have no list, where the TAS met each monster (blue, with the frame). Each as the game draws it; on a turned street a ring. Hover one for its name',
  }),
  onPick: () => (showObjects(), setTimeout(() => sectionTicks(page, MARKS))),
  onZoom: () => showObjects(),
});
sectionTicks(page, MARKS);

/** Where an area's point (x, y) lies on a piece of the level: a street on the city is turned a quarter (src/city.ts). */
const onPiece = (p, x, y) => (p.turned ? [p.x + y, p.y + p.h - 1 - x] : [p.x + x, p.y + y]);
const HOW = { list: 'the placed monsters&#39; list', script: 'the place&#39;s own code', run: 'met by the TAS' };

/** The level's things: each kind's picture at its anchor (src/objects.ts), a ring on a turned piece. */
function showObjects() {
  const lay = document.getElementById('objLayer');
  if (!lay) return;
  lay.textContent = '';
  if (!OBJECTS || !page || !document.getElementById('objBox').checked) return;
  const z = page.z;
  for (const p of MAPS[page.cur - 1].pieces) {
    if (p.area == null) continue;
    for (const t of OBJECTS.areas[p.area] ?? []) {
      const k = OBJECTS.kinds[t.id];
      if (!k) continue;
      const [kind, set] = t.id.slice(1).split('-');
      const title = `${k.name}${k.note ? ' — ' + k.note : ''} (kind $${kind.toUpperCase()}${set ? ', graphics $' + set.toUpperCase() : ''}, slot ${t.slot}; ${HOW[t.how]}${t.frame ? ', frame ' + t.frame : ''}; x ${t.x} y ${t.y})`;
      let el;
      if (k.picture && !p.turned) {
        el = document.createElement('img');
        el.src = LEVELS + k.picture;
        const [x, y] = onPiece(p, t.x + k.ox, t.y + k.oy);
        Object.assign(el.style, { left: x * z + 'px', top: y * z + 'px', width: k.w * z + 'px', height: k.h * z + 'px' });
      } else {
        el = document.createElement('i');
        el.textContent = kind.toUpperCase();
        const [x, y] = onPiece(p, t.x, t.y - 8);
        const r = Math.max(7, 8 * z);
        Object.assign(el.style, { left: x * z - r + 'px', top: y * z - r + 'px', width: 2 * r + 'px', height: 2 * r + 'px', lineHeight: 2 * r + 'px' });
      }
      el.className = t.how;
      el.title = title;
      lay.append(el);
    }
  }
}
document.getElementById('objBox').onchange = showObjects;
showObjects();
