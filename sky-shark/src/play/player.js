// Sky Shark's maps on the shared maps page (libs/maps-run's run-page.js), maps only: no TAS of the
// game exists, so no run is played over them. The five stages are src/maps.ts's pictures (one
// vertical map read by the camera, STATUS §4), the far end on top, each stage's landing runway the
// next one's take-off (the joins belong to both).
import { mountRunPage } from '/src/maps-run/run-page.js';
import { fetchJson, LEVELS } from '/libs/kit/maps/adapter.js';

const MAPS = (await fetchJson('maps.json')).levels;

mountRunPage({
  title: 'Sky Shark',
  levelWord: 'stage',
  levels: MAPS.map((l) => ({ n: l.n, label: l.label })),
  image: (n) => ({ w: MAPS[n - 1].w, h: MAPS[n - 1].h, pieces: MAPS[n - 1].pieces.map((p) => ({ src: LEVELS + p.src, x: p.x, y: p.y, w: p.w, h: p.h })) }),
  field: { w: 256, h: 194 },
  zoom: 'fitw',
});
