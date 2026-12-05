// The Terminator's run for the shared maps page (libs/maps-run's run-page.js): the drawing is the kit's
// default adapter (libs/kit/maps/adapter.js, the take packed by libs/kit/maps/take-pack.ts with
// src/place.ts). This file holds only the page's words and the game's own layers — the worked example
// is ~/disassembler/predator/src/play/v2.js (objects from the levels' lists, the sections' names).
import { Apu, mixApu, OutputFilters } from '/libs/nes/node_modules/@xromdev/apu/dist/index.js';
import { mountRunPage } from '/src/maps-run/run-page.js';
import { ppuRun, sectionTicks, fetchJson, SECTION_TICKS_CSS, LEVELS, PUBLIC } from '/libs/kit/maps/adapter.js';

const MAPS = (await fetchJson('maps.json')).levels;
const MARKS = await fetchJson('run-marks.json');
// Marks the take cannot give (it marks only frames on the map): in "Los Angeles, 1984" (record 11) the
// TAS climbs out of a ladder through a wall and the next room's graphics come out garbled (AKheon's
// notes to 1725M); src/check.ts: frames 11 579-11 784 under 1 % of the map, 11 785 on it again.
const NOTES = { 'Los Angeles, 1984': [['glitch: the room garbled', 11579], ['the room drawn again', 11785]] };
if (MARKS?.sections)
  for (const [label, add] of Object.entries(NOTES)) {
    const n = MAPS.find((l) => l.label === label)?.n;
    if (n) MARKS.sections[n] = [...(MARKS.sections[n] ?? []), ...add].sort((a, b) => a[1] - b[1]);
  }
// A section is the record (src/place.ts): records 0-3 are the sewer's floors, bottom up, record 4 the
// ruins over it; records 8-11 Los Angeles' street, the shop (the user's word) and the two floors over
// it; any other level is one record, its mark the run's start there.
const SECTIONS = { 4: 'the ruins', 8: 'the street', 9: 'the shop', 10: 'over the shop', 11: 'the top' };
const tickNames = {
  name: (k) => (typeof k === 'string' ? k : k < 4 ? `sewer ${k + 1}` : (SECTIONS[k] ?? 'start')),
  short: (k) => (typeof k === 'string' ? '!' : k < 4 ? `${k + 1}` : '▸'),
};
// The field: lines 32-239, under the status bar (game.json maps.fieldTop; src/camera.ts).
const run = ppuRun({ top: 32, h: 208 });

const page = mountRunPage({
  title: 'The Terminator',
  spans: MARKS?.spans,
  levelWord: 'level',
  levels: MAPS.map((l) => ({ n: l.n, label: l.label })),
  image: (n) => ({ w: MAPS[n - 1].w, h: MAPS[n - 1].h, pieces: MAPS[n - 1].pieces.map((p) => ({ src: LEVELS + p.src, x: p.x, y: p.y, w: p.w, h: p.h })) }),
  field: run.field,
  zoom: 'fitw',
  run,
  apu: { Apu, mixApu, OutputFilters },
  soundWorklet: PUBLIC ? new URL('maps-run/sound.js', import.meta.url).href : '/src/maps-run/sound.js',
  runName: 'AKheon’s TAS',
  trail: { url: PUBLIC ? 'tas.trail.gz' : LEVELS + 'tas.json', label: 'route', title: 'TAS by AKheon (TASVideos 1725M), played in FCEUX and replayed here frame for frame' },
  runTitle: 'AKheon&#39;s TAS as the game plays it: the camera window shows the game&#39;s field (as the PPU draws it, from our replay of the movie)',
  css: SECTION_TICKS_CSS,
  onPick: () => setTimeout(() => sectionTicks(page, MARKS, tickNames)),
});
sectionTicks(page, MARKS, tickNames);

// A piece darkened while the run is in some other records of its level (maps.json `shade`, src/maps.ts):
// Los Angeles' street while the hero is inside the shop and the floors over it. The record a frame
// is in: the last of the level's sections (run-marks.json, the record's first frame) begun by then.
const shadeStyle = document.createElement('style');
shadeStyle.textContent = '#pieces img { transition: filter .25s }';
document.head.append(shadeStyle);
function shadeAt(f) {
  const level = MAPS[page.cur - 1];
  const imgs = document.getElementById('pieces')?.children ?? [];
  if (!level?.shade?.length) return;
  let rec = -1;
  for (const [k, start] of MARKS?.sections?.[level.n] ?? []) if (typeof k === 'number' && f !== undefined && start <= f) rec = k;
  for (const { piece, during } of level.shade) {
    const img = imgs[piece];
    if (img) img.style.filter = during.includes(rec) ? 'brightness(0.45)' : '';
  }
}
run.onFrame = (f) => shadeAt(f);

// The workshop only (never on xrom, PUBLIC): a button beside the level picker that copies the
// level's name, as the picker shows it.
if (!PUBLIC) {
  const nav = document.getElementById('lvlNav');
  const pick = document.getElementById('lvl');
  if (nav && pick) {
    const copy = document.createElement('button');
    copy.id = 'copyLvl';
    copy.title = copy.ariaLabel = 'Copy the level’s name';
    const icon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>';
    const done = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>';
    copy.innerHTML = icon;
    copy.onclick = async () => {
      const name = pick.options[pick.selectedIndex]?.text ?? '';
      try {
        await navigator.clipboard.writeText(name);
        copy.innerHTML = done;
        copy.title = `Copied: ${name}`;
      } catch {
        copy.title = 'Could not copy';
      }
      setTimeout(() => ((copy.innerHTML = icon), (copy.title = 'Copy the level’s name')), 1200);
    };
    nav.append(copy);
  }
}
