// Chip 'n Dale Rescue Rangers 2's run for the shared maps page (src/maps-run → libs/maps-run):
// feos's TAS over the stage maps. The run is packed by src/take-pack.ts from this NES's replay of the
// movie (in step with FCEUX, STATUS §3): per frame the page level, the frame's place on the map, the
// PPU's control and mask, the scroll by lines, the CHR banks line by line, the sprite memory, the
// palette and the four nametables, and the sound chip's writes. The whole frame (240 lines: the game
// has no status bar) is drawn as the PPU draws it and laid on the map.
//
// The page's levels are the nine stages: as the cartridge lays out each stage's grid of screens
// (src/maps.ts), or joined as a player walks the stage — its parts one after another (src/compose.ts).
import { NES_RGB } from '/libs/nes/src/palette.ts';
import { Apu, mixApu, OutputFilters } from '/libs/nes/node_modules/@xromdev/apu/dist/index.js';
import { mountRunPage, iconToggle } from '/src/maps-run/run-page.js';
import { unpackTake } from '/src/maps-run/take-codec.js';
import { litOf, shownOf } from '/src/maps-run/shown.js';

const W = 256, TOP = 0, H = 240;
const BANKS = 16, OAM = 96, PAL = 352, NT = 384, MAP = 88, JOINED = 92, JOINED_LEVEL = 14, SCROLL = 4480;
const PUBLIC = !!window.CART_PACK;
const LEVELS = PUBLIC ? '' : '/levels/';
/** The page's levels (src/maps.ts → maps.json). */
const MAPS = (await (await fetch(LEVELS + 'maps.json')).json()).levels;
/** The things to pick up the stages' lists place (src/items.ts): where each lies, when the run takes it. */
const ITEMS = (await (await fetch(LEVELS + 'items.json')).json()).items;
/**
 * The stages as the cartridge lays out their grids, or joined as a player walks them (src/compose.ts:
 * each part beside the screen the one before was left from) — the page's switch, joined when it
 * opens. The frame's level and place, the route and the items have both (src/take-pack.ts,
 * src/items.ts). A frame's level differs between the two (the crane's fight lies on stage 1's grid
 * but in stage 8), so the switch loads the page anew on the frame it stood at.
 */
let joinedOn = true;
try { joinedOn = localStorage.getItem('cnd2-joined') !== '0'; } catch {}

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
/** The bank run a frame line is drawn with (its first byte: the run's first line). */
const runOf = (line) => {
  let r = 0;
  for (let k = 1; k < state[12]; k++) if (state[BANKS + 9 * k] <= line) r = k;
  return BANKS + 9 * r + 1;
};
/** The field's scroll on a frame line, from the runs of src/take-pack.ts: [x, y at line 0]. The
 *  street's field wraps (its rows count on mod 192: two runs); the scenes with a band of their own
 *  scroll have more. */
const scrollOf = (line) => {
  let b = SCROLL + 1;
  for (let k = 1; k < state[SCROLL]; k++) if (state[SCROLL + 1 + 5 * k] <= line) b = SCROLL + 1 + 5 * k;
  return [state[b + 1] | (state[b + 2] << 8), state[b + 3] | (state[b + 4] << 8)];
};
/** A CHR byte at PPU address `a` through the banks of the run at `bank`. */
const chrAt = (bank, a) => chr[state[bank + (a >> 10)] * 0x400 + (a & 0x3ff)];

/** Drawing a cutscene: the frame off the map drawn as the game shows it. */
let scening = false;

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
      level[f] = joinedOn ? s[JOINED_LEVEL] : s[0];
      // The field on the map (the take's flag) and the picture lit (PPUMASK's background bit, a
      // background colour not black): the page's shown below (shown.js).
      flag[f] = s[1];
      lit[f] = litOf(s[7], s.subarray(PAL, PAL + 16));
    }
    // A level is played in stretches: from a frame its field is on the map to the last before
    // another level's field — a span each (the page plays them in the run's order, a level opening
    // on its first). The screens between lie outside, before the next span. Stage 1's grid holds
    // the boss rooms of stages 8 and 9 (frames 36 330-38 645, 41 294-41 725): each a span of stage
    // 1's map between stage 8's and stage 9's, as the run goes.
    const spans = [];
    for (let f = 1; f < frames; f++) {
      if (!(flag[f] && lit[f]) || !level[f]) continue;
      const end = spans[spans.length - 1];
      if (end && end[0] === level[f]) end[2] = f;
      else spans.push([level[f], f, f]);
    }
    // Shown (shown.js): 1 the field on the map, 2 the game playing off it inside a span (never cut,
    // drawn by scene), 0 dark, between the spans or before a span's first field frame.
    return { frames, spans, shown: shownOf({ frames, spans, flag, lit }) };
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
    // Off the map (a fade, the screen between scenes) the window keeps its place, dark — unless it
    // is drawn as a cutscene (scene below): then the game's own screen.
    if (!state[1] && !scening) {
      px.fill(0xff000000);
      ctx.putImageData(image, 0, 0);
      return run.last;
    }
    const ctrl = state[6], mask = state[7];
    const backdrop = rgb(pal(0));
    const bgTable = (ctrl & 0x10) << 8;
    // The lines above the field's first (state[13], 0 here: the game has no status bar).
    const first = state[13] || TOP;
    for (let y = 0; y < H; y++) {
      const line = TOP + y;
      if (line < first) { px.fill(0, y * W, (y + 1) * W); bgOpaque.fill(0, y * W, (y + 1) * W); continue; }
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
        if (line < first) continue;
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
    // Where the field lies on the scene's map: the camera (src/take-pack.ts); a cutscene's place is
    // the page's.
    if (!state[1]) return run.last;
    const at = joinedOn ? JOINED : MAP;
    run.last = { x: i16(state[at], state[at + 1]), y: i16(state[at + 2], state[at + 3]) };
    return run.last;
  },
  /** A frame off the map (the title, the screens between scenes, a fade): the game's own screen. */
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
  title: 'Chip \u2019n Dale Rescue Rangers 2',
  levelWord: 'stage',
  levels: MAPS.map((l) => ({ n: l.n, label: l.label })),
  image: (n) => LEVELS + (joinedOn ? MAPS[n - 1].joined.src : MAPS[n - 1].src),
  field: { w: W, h: H },
  zoom: 'fith',
  run,
  apu: { Apu, mixApu, OutputFilters },
  soundWorklet: PUBLIC ? new URL('maps-run/sound.js', import.meta.url).href : '/src/maps-run/sound.js',
  runName: 'feos\u2019s TAS',
  trail: { url: PUBLIC ? (joinedOn ? 'tas-joined.trail.gz' : 'tas.trail.gz') : LEVELS + (joinedOn ? 'tas-joined.json' : 'tas.json'), label: 'route', title: 'TAS by feos (TASVideos 2044M), played in FCEUX and replayed here frame for frame: Chip&#39;s way' },
  runTitle: 'feos&#39;s TAS as the game plays it: the camera window shows the game&#39;s frame (as the PPU draws it, from our replay of the movie)',
  soundTitle: 'The run&#39;s music and sound effects: the game&#39;s sound-chip writes, played through @xromdev/apu. At ×1 only',
  musicTitle: 'The songs and the effects together: the run&#39;s sound-chip writes are not told apart yet',
  effectsTitle: 'The songs and the effects together: the run&#39;s sound-chip writes are not told apart yet',
  css: '.isp{position:absolute;image-rendering:pixelated;pointer-events:none}.isp.glow{filter:drop-shadow(0 0 2px #ffcf3a) drop-shadow(0 0 4px #ffcf3a)}.item{position:absolute;border:3px solid #ffcf3a;border-radius:50%;box-shadow:0 0 0 3px #0008,0 0 14px #ffcf3a;pointer-events:none}.item b{position:absolute;left:50%;top:-22px;transform:translateX(-50%);background:#ffcf3a;color:#000;font:bold 12px system-ui;padding:0 5px;border-radius:3px}.item.off{border-style:dashed;opacity:.8}.pcap{position:absolute;color:#cfd4de;font:600 13px system-ui;background:#000a;padding:1px 6px;border-radius:4px;pointer-events:none;white-space:nowrap}#passLayer svg{position:absolute;left:0;top:0;overflow:visible;pointer-events:none}#passLayer .ln{fill:none;stroke:#3ad1ff;stroke-width:2.5;vector-effect:non-scaling-stroke;opacity:.9}#passLayer .ln.other{stroke:#ff9d3a;stroke-width:2;stroke-dasharray:6 5;opacity:.85}#passLayer .lnb{fill:none;stroke:#000;stroke-width:5;vector-effect:non-scaling-stroke;opacity:.5}#passLayer .door{fill:#3ad1ff33;stroke:#3ad1ff;stroke-width:2.5;vector-effect:non-scaling-stroke}#passLayer .door.other{stroke:#ff9d3a;fill:#ff9d3a33}#passLayer .out{fill:#ffcf3a;stroke:#000;stroke-width:1.5;vector-effect:non-scaling-stroke}#passLayer .num{font:bold 13px system-ui;fill:#fff;paint-order:stroke;stroke:#000;stroke-width:3px}',
  layersBelow: '<div id="itemLayer"></div>',
  layersAbove: '<div id="passLayer"></div><div id="capLayer"></div>',
  headerHtml: iconToggle({
    id: 'passBox',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3.2"/><path d="M8.5 8.5 16 16"/><path d="M12 17h5v-5"/></svg>',
    label: 'ways',
    colour: '#3ad1ff',
    count: 'passN',
    checked: true,
    title: 'On the stages joined: where Chip goes out of a part (a ring, labelled with the part it leads to) and where he comes in (a yellow dot) — blue the way feos&#39;s run goes where the two do not touch, orange dashed the ways it never takes (a second exit, the portrait room, the bonus games). The stage&#39;s list of parts (from $DA46) and the parts&#39; exits; the names of the parts the run never plays over them',
  }) + iconToggle({
    id: 'joinBox',
    icon: '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="1.5" y="4" width="5" height="8"/><rect x="9.5" y="4" width="5" height="8"/><path d="M6.5 8h3"/></svg>',
    label: 'parts joined',
    colour: '#4fc3f7',
    checked: joinedOn,
    title: 'Off: each stage&#39;s grid of screens as the cartridge lays it out (a grid can hold another stage&#39;s room). On: the stage as a player walks it — its parts one after another, each beside the screen the one before was left from, the floors level; the parts the run never reaches below',
  }) + iconToggle({
    id: 'itemBox',
    icon: `<img src="${LEVELS}kinds/1f.png" alt="">`,
    label: 'items',
    colour: '#ffcf3a',
    count: 'itemN',
    checked: false,
    title: 'What the stages&#39; spawn lists place to pick up — the stars — as the game draws each, where it lies; numbered in the order feos&#39;s run takes them (a dashed ring: one the run leaves). The crates are part of the map',
  }),
  onPick: () => (showItems(), showWays()),
  onZoom: () => (showItems(), showWays()),
  onMouse: (x, y) => {
    document.getElementById('pos').textContent = `x ${x} y ${y}`;
  },
});

/** Which items the frame last drawn shows (the layer is redrawn when it changes): one taken is
 *  gone from the frame it is taken. */
let itemsKey = '';
const showing = (it, f) => f === undefined || !(it.taken !== null && it.taken <= f);
run.onFrame = () => {
  const f = window.takeFrame;
  const key = ITEMS.map((it) => +showing(it, f)).join('');
  if (key !== itemsKey) (itemsKey = key), showItems();
};

/** The items on the page's map: the picture always, the switch adding a glow and a ring. */
function showItems() {
  const lay = document.getElementById('itemLayer');
  if (!lay || !page) return;
  const z = page.z;
  const f = window.takeFrame;
  // On the stages joined an item lies once for every stage that lays its part.
  const list = (joinedOn
    ? ITEMS.flatMap((it) => it.joined.filter(([s]) => s === page.cur).map(([, x, y]) => ({ ...it, x, y, n: it.jn })))
    : ITEMS.filter((it) => it.level === page.cur)
  ).filter((it) => showing(it, f));
  document.getElementById('itemN').textContent = `(${list.length})`;
  const mark = document.getElementById('itemBox').checked;
  const ring = Math.max(32, 32 * z);
  lay.innerHTML = list
    .map((it) => {
      const pic = `<img class="isp${mark ? ' glow' : ''}" src="${LEVELS}${it.img}" alt="" style="left:${it.x * z}px;top:${it.y * z}px;width:${it.w * z}px;height:${it.h * z}px">`;
      if (!mark) return pic;
      const cx = it.x + it.w / 2;
      const cy = it.y + it.h / 2;
      const id = it.kind.toString(16).toUpperCase().padStart(2, '0');
      const title = `${it.name} ($${id}), entry ${it.entry} of the area&#39;s list, at x ${it.x}, y ${it.y}${it.taken !== null ? `, taken on frame ${it.taken}` : ', left by the run'}`;
      return pic + `<div class="item${it.n ? '' : ' off'}" style="left:${cx * z - ring / 2}px;top:${cy * z - ring / 2}px;width:${ring}px;height:${ring}px" title="${title}">${it.n ? `<b>${it.n}</b>` : ''}</div>`;
    })
    .join('');
}
document.getElementById('itemBox').onchange = showItems;
showItems();

/** The ways between the stage's parts and the names of those the run never plays (joined maps only). */
function showWays() {
  const pass = document.getElementById('passLayer');
  const cap = document.getElementById('capLayer');
  if (!pass || !page) return;
  const j = MAPS[page.cur - 1]?.joined;
  const links = joinedOn && j ? j.links : [];
  document.getElementById('passN').textContent = `(${links.length})`;
  const on = document.getElementById('passBox').checked;
  const z = page.z;
  const r = 12;
  const lines = links
    .map((l) => {
      const x1 = l.from.x * z, y1 = l.from.y * z, x2 = l.to.x * z, y2 = l.to.y * z;
      const mx = (x1 + x2) / 2 + (y2 - y1) * 0.15, my = (y1 + y2) / 2 - (x2 - x1) * 0.15;
      const d = `M${x1},${y1} Q${mx},${my} ${x2},${y2}`;
      return `<path class="lnb" d="${d}"/><path class="ln${l.run ? '' : ' other'}" d="${d}"><title>${l.label.slice(2)}: ${l.by}${l.run ? ' (the run goes this way)' : ''}</title></path>`;
    })
    .join('');
  // Two ways out of one place (the portrait room's): their labels one above another.
  const seen = new Map();
  const marks = links
    .map((l) => {
      const key = `${l.from.x},${l.from.y}`;
      const k = seen.get(key) ?? 0;
      seen.set(key, k + 1);
      return `<circle class="door${l.run ? '' : ' other'}" cx="${l.from.x * z}" cy="${l.from.y * z}" r="${r}"/><text class="num" x="${l.from.x * z + r + 2}" y="${l.from.y * z - r - 16 * k}">${l.label}</text><circle class="out" cx="${l.to.x * z}" cy="${l.to.y * z}" r="4"/>`;
    })
    .join('');
  pass.innerHTML = on && links.length ? `<svg width="${j.w * z}" height="${j.h * z}">${lines}${marks}</svg>` : '';
  cap.innerHTML = on && joinedOn && j ? j.captions.map((c) => `<div class="pcap" style="left:${c.x * z}px;top:${c.y * z - 22}px">${c.text}</div>`).join('') : '';
}
document.getElementById('passBox').onchange = showWays;
showWays();

// The switch: the page anew, on the level and the frame it stood at.
document.getElementById('joinBox').onchange = (e) => {
  try {
    localStorage.setItem('cnd2-joined', e.target.checked ? '1' : '0');
    if (window.takeFrame !== undefined) sessionStorage.setItem('cnd2-frame', String(page.frame()));
  } catch {}
  location.hash = `level=${page.cur}`;
  location.reload();
};
try {
  const f = sessionStorage.getItem('cnd2-frame');
  if (f !== null) {
    sessionStorage.removeItem('cnd2-frame');
    page.load().then(() => page.seek(Number(f)));
  }
} catch {}
