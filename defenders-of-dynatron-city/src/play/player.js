// Defenders of Dynatron City's run for the shared maps page (libs/maps-run's run-page.js): the drawing is the kit's
// default adapter (libs/kit/maps/adapter.js, the take packed by libs/kit/maps/take-pack.ts with
// src/place.ts). This file holds only the page's words and the game's own layers — the worked example
// is ~/disassembler/predator/src/play/v2.js (objects from the levels' lists, the sections' names).
import { Apu, mixApu, OutputFilters } from '/libs/nes/node_modules/@xromdev/apu/dist/index.js';
import { mountRunPage } from '/src/maps-run/run-page.js';
import { ppuRun, sectionTicks, fetchJson, SECTION_TICKS_CSS, LEVELS, PUBLIC } from '/libs/kit/maps/adapter.js';

const MAPS = (await fetchJson('maps.json')).levels;
const MARKS = await fetchJson('run-marks.json');
// The field: the lines under the status bar (game.json maps.fieldTop) — change both numbers.
// The field is 24 rows (192 lines); the status bar under it is a raster split at line 190 (STATUS §4).
const run = ppuRun({ top: 0, h: 192 });

const page = mountRunPage({
  title: 'Defenders of Dynatron City',
  spans: MARKS?.spans,
  levelWord: 'street',
  levels: MAPS.map((l) => ({ n: l.n, label: l.label })),
  image: (n) => ({ w: MAPS[n - 1].w, h: MAPS[n - 1].h, pieces: MAPS[n - 1].pieces.map((p) => ({ src: LEVELS + p.src, x: p.x, y: p.y, w: p.w, h: p.h })) }),
  field: run.field,
  zoom: 'fitw',
  run,
  apu: { Apu, mixApu, OutputFilters },
  soundWorklet: PUBLIC ? new URL('maps-run/sound.js', import.meta.url).href : '/src/maps-run/sound.js',
  runName: 'the TAS',
  trail: { url: PUBLIC ? 'tas.trail.gz' : LEVELS + 'tas.json', label: 'route', title: "ShesChardcore's TAS (TASVideos 5035M), played in FCEUX and replayed here frame for frame" },
  css: SECTION_TICKS_CSS,
  onPick: () => setTimeout(() => sectionTicks(page, MARKS)),
});
sectionTicks(page, MARKS);
