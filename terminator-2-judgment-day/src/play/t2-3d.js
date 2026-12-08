// Terminator 2's 3D scenes on xrom.dev (the user, 2026-12-07/08: as The Terminator's 3D chapter — the
// scenes are there to be turned by hand; the run only when asked). The scenes are the browser
// player's (~/xrom-libs/player/src/scene3d.ts, world.json made by src/world.ts): the truck stop with
// the bar turned 90° behind its door, the flood channel laid flat with its banks and gates stood up,
// the hospital and Cyberdyne as buildings. Three ways in:
//   3d/                      the scenes, a picture each: click one to go in
//   3d/?s=<scene>            the scene still, yours to turn, move and zoom; ▶ Run plays goofydylan8's
//                            TAS through it (its level's stretch), only when pressed
//   3d/?s=<scene>&remote     no header: in a frame over the Run chapter's map (its "3D" switch), the
//                            frame to show sent by it — postMessage({ xromFrame: f })
// xrom has no ROM to run, so the run is the take (../take.pack.gz: what the PPU drew, drawn here as the
// maps' page draws it, its sprites apart for the channel) and the RAM the scenes read (src/ram3d.ts →
// ram3d.bin.gz). Built for xrom by src/public-3d.ts into public/maps/<slug>/3d/.
import { Scene3d } from '../../../../xrom-libs/player/src/scene3d.ts';
import { NES_RGB } from '../../libs/nes/src/palette.ts';
import { unpackTake } from '../maps-run/take-codec.js';

const $ = (id) => document.getElementById(id);
const W = 256, H = 220, TRANSPARENT = 0x1000000;
const BANKS = 16, MAP = 88, OAM = 96, PAL = 352, NT = 384;
/** The scenes, each with the stretch of the run it is (STATUS §12: the screens between levels left out). */
export const SCENES = [
  { key: 'roadhouse', name: 'The truck stop and the bar', level: 1, from: 1310, to: 9017 },
  { key: 'channel', name: 'The flood channel', level: 2, from: 9237, to: 12433 },
  { key: 'hospital', name: 'The hospital', level: 3, from: 12770, to: 17442 },
  { key: 'cyberdyne', name: 'Cyberdyne', level: 4, from: 18686, to: 34246 },
];
const HERE = new URL('.', import.meta.url).href;
const q = new URLSearchParams(location.search);
const REMOTE = q.has('remote');

async function gunzip(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

/** The take: its frames' states, applied one by one; a key state every 600 frames for seeking. */
async function loadTake() {
  const chr = await gunzip(new URL('../cart.bin.gz', HERE));
  const data = unpackTake(await gunzip(new URL('../take.pack.gz', HERE)));
  const frames = (data[4] | (data[5] << 8) | (data[6] << 16) | (data[7] * 0x1000000)) + 1;
  const size = data[8] | (data[9] << 8);
  const state = new Uint8Array(size), offsets = new Uint32Array(frames), keys = [];
  const s = new Uint8Array(size);
  for (let f = 0, o = 10; f < frames; f++) {
    offsets[f] = o;
    const count = data[o] | (data[o + 1] << 8);
    o += 2;
    for (let k = 0; k < count; k++, o += 3) s[data[o] | (data[o + 1] << 8)] = data[o + 2];
    o += 2 + 2 * (data[o] | (data[o + 1] << 8));
    if (f % 600 === 0) keys.push(s.slice());
  }
  let at = -1;
  const apply = (f) => {
    let p = offsets[f];
    const count = data[p] | (data[p + 1] << 8);
    p += 2;
    for (let k = 0; k < count; k++, p += 3) state[data[p] | (data[p + 1] << 8)] = data[p + 2];
    at = f;
  };
  /** The state of frame f: the next one applied, any other sought from its key state. */
  const go = (f) => {
    f = Math.max(0, Math.min(frames - 1, f));
    if (f === at) return;
    if (f === at + 1) return apply(f);
    const k = Math.floor(f / 600);
    state.set(keys[k]);
    at = k * 600;
    for (let g = at + 1; g <= f; g++) apply(g);
  };
  return { chr, state, frames, go };
}

/** The frame's field as the PPU drew it (src/play/player.js's draw), and its sprites apart. */
function drawer(take) {
  const { chr, state } = take;
  const pixels = new Uint32Array(W * 240), sprites = new Uint32Array(W * 240), bgOpaque = new Uint8Array(W);
  const pal = (i) => state[PAL + ((i & 0x13) === 0x10 ? i & 0x0f : i)];
  const runOf = (line) => {
    let r = 0;
    for (let k = 1; k < state[12]; k++) if (state[BANKS + 9 * k] <= line) r = k;
    return BANKS + 9 * r + 1;
  };
  const chrAt = (bank, a) => chr[state[bank + (a >> 10)] * 0x400 + (a & 0x3ff)];
  return () => {
    const ctrl = state[6], mask = state[7];
    const planeX = state[8] | (state[9] << 8), planeY = state[10] | (state[11] << 8);
    const backdrop = NES_RGB[pal(0) & 0x3f], bgTable = (ctrl & 0x10) << 8;
    const tall = (ctrl & 0x20) !== 0, height = tall ? 16 : 8;
    for (let line = 0; line < H; line++) {
      const bank = runOf(line);
      const py = (planeY + line) % 480, row = (py % 240) >> 3, fy = py & 7, top = py >= 240 ? 2 : 0;
      bgOpaque.fill(0);
      for (let x = 0; x < W; x++) {
        const i = line * W + x;
        sprites[i] = TRANSPARENT;
        if (!(mask & 0x08) || (x < 8 && !(mask & 0x02))) { pixels[i] = backdrop; continue; }
        const pxl = (planeX + x) & 511, cx = (pxl & 255) >> 3, base = NT + (top | (pxl >> 8)) * 0x400;
        const tile = state[base + row * 32 + cx];
        const attr = state[base + 0x3c0 + (row >> 2) * 8 + (cx >> 2)];
        const p = (attr >> (((row & 2) << 1) | (cx & 2))) & 3;
        const a = bgTable + tile * 16 + fy, b = 7 - (pxl & 7);
        const c = ((chrAt(bank, a) >> b) & 1) | (((chrAt(bank, a + 8) >> b) & 1) << 1);
        bgOpaque[x] = c ? 1 : 0;
        pixels[i] = c ? NES_RGB[pal(p * 4 + c) & 0x3f] : backdrop;
      }
      if (!(mask & 0x10)) continue;
      // The first eight sprites on the line, earlier ones over later ones.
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
          if (!c) continue;
          const colour = NES_RGB[pal(16 + (attr & 3) * 4 + c) & 0x3f];
          sprites[line * W + x] = colour;
          if (!(attr & 0x20 && bgOpaque[x])) pixels[line * W + x] = colour;
        }
      }
    }
    return { pixels, sprites };
  };
}

/** The RAM track (src/ram3d.ts): its cells' bytes, frame by frame, into a RAM the scenes read. */
async function loadRam(ram) {
  const b = await gunzip(new URL('ram3d.bin.gz', HERE));
  const dv = new DataView(b.buffer);
  const frames = dv.getUint32(4, true), n = b[8];
  const cells = Array.from({ length: n }, (_, k) => dv.getUint16(9 + 2 * k, true));
  const at = 9 + 2 * n;
  return (f) => cells.forEach((a, k) => (ram[a] = b[at + Math.min(f, frames - 1) * n + k]));
}

/** The scenes' pictures, one to click each. */
function gallery() {
  document.title = 'Terminator 2: Judgment Day — 3D scenes';
  $('bar').innerHTML = '<b>Terminator 2 in 3D</b><span class="dim">levels 1-4 stood up from the cartridge’s maps — pick one</span>';
  const g = document.createElement('div');
  g.id = 'gallery';
  for (const s of SCENES) {
    const a = document.createElement('a');
    a.href = `?s=${s.key}`;
    a.innerHTML = `<img src="thumbs/${s.key}.webp" alt=""><span><b>${s.name}</b><small>Level ${s.level}</small></span>`;
    g.append(a);
  }
  $('stage').replaceWith(g);
}

async function scene(pick) {
  const file = await fetch(new URL('world.json', HERE)).then((r) => r.json());
  // On the site any scene may be turned (in the player the truck stop is held level).
  for (const s of Object.values(file.scenes)) delete s.locked;
  const stage = $('stage'), screen = $('screen');
  const fit = () => {
    const z = Math.max(1, Math.round(((stage.clientHeight * 0.5) / 240) * 4) / 4);
    screen.style.width = `${256 * z}px`;
  };
  addEventListener('resize', fit);
  fit();
  const ram = new Uint8Array(0x800);
  const sc = new Scene3d(stage, screen, file, (p) => new URL(p.replace(/^out\/levels\//, ''), HERE).href, ram);
  sc.setBright(0.75);
  sc.setMarks(true);
  const views = file.scenes[pick.key].views ?? {};
  if (!REMOTE) {
    document.title = `Terminator 2: Judgment Day — ${pick.name} in 3D`;
    $('bar').innerHTML = `<a href="./" title="All the scenes">← 3D</a><b>${pick.name}</b><span id="views"></span>
      <button id="play" title="goofydylan8’s TAS through this level">▶ Run</button><input id="seek" type="range" min="${pick.from}" max="${pick.to}" value="${pick.from}" hidden>
      <span id="time" class="dim"></span>
      <span id="credit" class="dim">goofydylan8’s TAS (<a href="https://tasvideos.org/2123M" target="_blank" rel="noopener">TASVideos 2123M</a>)</span>`;
    for (const [name, v] of Object.entries(views)) {
      const b = document.createElement('button');
      b.textContent = name;
      b.onclick = () => { if (running) stop(); sc.still(pick.key, v); b.blur(); };
      $('views').append(b);
    }
  }
  // The still view to turn by hand — not inside the Run chapter, whose frames come at once.
  if (!REMOTE) sc.still(pick.key);
  /** The camera as the game's (the scene's own view, the picture its size): for the run. */
  const playView = () => { const v = file.scenes[pick.key].view ?? { rx: -8, ry: -22 }; sc.turn(v.rx, v.ry, v.zoom ?? 1); };
  // The run, loaded the first time it is asked for.
  let take = null, draw = null, fill = null, running = false, playing = false, f = pick.from;
  const ready = async () => {
    if (take) return;
    take = await loadTake();
    draw = drawer(take);
    fill = await loadRam(ram);
  };
  const word = (lo, hi) => ((ram[lo] | (ram[hi] << 8)) << 16) >> 16;
  const i16 = (lo, hi) => (((hi << 8) | lo) << 16) >> 16;
  /** Frame g drawn into the scene. */
  const show = (g) => {
    take.go(g);
    fill(g);
    const st = take.state;
    const { pixels, sprites } = draw();
    const key = String(ram[0xd1]);
    const shift = file.levels[key]?.shift ?? [0, 0];
    const raw = { x: word(0xc4, 0xc5), y: word(0xc6, 0xc7) };
    // The field's place: the take's own (exact) where the scene's map is the maps' one; the bar (laid
    // elsewhere on the maps' page) and the shaft (a ride) by the camera cells.
    const exact = st[1] && key !== '8' && key !== '4';
    const cam = exact ? { x: i16(st[MAP], st[MAP + 1]), y: i16(st[MAP + 2], st[MAP + 3]) } : { x: raw.x + shift[0], y: raw.y + shift[1] };
    sc.frame(key, cam, raw, pixels, !!st[1], true, sprites);
  };
  const stop = () => {
    running = playing = false;
    $('play').textContent = '▶ Run';
    $('seek').hidden = true;
    $('time').textContent = '';
  };
  if (REMOTE) {
    // Driven by the Run chapter: each frame it draws, this one draws too.
    await ready();
    addEventListener('message', (e) => {
      const g = e.data?.xromFrame;
      if (typeof g === 'number' && g >= 0) show(g);
    });
    return;
  }
  $('play').onclick = async () => {
    $('play').blur();
    if (!running) {
      $('play').textContent = '…';
      await ready();
      running = playing = true;
      $('seek').hidden = false;
      show(f);
      playView();
    } else playing = !playing;
    $('play').textContent = playing ? '❚❚' : '▶';
  };
  $('seek').oninput = () => { f = Number($('seek').value); if (running) show(f); };
  let last = performance.now(), debt = 0;
  (function tick(t) {
    if (running && playing) {
      debt += Math.min(0.25, (t - last) / 1000) * 60;
      let moved = false;
      while (debt >= 1) { debt -= 1; f = f >= pick.to ? pick.from : f + 1; moved = true; }
      if (moved) { show(f); $('seek').value = String(f); $('time').textContent = `frame ${f}`; }
    }
    last = t;
    requestAnimationFrame(tick);
  })(performance.now());
}

const pick = SCENES.find((s) => s.key === q.get('s'));
if (REMOTE) document.body.classList.add('remote');
(pick ? scene(pick) : Promise.resolve(gallery())).catch((e) => {
  const t = $('time') ?? $('bar');
  if (t) t.textContent = String(e);
  console.error(e);
});
