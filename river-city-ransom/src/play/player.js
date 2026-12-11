// River City Ransom's run for the shared maps page (src/maps-run → libs/maps-run): willbobsled's TAS
// over the world map. The run is packed by src/take-pack.ts from this NES's replay of the movie (in
// step with FCEUX, STATUS §3): per frame the frame's place on the map, the PPU's control and mask, the
// scroll by lines, the CHR banks line by line, the sprite memory, the palette and the four nametables,
// and the sound chip's writes. The whole frame is drawn as the PPU draws it — the HUD (lines 0-31),
// the field (32-191) laid on the map, and the status bar under it with what people say (192-239).
//
// The page's one level is src/maps.ts's world map: every area of the town, row after row.
import { Apu, mixApu, OutputFilters } from '/libs/nes/node_modules/@xromdev/apu/dist/index.js';
import { mountRunPage, iconToggle } from '/src/maps-run/run-page.js';
import { run, W, H, LEVELS, MAPS, PUBLIC } from '/src/play/run.js';

let page = null;

page = mountRunPage({
  title: 'River City Ransom',
  levelWord: 'map',
  levels: MAPS.map((l) => ({ n: l.n, label: l.label })),
  image: (n) => LEVELS + MAPS[n - 1].src,
  field: { w: W, h: H },
  zoom: 'fitw',
  run,
  apu: { Apu, mixApu, OutputFilters },
  soundWorklet: PUBLIC ? new URL('maps-run/sound.js', import.meta.url).href : '/src/maps-run/sound.js',
  runName: 'willbobsled\u2019s TAS',
  trail: { url: PUBLIC ? 'tas.trail.gz' : LEVELS + 'tas.json', label: 'route', title: 'TAS by willbobsled (TASVideos 4344M), played in FCEUX and replayed here frame for frame: Ryan&#39;s way' },
  runTitle: 'willbobsled&#39;s TAS as the game plays it: the camera window shows the game&#39;s frame (as the PPU draws it, from our replay of the movie)',
  soundTitle: 'The run&#39;s music and sound effects: the game&#39;s sound-chip writes, played through @xromdev/apu. At ×1 only',
  musicTitle: 'The songs and the effects together: the run&#39;s sound-chip writes are not told apart yet',
  effectsTitle: 'The songs and the effects together: the run&#39;s sound-chip writes are not told apart yet',
  onMouse: (x, y) => {
    document.getElementById('pos').textContent = `x ${x} y ${y}`;
  },
});
