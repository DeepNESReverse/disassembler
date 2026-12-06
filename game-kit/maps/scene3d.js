// A level's map as a 3D scene (2026-12-06; first The Terminator's police station, then its Los
// Angeles): the pieces of a level of maps.json stood in space — each at its place on the map (x, y)
// and at a depth (and a turn) the game gives it — with the run on it: each frame of the take drawn on
// the piece it stands on, the scene following the hero, the pieces in front of him faded. For a level
// whose parts the game shows one at a time though they make one place (a shop behind a street, two
// wings of a building), where a flat map has to overlap them.
//
//   import { mountScene3d } from '/libs/kit/maps/scene3d.js';
//   await mountScene3d({
//     title: 'Los Angeles, 1984 in 3D',
//     level: 'Los Angeles, 1984',                 // maps.json's label
//     depth: (piece) => 0 | -256 | …,            // each piece's z (0 nearest; deeper is negative)
//     turn: (piece) => '' | 'rotateY(-90deg)',    // (optional) a piece turned about its top-left
//     cut: (piece) => false,                       // (optional) the black around the piece made clear
//     field: { top: 32, h: 208 },                  // the take's field (as the game's player.js)
//     views: { name: { rx, ry, zoom, at: [x, y, z] } },  // (optional) buttons
//     links: [{ text, href }],                     // (optional) links in the header (another scene)
//     noRun: true,                                 // (optional, off by default) no run: a maps-only
//                                                  //   game (no take) — the scene alone, no ▶ Run/seek
//   });
//
// Inside a maps page's run (the page opened with ?remote, in an iframe over the map): no header of its
// own; the frame to show comes from the maps page — postMessage({ xromFrame: f }) — so the scene goes
// with the main run frame for frame.
//
// The page: drag turns, Space (or Shift) + drag moves, the wheel zooms; ▶ Run plays the take over the level's
// span; "follow" keeps the hero's frame in the middle. Served by the kit's maps server (serve.ts):
// the pictures from /levels/, the take through the adapter (ppuRun). The police station's page
// (terminator-the/src/play/police-3d.html) is the first, hand-made one: passages, doors, rooms, play.
import { ppuRun, fetchJson, LEVELS } from '/libs/kit/maps/adapter.js';

const CSS = `
:root { --bg: #111317; --fg: #e6e6e6; --dim: #8a8f98; --line: #2a2e35; --accent: #4cc9f0; }
@media (prefers-color-scheme: light) { :root:not([data-theme="dark"]) { --bg: #f4f4f2; --fg: #1b1d21; --dim: #5b616b; --line: #d7d7d2; --accent: #0a7ea4; } }
html, body { margin: 0; height: 100%; background: var(--bg); color: var(--fg); font: 14px/1.4 system-ui, sans-serif; overflow: hidden; }
header { position: fixed; inset: 0 0 auto 0; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; padding: 10px 16px; z-index: 2; background: color-mix(in srgb, var(--bg) 88%, transparent); border-bottom: 1px solid var(--line); }
header b { margin-right: 8px; }
header a { color: var(--accent); text-decoration: none; }
button { font: inherit; color: var(--fg); background: transparent; border: 1px solid var(--line); border-radius: 8px; padding: 4px 10px; cursor: pointer; }
button.on { border-color: var(--accent); color: var(--accent); }
#note { color: var(--dim); font-size: 12px; margin-left: auto; }
#view { position: absolute; inset: 0; perspective: 1800px; perspective-origin: 50% 45%; cursor: grab; touch-action: none; }
#view, #view * { user-select: none; -webkit-user-select: none; -webkit-user-drag: none; }
#world { position: absolute; left: 50%; top: 55%; width: 0; height: 0; transform-style: preserve-3d; transition: transform .9s cubic-bezier(.3,.7,.2,1); }
#world.drag { transition: none; }
.plane { position: absolute; image-rendering: pixelated; backface-visibility: visible; transform-origin: 0 0; transition: opacity .4s; }
#frame { position: absolute; image-rendering: pixelated; outline: 2px solid var(--accent); backface-visibility: visible; transform-origin: 0 0; }
`;

export async function mountScene3d(cfg) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  document.title = cfg.title;
  document.body.innerHTML = `<header><b>${cfg.title}</b><span id="views"></span>
    <button id="play">▶ Run</button><input id="seek" type="range" min="0" max="1" value="0" style="width:220px">
    <span id="time" style="font-variant-numeric:tabular-nums">…</span>
    <label><input id="follow" type="checkbox" checked> follow</label>
    ${(cfg.links ?? []).map((l) => `<a href="${l.href}">${l.text}</a>`).join(' ')}
    <span id="note">drag to turn · Space or Shift + drag to move along · wheel to zoom</span></header>
    <div id="view"><div id="world"></div></div>`;
  const $ = (id) => document.getElementById(id);
  const remote = new URLSearchParams(location.search).has('remote');
  if (remote) document.querySelector('header').style.display = 'none';
  const world = $('world'), view = $('view');

  const maps = (await fetchJson('maps.json')).levels;
  const level = maps.find((l) => l.label === cfg.level);
  if (!level) throw new Error(`no level "${cfg.level}" in maps.json`);
  // The world's origin at the map's middle; z as each piece's depth.
  const X = (x) => x - level.w / 2, Y = (y) => y - level.h / 2;
  const pieces = level.pieces.map((p, i) => {
    const z = cfg.depth(p, i, level);
    const t = `translate3d(${X(p.x)}px, ${Y(p.y)}px, ${z}px) ${cfg.turn?.(p, i, level) ?? ''}`;
    const im = document.createElement('img');
    im.className = 'plane';
    im.draggable = false;
    im.src = LEVELS + p.src;
    im.width = p.w;
    im.height = p.h;
    im.style.transform = t;
    world.append(im);
    if (cfg.cut?.(p, i, level)) cutAround(im);
    return { ...p, z, t, im };
  });

  // The camera: scale, tilt, turn about the point looked at (tx, ty, tz the world moved under it).
  let rx = -12, ry = -18, zoom = 0.5, tx = 0, ty = 0, tz = 0;
  const apply = () => (world.style.transform = `scale(${zoom}) rotateX(${rx}deg) rotateY(${ry}deg) translate3d(${tx}px, ${ty}px, ${tz}px)`);
  const VIEWS = { front: { rx: -10, ry: 0, zoom: 0.4 }, angled: { rx: -12, ry: -28, zoom: 0.45 }, above: { rx: -70, ry: -10, zoom: 0.4 }, ...(cfg.views ?? {}) };
  for (const [name, v] of Object.entries(VIEWS)) {
    const b = document.createElement('button');
    b.textContent = name;
    b.onclick = () => {
      ({ rx, ry, zoom } = v);
      [tx, ty, tz] = v.at ? [-X(v.at[0]), -Y(v.at[1]), -v.at[2]] : [0, 0, 0];
      apply();
    };
    $('views').append(b);
  }
  ({ rx, ry, zoom } = VIEWS.angled);
  apply();
  let drag = null, space = false;
  addEventListener('keydown', (e) => e.code === 'Space' && (e.preventDefault(), (space = true), (view.style.cursor = 'move')));
  addEventListener('keyup', (e) => e.code === 'Space' && ((space = false), (view.style.cursor = '')));
  const stop = () => ((drag = null), world.classList.remove('drag'));
  view.addEventListener('dragstart', (e) => e.preventDefault());
  view.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    drag = { x: e.clientX, y: e.clientY, rx, ry, tx, ty };
    world.classList.add('drag');
    view.setPointerCapture(e.pointerId);
  });
  view.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (!(e.buttons & 1)) return stop();
    if (space || e.shiftKey) (tx = drag.tx + (e.clientX - drag.x) / zoom), (ty = drag.ty + (e.clientY - drag.y) / zoom);
    else (ry = drag.ry + (e.clientX - drag.x) * 0.3), (rx = Math.max(-85, Math.min(30, drag.rx - (e.clientY - drag.y) * 0.3)));
    apply();
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) view.addEventListener(ev, stop);
  view.addEventListener('wheel', (e) => (e.preventDefault(), (zoom = Math.max(0.1, Math.min(4, zoom * (e.deltaY < 0 ? 1.1 : 0.9)))), world.classList.add('drag'), apply(), requestAnimationFrame(() => world.classList.remove('drag'))), { passive: false });

  // A maps-only game (cfg.noRun, Dirty Harry 2026-12-06): no take to load, no run controls.
  if (cfg.noRun) {
    for (const id of ['play', 'seek', 'time']) $(id).style.display = 'none';
    $('follow').parentElement.style.display = 'none';
    return { pieces, world, X, Y };
  }
  // The run: the take's frames over the level's span, each on the piece it stands on.
  const run = ppuRun(cfg.field ?? { top: 0, h: 240 });
  const { spans } = await run.load();
  const span = spans.find((s) => s[0] === level.n);
  const canvas = document.createElement('canvas');
  canvas.id = 'frame';
  canvas.width = run.field.w;
  canvas.height = run.field.h;
  world.append(canvas);
  const ctx = canvas.getContext('2d');
  const seek = $('seek'), follow = $('follow'), playBtn = $('play');
  if (!span) return { pieces, world, X, Y };
  [seek.min, seek.max, seek.value] = [span[1], span[2], span[1]];
  let f = span[1], playing = false;
  run.seek(f);
  const MAP = 88;
  function place() {
    run.draw(f, ctx);
    const st = run.state;
    $('time').textContent = `frame ${f}`;
    if (!st[1]) return void (canvas.style.display = 'none');
    const ax = ((st[MAP + 1] << 8) | st[MAP]) << 16 >> 16, ay = ((st[MAP + 3] << 8) | st[MAP + 2]) << 16 >> 16;
    const cx = ax + canvas.width / 2, cy = ay + canvas.height / 2;
    const p = pieces.find((q) => cx >= q.x && cx < q.x + q.w && cy >= q.y && cy < q.y + q.h);
    if (!p) return void (canvas.style.display = 'none');
    canvas.style.display = '';
    canvas.style.transform = `${p.t} translate3d(${ax - p.x}px, ${ay - p.y}px, 1px)`;
    // The pieces nearer than the hero's stand in the way: faded while he is behind them.
    for (const q of pieces) q.im.style.opacity = q.z > p.z + 1 ? '0.15' : '1';
    if (follow.checked) (tx = -X(cx)), (ty = -Y(cy)), (tz = -p.z), (zoom = Math.max(zoom, 1.2)), apply();
  }
  seek.oninput = () => ((f = Number(seek.value)), run.seek(f), place());
  // Driven by the maps page: the next frame applied, any other sought.
  if (remote)
    addEventListener('message', (e) => {
      const g = e.data?.xromFrame;
      if (typeof g !== 'number' || g < 1) return;
      if (g === f + 1) run.apply(g);
      else if (g !== f) run.seek(g);
      f = g;
      place();
    });
  playBtn.onclick = () => ((playing = !playing), (playBtn.textContent = playing ? '❚❚ Pause' : '▶ Run'));
  let last = performance.now(), debt = 0;
  (function tick(t) {
    if (playing) {
      debt += ((t - last) / 1000) * 60;
      while (debt >= 1 && f < span[2]) f++, run.apply(f), (debt -= 1);
      if (f >= span[2]) (playing = false), (playBtn.textContent = '▶ Run');
      seek.value = f;
      place();
    }
    last = t;
    requestAnimationFrame(tick);
  })(performance.now());
  place();
  return { pieces, world, X, Y, run };
}

/** The black reached from a picture's edges made clear (a fill), the black inside kept. */
export function cutAround(im) {
  const pic = new Image();
  pic.onload = () => {
    const c = document.createElement('canvas');
    const w = (c.width = pic.width), h = (c.height = pic.height);
    const g = c.getContext('2d');
    g.drawImage(pic, 0, 0);
    const d = g.getImageData(0, 0, w, h);
    const px = d.data, seen = new Uint8Array(w * h), stack = [];
    const black = (i) => px[i * 4] < 8 && px[i * 4 + 1] < 8 && px[i * 4 + 2] < 8;
    for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
    for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
    while (stack.length) {
      const i = stack.pop();
      if (seen[i] || !black(i)) continue;
      seen[i] = 1;
      px[i * 4 + 3] = 0;
      const x = i % w;
      if (x > 0) stack.push(i - 1);
      if (x < w - 1) stack.push(i + 1);
      if (i >= w) stack.push(i - w);
      if (i < w * (h - 1)) stack.push(i + w);
    }
    g.putImageData(d, 0, 0);
    im.src = c.toDataURL();
  };
  pic.src = im.src;
}
