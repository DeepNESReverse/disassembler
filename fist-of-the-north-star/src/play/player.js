// Fist of the North Star's run for the shared maps page (libs/maps-run's run-page.js): the drawing is the kit's
// default adapter (libs/kit/maps/adapter.js, the take packed by libs/kit/maps/take-pack.ts with
// src/place.ts). This file holds only the page's words and the game's own layers — the worked example
// is ~/disassembler/predator/src/play/v2.js (objects from the levels' lists, the sections' names).
import { Apu, mixApu, OutputFilters } from '/libs/nes/node_modules/@xromdev/apu/dist/index.js';
import { mountRunPage } from '/src/maps-run/run-page.js';
import { ppuRun, sectionTicks, fetchJson, SECTION_TICKS_CSS, LEVELS, PUBLIC } from '/libs/kit/maps/adapter.js';

const MAPS = (await fetchJson('maps.json')).levels;
const MARKS = await fetchJson('run-marks.json');
// The field: the lines under the status bar (game.json maps.fieldTop) — change both numbers.
const run = ppuRun({ top: 48, h: 192 }); // the field: lines 48-239, under the status bar (STATUS §4)

const page = mountRunPage({
  title: 'Fist of the North Star',
  spans: MARKS?.spans,
  levelWord: 'level',
  levels: MAPS.map((l) => ({ n: l.n, label: l.label })),
  image: (n) => ({ w: MAPS[n - 1].w, h: MAPS[n - 1].h, pieces: MAPS[n - 1].pieces.map((p) => ({ src: LEVELS + p.src, x: p.x, y: p.y, w: p.w, h: p.h })) }),
  field: run.field,
  zoom: 'fitw',
  run,
  apu: { Apu, mixApu, OutputFilters },
  soundWorklet: PUBLIC ? new URL('maps-run/sound.js', import.meta.url).href : '/src/maps-run/sound.js',
  runName: 'the TAS',
  trail: { url: PUBLIC ? 'tas.trail.gz' : LEVELS + 'tas.json', label: 'route', title: 'TAS by Alyosha & Kaylee (TASVideos 2873M), played in FCEUX and replayed here frame for frame' },
  css: SECTION_TICKS_CSS,
  onPick: () => setTimeout(() => sectionTicks(page, MARKS, tickNames)),
});
// A stage laid out floor over floor (src/layout.ts): its sections' names on the slider's marks.
const tickNames = {
  word: 'section',
  name: (k) => MAPS[page.cur - 1]?.sections?.[k] ?? `section ${k + 1}`,
  short: (k) => { const s = MAPS[page.cur - 1]?.sections?.[k]; return s ? (s.startsWith('room') ? `R${s.slice(5)}` : s === 'ground floor' ? 'G' : s[0]) : `${k + 1}`; },
};
sectionTicks(page, MARKS, tickNames);
