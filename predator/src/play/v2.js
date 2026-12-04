// Predator's run for the shared maps page — the /game-v2 form of src/play/player.js: the drawing is
// the kit's default adapter (libs/kit/maps/adapter.js: the take packed by libs/kit/maps/take-pack.ts
// with src/place.ts), this file only the page's words and Predator's own layers (the objects from
// the stages' columns, the sections' names, the way out). The field: lines 32-239, under the status
// bar. The page's levels are src/maps.ts's: one per stage, named as the stage's card names it.
import { Apu, mixApu, OutputFilters } from '/libs/nes/node_modules/@xromdev/apu/dist/index.js';
import { mountRunPage, iconToggle } from '/src/maps-run/run-page.js';
import { ppuRun, sectionTicks, fetchJson, SECTION_TICKS_CSS, LEVELS, PUBLIC } from '/libs/kit/maps/adapter.js';

const MAPS = (await fetchJson('maps.json')).levels;
const OBJECTS = await fetchJson('objects.json');
const MARKS = await fetchJson('run-marks.json');
const run = ppuRun({ top: 32, h: 208 });

let page = null;

page = mountRunPage({
  title: 'Predator',
  spans: MARKS?.spans,
  levelWord: 'stage',
  levels: MAPS.map((l) => ({ n: l.n, label: l.label })),
  image: (n) => ({ w: MAPS[n - 1].w, h: MAPS[n - 1].h, pieces: MAPS[n - 1].pieces.map((p) => ({ src: LEVELS + p.src, x: p.x, y: p.y, w: p.w, h: p.h })) }),
  field: run.field,
  zoom: 'fitw',
  run,
  apu: { Apu, mixApu, OutputFilters },
  soundWorklet: PUBLIC ? new URL('maps-run/sound.js', import.meta.url).href : '/src/maps-run/sound.js',
  runName: 'Tompa’s TAS',
  trail: { url: PUBLIC ? 'tas.trail.gz' : LEVELS + 'tas.json', label: 'route', title: 'TAS by Tompa (TASVideos 6861M), played in FCEUX and replayed here frame for frame: Dutch&#39;s way' },
  runTitle: 'Tompa&#39;s TAS as the game plays it: the camera window shows the game&#39;s field (as the PPU draws it, from our replay of the movie)',
  soundTitle: 'The run&#39;s music and sound effects: the game&#39;s sound-chip writes, played through @xromdev/apu. At ×1 only',
  musicTitle: 'The songs and the effects together: the run&#39;s sound-chip writes are not told apart yet',
  effectsTitle: 'The songs and the effects together: the run&#39;s sound-chip writes are not told apart yet',
  css: SECTION_TICKS_CSS + '#objLayer{position:absolute;left:0;top:0;pointer-events:none}#objLayer img,#objLayer i{position:absolute;image-rendering:pixelated;pointer-events:auto}#objLayer img{filter:drop-shadow(0 0 1px #000) drop-shadow(0 0 2px #f2b36b)}#objLayer img.item{filter:drop-shadow(0 0 1px #000) drop-shadow(0 0 3px #7cf27c)}#objLayer i{border:1px dashed #f2b36b;color:#f2b36b;font:600 9px/1 system-ui;font-style:normal;padding:1px}.pcap{position:absolute;color:#cfd4de;font:600 13px system-ui;background:#000a;padding:1px 6px;border-radius:4px;pointer-events:none;white-space:nowrap}',
  layersAbove: '<div id="objLayer"></div><div id="capLayer"></div>',
  headerHtml: iconToggle({
    id: 'objBox',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="8" cy="8" r="3.5"/><circle cx="16" cy="16" r="3.5"/><path d="M14 5h6M17 2v6"/></svg>',
    label: 'objects',
    colour: '#f2b36b',
    checked: true,
    title: 'What stands in the stage, from its column records: the enemies where each first appears and the item boxes (weapons PUNCH, MC.GUN, PINE, LASER; a life; LIFE + 1; LIFE full), each as the game draws it. Hover one for its name',
  }) + iconToggle({
    id: 'capBox',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 7h16M4 12h10M4 17h13"/></svg>',
    label: 'sections',
    colour: '#cfd4de',
    checked: true,
    title: 'A stage&#39;s sections: floors one under another, glued where the game joins them (falling out of one is coming into the next), and where the stage leads',
  }),
  onPick: () => (showLayers(), showObjects(), setTimeout(ticks)),
  onZoom: () => (showLayers(), showObjects()),
  onMouse: (x, y) => {
    document.getElementById('pos').textContent = `x ${x} y ${y}`;
  },
});

/** The sections' names and the way out, scaled to the zoom. */
function showLayers() {
  if (!page) return;
  const z = page.z;
  const lv = MAPS[page.cur - 1];
  const cap = document.getElementById('capLayer');
  if (!document.getElementById('capBox').checked) return void (cap.innerHTML = '');
  const many = lv.tops.length > 1;
  const names = lv.tops.map((t, k) => (many ? `<div class="pcap" style="left:4px;top:${t * z + 4}px">section ${k + 1}</div>` : '')).join('');
  const out = `<div class="pcap" style="left:${lv.w * z - 4}px;transform:translateX(-100%);top:${lv.h * z + 4}px">on to ${lv.next.join(' or ')}</div>`;
  cap.innerHTML = names + out;
}
document.getElementById('capBox').onchange = showLayers;

/** The stage's objects and item boxes, each kind's picture where its column puts it (src/objects.ts). */
function showObjects() {
  if (!page) return;
  const lay = document.getElementById('objLayer');
  lay.textContent = '';
  if (!OBJECTS || !document.getElementById('objBox').checked) return;
  const z = page.z;
  for (const t of OBJECTS.levels[page.cur] ?? []) {
    const k = OBJECTS.kinds[t.id];
    const title = `${k.name}${k.note ? ' — ' + k.note : ''} (${t.id[0] === 'o' ? 'object' : 'item box'} $${t.id.slice(1).toUpperCase()}, x ${t.x} y ${t.y})`;
    let el;
    if (k.picture) {
      el = document.createElement('img');
      el.src = LEVELS + k.picture;
      Object.assign(el.style, { width: k.w * z + 'px', height: k.h * z + 'px' });
      if (t.id[0] === 'i') el.className = 'item';
    } else {
      el = document.createElement('i');
      el.textContent = t.id.slice(1).toUpperCase();
      Object.assign(el.style, { width: 16 * z + 'px', height: 16 * z + 'px' });
    }
    el.title = title;
    Object.assign(el.style, { left: t.x * z + 'px', top: t.y * z + 'px' });
    lay.append(el);
  }
}
document.getElementById('objBox').onchange = showObjects;
showObjects();
showLayers();

// The sections on the run's slider (the kit's sectionTicks: a mark where the run first enters each
// floor of a stage, its name under it, clickable).
const ticks = () => sectionTicks(page, MARKS);
ticks();
