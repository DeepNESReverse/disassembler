// Demon Sword's maps on the shared maps page (libs/maps-run's run-page.js), maps only: the TASVideos
// movie (6782M) is a BizHawk run whose RNG (`$41`, spun until the NMI) parts from FCEUX and this NES
// in stage 1-1 (STATUS §2-§3, the run is in STATUS's debt). The maps are src/maps.ts's pictures in
// the game's order: the stages' maps (`$57` 0-6), then the three rooms (`$57` 7-9).
import { mountRunPage } from '/src/maps-run/run-page.js';
import { fetchJson, LEVELS } from '/libs/kit/maps/adapter.js';

const MAPS = (await fetchJson('maps.json')).levels;

mountRunPage({
  title: 'Demon Sword',
  levelWord: 'stage',
  levels: MAPS.map((l) => ({ n: l.n, label: l.label })),
  image: (n) => ({ w: MAPS[n - 1].w, h: MAPS[n - 1].h, pieces: MAPS[n - 1].pieces.map((p) => ({ src: LEVELS + p.src, x: p.x, y: p.y, w: p.w, h: p.h })) }),
  field: { w: 256, h: 240 },
  zoom: 'fitw',
});
