// Alfred Chicken's maps on the shared maps page (libs/maps-run's run-page.js), maps only: both
// TASVideos movies (5767M, 3459M) are BizHawk runs that lose stage 1 in FCEUX and on this NES
// (STATUS §2a), so no run is played over them. The maps are src/maps.ts's pictures in the game's
// order: each stage's own map, then the rooms its doors lead to, the bonus room, two levels no door
// leads to.
import { mountRunPage } from '/src/maps-run/run-page.js';
import { fetchJson, LEVELS } from '/libs/kit/maps/adapter.js';

const MAPS = (await fetchJson('maps.json')).levels;

mountRunPage({
  title: 'Alfred Chicken',
  levelWord: 'stage',
  levels: MAPS.map((l) => ({ n: l.n, label: l.label })),
  image: (n) => ({ w: MAPS[n - 1].w, h: MAPS[n - 1].h, pieces: MAPS[n - 1].pieces.map((p) => ({ src: LEVELS + p.src, x: p.x, y: p.y, w: p.w, h: p.h })) }),
  field: { w: 256, h: 240 },
  zoom: 'fitw',
});
