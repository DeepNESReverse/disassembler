// The Punisher's run for the shared maps page (src/maps-run → libs/maps-run): the bot's play of the
// whole game (src/bot.ts, four Game Genie codes) over the maps. The run is packed by src/take-pack.ts
// from this NES's play of fceux/bot-drain.fm2 (BOSS_DRAIN=8): per frame the page level, the field's place on
// the map, the PPU's control and mask, the field's scroll, the MMC3's CHR banks line by line, the
// sprite memory, the palette and the four nametables, and the sound chip's writes. The field — the
// nametable's top 24 rows, frame lines 0-191, over the status bar — is drawn as the PPU draws it and
// laid on the map.
//
// The page's levels are src/maps.ts's in the game's order.
import { NES_RGB } from '/libs/nes/src/palette.ts';
import { Apu, mixApu, OutputFilters } from '/libs/nes/node_modules/@xromdev/apu/dist/index.js';
import { mountRunPage, iconToggle } from '/src/maps-run/run-page.js';
import { unpackTake } from '/src/maps-run/take-codec.js';
import { litOf, shownOf } from '/src/maps-run/shown.js';

const W = 256, TOP = 0, H = 192;
const BANKS = 16, OAM = 96, PAL = 352, NT = 384, MAP = 88, SCROLL = 4480;
const PUBLIC = !!window.CART_PACK;
const LEVELS = PUBLIC ? '' : '/levels/';
/** The page's levels (src/maps.ts → maps.json). */
const MAPS = (await (await fetch(LEVELS + 'maps.json')).json()).levels;
/** The stages' lists (src/objects-layer.ts): each entry's object where it is put, its picture, and the frame the run sent it. */
const OBJECTS = (await (await fetch(LEVELS + 'objects.json')).json()).pages;

let image, px;
const bgOpaque = new Uint8Array(W * H);
let chr, data, frames, size, offsets, keys, state;

async function gunzip(url) {
  const res = await fetch(url);
  return new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

const rgb = (i) => { const c = NES_RGB[i & 0x3f]; return 0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff); };
const pal = (i) => state[PAL + ((i & 0x13) === 0x10 ? i & 0x0f : i)];
const i16 = (lo, hi) => ((hi << 8) | lo) << 16 >> 16;
/** Drawing a cutscene: the frame off the map drawn as the game shows it. */
let scening = false;
/** The bank run a frame line is drawn with (its first byte: the run's first line). */
const runOf = (line) => {
  let r = 0;
  for (let k = 1; k < state[12]; k++) if (state[BANKS + 9 * k] <= line) r = k;
  return BANKS + 9 * r + 1;
};
/** The field's scroll on a frame line, from the runs of src/take-pack.ts: [x, y at line 0]. The
 *  field has one band. */
const scrollOf = (line) => {
  let b = SCROLL + 1;
  for (let k = 1; k < state[SCROLL]; k++) if (state[SCROLL + 1 + 5 * k] <= line) b = SCROLL + 1 + 5 * k;
  return [state[b + 1] | (state[b + 2] << 8), state[b + 3] | (state[b + 4] << 8)];
};
/** A CHR byte at PPU address `a` through the banks of the run at `bank`. */
const chrAt = (bank, a) => chr[state[bank + (a >> 10)] * 0x400 + (a & 0x3ff)];

const run = {
  async load() {
    chr = PUBLIC ? await gunzip(window.CART_PACK) : new Uint8Array(await (await fetch('/chr')).arrayBuffer());
    data = PUBLIC ? unpackTake(await gunzip('take.pack.gz')) : await gunzip(LEVELS + 'take.bin.gz');
    frames = (data[4] | (data[5] << 8) | (data[6] << 16) | (data[7] * 0x1000000)) + 1;
    size = data[8] | (data[9] << 8);
    state = new Uint8Array(size);
    offsets = new Uint32Array(frames);
    keys = [];
    const s = new Uint8Array(size);
    const level = new Uint8Array(frames);
    const flag = new Uint8Array(frames), lit = new Uint8Array(frames);
    let o = 10;
    for (let f = 0; f < frames; f++) {
      offsets[f] = o;
      const count = data[o] | (data[o + 1] << 8);
      o += 2;
      for (let k = 0; k < count; k++, o += 3) s[data[o] | (data[o + 1] << 8)] = data[o + 2];
      o += 2 + 2 * (data[o] | (data[o + 1] << 8));
      if (f % 600 === 0) keys.push(s.slice());
      level[f] = s[0];
      // The take's field flag, and the picture lit (PPUMASK's background bit, a background colour not
      // black): shown.js makes the page's 1 / 2 / 0 of them below.
      flag[f] = s[1] ? 1 : 0;
      lit[f] = litOf(s[7], s.subarray(PAL, PAL + 16));
    }
    // The run cut where the level shown changes: a room through a door lies inside its stage's
    // frames, so the stage is two spans, before the door and after it, with the room's between (a
    // level may have several spans). The frames inside a span without the field (a fade, a door's
    // dark) and the screens between levels are shown's below (played on while lit, else cut or
    // played as cutscenes).
    const spans = [];
    for (let f = 1; f < frames; f++) {
      if (!flag[f] || !lit[f] || !level[f]) continue;
      const cur = spans[spans.length - 1];
      if (cur && cur[0] === level[f]) cur[2] = f;
      else spans.push([level[f], f, f]);
    }
    // Shown (shown.js): 1 the field on the map; 2 the game lit but off the map inside a span, after its
    // first field frame — never cut, drawn by scene; 0 dark, or before a span's first field frame —
    // the page cuts those with its cutscenes switch off.
    const shown = shownOf({ frames, spans, flag, lit });
    return { frames, spans, shown };
  },
  seek(f) {
    const k = Math.floor(f / 600);
    state.set(keys[k]);
    for (let g = k * 600 + 1; g <= f; g++) run.apply(g);
  },
  apply(f) {
    let p = offsets[f];
    const count = data[p] | (data[p + 1] << 8);
    p += 2;
    for (let k = 0; k < count; k++, p += 3) state[data[p] | (data[p + 1] << 8)] = data[p + 2];
  },
  last: { x: 0, y: 0 },
  draw(f, ctx) {
    if (!image) { image = ctx.createImageData(W, H); px = new Uint32Array(image.data.buffer); }
    // Off the map (a fade, the screen between levels) the window keeps its place, dark — unless it is
    // drawn as a cutscene (scene below): then the game's own screen, from its line 0.
    if (!state[1] && !scening) {
      px.fill(0xff000000);
      ctx.putImageData(image, 0, 0);
      return run.last;
    }
    const ctrl = state[6], mask = state[7];
    const backdrop = rgb(pal(0));
    const bgTable = (ctrl & 0x10) << 8;
    for (let y = 0; y < H; y++) {
      const line = TOP + y;
      const bank = runOf(line);
      const [planeX, planeY] = scrollOf(line);
      const py = (planeY + line) % 480, row = (py % 240) >> 3, fy = py & 7, top = py >= 240 ? 2 : 0;
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        // The left 8 columns the game hides (PPUMASK bit 1 clear) are left clear, the map showing through.
        if (x < 8 && !(mask & 0x02)) { px[i] = 0; bgOpaque[i] = 0; continue; }
        if (!(mask & 0x08)) { px[i] = backdrop; bgOpaque[i] = 0; continue; }
        const pxl = (planeX + x) & 511, cx = (pxl & 255) >> 3, base = NT + (top | (pxl >> 8)) * 0x400;
        const tile = state[base + row * 32 + cx];
        const attr = state[base + 0x3c0 + (row >> 2) * 8 + (cx >> 2)];
        const p = (attr >> (((row & 2) << 1) | (cx & 2))) & 3;
        const a = bgTable + tile * 16 + fy, b = 7 - (pxl & 7);
        const c = ((chrAt(bank, a) >> b) & 1) | (((chrAt(bank, a + 8) >> b) & 1) << 1);
        bgOpaque[i] = c ? 1 : 0;
        px[i] = c ? rgb(pal(p * 4 + c)) : backdrop;
      }
    }
    // Sprites from the sprite memory: the first eight on a line, earlier ones over later ones.
    if (mask & 0x10) {
      const tall = (ctrl & 0x20) !== 0, height = tall ? 16 : 8;
      for (let y = 0; y < H; y++) {
        const line = TOP + y;
        const bank = runOf(line);
        const found = [];
        for (let k = 0; k < 64 && found.length < 8; k++) {
          const r = line - (state[OAM + k * 4] + 1);
          if (r >= 0 && r < height) found.push(k);
        }
        for (let m = found.length - 1; m >= 0; m--) {
          const k = found[m], tile = state[OAM + k * 4 + 1], attr = state[OAM + k * 4 + 2], sx = state[OAM + k * 4 + 3];
          let r = line - (state[OAM + k * 4] + 1);
          if (attr & 0x80) r = height - 1 - r;
          let base;
          if (tall) { base = ((tile & 1) << 12) | ((tile & 0xfe) << 4); if (r >= 8) { base += 16; r -= 8; } }
          else base = ((ctrl & 0x08) << 9) | (tile << 4);
          const lo = chrAt(bank, base + r), hi = chrAt(bank, base + r + 8);
          for (let j = 0; j < 8; j++) {
            const x = sx + j;
            if (x > 255 || (x < 8 && !(mask & 0x04))) continue;
            const bit = attr & 0x40 ? j : 7 - j;
            const c = ((lo >> bit) & 1) | (((hi >> bit) & 1) << 1);
            if (!c || (attr & 0x20 && bgOpaque[y * W + x])) continue;
            px[y * W + x] = rgb(pal(16 + (attr & 3) * 4 + c));
          }
        }
      }
    }
    ctx.putImageData(image, 0, 0);
    // Where the field lies on the level's map: the camera (src/take-pack.ts); a cutscene's place is
    // the page's.
    if (!state[1]) return run.last;
    run.last = { x: i16(state[MAP], state[MAP + 1]), y: i16(state[MAP + 2], state[MAP + 3]) };
    return run.last;
  },
  /** A frame off the map (the title, the screens between stages, a fade): the game's own screen. */
  scene(f, ctx) {
    scening = true;
    run.draw(f, ctx);
    scening = false;
    return true;
  },
  writesOf(f, each) {
    let p = offsets[f];
    p += 2 + 3 * (data[p] | (data[p + 1] << 8));
    const count = data[p] | (data[p + 1] << 8);
    p += 2;
    for (let i = 0; i < count; i++, p += 2) each(0x4000 + (data[p] & 0x3f), data[p + 1], data[p] & 0xc0);
  },
};

let page = null;
page = mountRunPage({
  title: 'The Punisher',
  levelWord: 'stage',
  levels: MAPS.map((l) => ({ n: l.n, label: l.label })),
  image: (n) => LEVELS + MAPS[n - 1].src,
  field: { w: W, h: H },
  zoom: 'fith',
  run,
  apu: { Apu, mixApu, OutputFilters },
  soundWorklet: PUBLIC ? new URL('maps-run/sound.js', import.meta.url).href : '/src/maps-run/sound.js',
  runName: 'the bot’s run',
  trail: { url: PUBLIC ? 'tas.trail.gz' : LEVELS + 'tas.json', label: 'route', title: 'The bot&#39;s play of the whole game (immortal, endless special weapon), on the headless NES: where the Punisher walks' },
  runTitle: 'The bot&#39;s run as the game plays it: the camera window shows the game&#39;s frame (the field above the status bar as the PPU draws it)',
  soundTitle: 'The run&#39;s music and sound effects: the game&#39;s sound-chip writes, played through @xromdev/apu. At ×1 only',
  musicTitle: 'The songs: the driver&#39;s writes for its four song slots',
  effectsTitle: 'The sound effects: the driver&#39;s two effect slots, the guns&#39; samples and the noise bursts',
  css: '.osp{position:absolute;image-rendering:pixelated;pointer-events:auto}.osp.hid{outline:2px dashed #ffcf3a;outline-offset:1px}.osp.gen{outline:2px solid #ff6b6b;outline-offset:1px}',
  layersBelow: '<div id="objLayer"></div>',
  headerHtml: iconToggle({ id: 'objBox', icon: `<img src="${LEVELS}kinds/0f-00.png" alt="">`, label: 'objects', colour: '#ffcf3a', count: 'objN', checked: true, title: 'The stage&#39;s list: every object it sends, where it puts it, as the game draws it (a dashed box: hidden, found by a shot at its place; a red box: a generator that sends several, its first one shown)' }),
  onPick: () => showObjects(),
  onZoom: () => showObjects(),
  onMouse: (x, y) => {
    document.getElementById('pos').textContent = `x ${x} y ${y}`;
  },
});

/** The page level's list on its map, each object as the game draws it. */
function showObjects() {
  const lay = document.getElementById('objLayer');
  if (!lay || !page) return;
  const list = (OBJECTS[page.cur] ?? []).filter((o) => o.img);
  document.getElementById('objN').textContent = `(${list.length})`;
  if (!document.getElementById('objBox').checked) return void (lay.innerHTML = '');
  const z = page.z;
  lay.innerHTML = list
    .map((o) => {
      const what = `${o.id}${o.generator !== undefined ? ` — generator $${o.generator.toString(16).toUpperCase()}, ${o.makes} objects` : ''}${o.hidden ? ' — hidden: a shot at its place finds it' : ''}`;
      const title = `${what}: x ${o.x}, y ${o.y}${o.frame !== null ? `, sent on frame ${o.frame}` : ', not sent in the run'}`;
      return `<img class="osp${o.hidden ? ' hid' : ''}${o.generator !== undefined ? ' gen' : ''}" src="${LEVELS}${o.img}" alt="" title="${title}" style="left:${o.left * z}px;top:${o.top * z}px;width:${o.w * z}px;height:${o.h * z}px">`;
    })
    .join('');
}
document.getElementById('objBox').onchange = showObjects;
showObjects();
