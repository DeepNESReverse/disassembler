// A level's map as a 3D scene (2026-12-06; first The Terminator's police station, then its Los
// Angeles): the pieces of a level of maps.json stood in space — each at its place on the map (x, y)
// and at a depth the game gives it — with the run on it: each frame of the take drawn on the piece it
// stands on, the scene following the hero, the pieces in front of him faded. For a level whose parts
// the game shows one at a time though they make one place (a shop behind a street, two wings of a
// building), where a flat map has to overlap them.
//
// One 3D engine for xrom (the user, 2026-12-08: "движок 3D-сцены должен быть один"): this page only
// describes the scene — planes, places, views, lines, as a world file's `scenes` — and the browser
// player's Scene3d (~/xrom-libs/player/src/scene3d.ts, served here as /xrom-libs/player/src/) shows it,
// as it does Terminator 2's scenes in the player, on xrom's 3D chapter and on the player's start screen.
//
//   import { mountScene3d } from '/libs/kit/maps/scene3d.js';
//   const page = await mountScene3d({
//     title: 'Los Angeles, 1984 in 3D',
//     level: 'Los Angeles, 1984',                 // maps.json's label
//     depth: (piece) => 0 | -256 | …,            // each piece's z (0 nearest; deeper is negative)
//     at: (piece) => [x, y, z] | null,            // (optional, over `depth`) the piece's place in the scene;
//                                                  //   null: left out (a piece the plan does not place)
//     cut: (piece) => false,                       // (optional) the black around the piece made clear
//     box: (piece) => 'office' | undefined,        // (optional) folded into a box by Scene3d.boxes[name]
//     field: { top: 32, h: 208 },                  // the take's field (as the game's player.js)
//     views: { name: { rx, ry, zoom, at: [x, y, z] } },  // (optional) buttons; `at` in the scene's pixels
//     lines: [{ a: [x, y, z], b: [x, y, z], color, title }],  // (optional) links drawn between places
//     perspective: 1800,                           // (optional) px; a level thousands of px wide wants more
//     links: [{ text, href }],                     // (optional) links in the header (another scene)
//     noRun: true,                                 // (optional, off by default) no run: a maps-only
//                                                  //   game (no take) — the scene alone, no ▶ Run/seek
//   });
//   page.scene (the Scene3d), page.pieces ({ ...piece, at }), page.ready (cut-outs and boxes made)
//
// Inside a maps page's run (the page opened with ?remote, in an iframe over the map): no header of its
// own; the frame to show comes from the maps page — postMessage({ xromFrame: f }) — so the scene goes
// with the main run frame for frame.
//
// The page: drag turns, Space (or Shift) + drag moves, the wheel zooms, double click goes back; ▶ Run
// plays the take over the level's span; "follow" keeps the hero's frame in the middle. Served by the
// kit's maps server (serve.ts): the pictures from /levels/, the take through the adapter (ppuRun).
import { Scene3d } from '/xrom-libs/player/src/scene3d.ts';
import { ppuRun, fetchJson, LEVELS } from '/libs/kit/maps/adapter.js';

const CSS = `
:root { --bg: #111317; --fg: #e6e6e6; --dim: #8a8f98; --line: #2a2e35; --accent: #4cc9f0; }
@media (prefers-color-scheme: light) { :root:not([data-theme="dark"]) { --bg: #f4f4f2; --fg: #1b1d21; --dim: #5b616b; --line: #d7d7d2; --accent: #0a7ea4; } }
html, body { margin: 0; height: 100%; background: var(--bg); color: var(--fg); font: 14px/1.4 system-ui, sans-serif; overflow: hidden; }
header { position: fixed; inset: 0 0 auto 0; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; padding: 10px 16px; z-index: 3; background: color-mix(in srgb, var(--bg) 88%, transparent); border-bottom: 1px solid var(--line); }
header b { margin-right: 8px; }
header a { color: var(--accent); text-decoration: none; }
button { font: inherit; color: var(--fg); background: transparent; border: 1px solid var(--line); border-radius: 8px; padding: 4px 10px; cursor: pointer; }
button.on { border-color: var(--accent); color: var(--accent); }
#stage { position: absolute; inset: 0; }
#measure { position: absolute; width: 256px; visibility: hidden; }
`;

/** The views every scene has; a page's own come after (and may replace them). */
const VIEWS = { front: { rx: -10, ry: 0, zoom: 0.4 }, angled: { rx: -12, ry: -28, zoom: 0.45 }, above: { rx: -70, ry: -10, zoom: 0.4 } };

export async function mountScene3d(cfg) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  document.title = cfg.title;
  document.body.innerHTML = `<header><b>${cfg.title}</b><span id="views"></span>
    <button id="play">▶ Run</button><input id="seek" type="range" min="0" max="1" value="0" style="width:220px">
    <span id="time" style="font-variant-numeric:tabular-nums">…</span>
    <label><input id="follow" type="checkbox" checked> follow</label>
    ${(cfg.links ?? []).map((l) => `<a href="${l.href}">${l.text}</a>`).join(' ')}</header>
    <main id="stage"><canvas id="measure" width="256" height="240"></canvas></main>`;
  const $ = (id) => document.getElementById(id);
  const remote = new URLSearchParams(location.search).has('remote');
  if (remote) document.querySelector('header').style.display = 'none';
  const stage = $('stage'), measure = $('measure');

  const maps = (await fetchJson('maps.json')).levels;
  const level = maps.find((l) => l.label === cfg.level);
  if (!level) throw new Error(`no level "${cfg.level}" in maps.json`);
  // Each piece's place in the scene: the plan's, or its place on the flat map at its depth.
  const pieces = level.pieces
    .map((p, i) => ({ ...p, at: cfg.at ? cfg.at(p, i, level) : [p.x, p.y, cfg.depth(p, i, level)] }))
    .filter((p) => p.at);
  const middle = [level.w / 2, level.h / 2, 0];
  const views = Object.fromEntries(Object.entries({ ...VIEWS, ...(cfg.views ?? {}) }).map(([k, v]) => [k, { ...v, at: v.at ?? middle }]));
  const field = { top: cfg.field?.top ?? 0, h: cfg.field?.h ?? 240 - (cfg.field?.top ?? 0) };
  // The scene as a world file's: one scene, a "level" a piece (the picture laid on the piece it is on).
  const file = {
    game: cfg.title,
    field: { x: 0, y: field.top, w: 256, h: field.h },
    levels: Object.fromEntries(pieces.map((p) => [p.id, { name: p.label, scene: 'level' }])),
    scenes: {
      level: {
        name: cfg.level,
        size: [level.w, level.h],
        images: Object.fromEntries(pieces.map((p) => [p.src, [p.w, p.h]])),
        planes: pieces.map((p) => ({ src: p.src, at: p.at, size: [p.w, p.h], face: 'wall', title: p.label, cut: !!cfg.cut?.(p), box: cfg.box?.(p) })),
        places: Object.fromEntries(pieces.map((p) => [p.id, { z: p.at[2], shift: [p.at[0] - p.x, p.at[1] - p.y], fadeNearer: true }])),
        views,
        view: views.angled,
        lines: cfg.lines,
        perspective: cfg.perspective ?? 1800,
      },
    },
  };
  // The picture's size the scene scales by (256 px wide: the views' zoom is the scene's own), in the
  // stage's middle.
  const fit = () => {
    measure.style.left = `${(stage.clientWidth - 256) / 2}px`;
    measure.style.top = `${(stage.clientHeight - 240) / 2}px`;
  };
  fit();
  addEventListener('resize', fit);
  const scene = new Scene3d(stage, measure, file, (src) => LEVELS + src, new Uint8Array(0x800));
  scene.setBright(1);
  scene.setMarks(false);
  for (const name of Object.keys(views)) {
    const b = document.createElement('button');
    b.textContent = name;
    b.onclick = () => { scene.lookAt(views[name]); b.blur(); };
    $('views').append(b);
  }
  const page = { scene, pieces, level, ready: Promise.resolve() };

  // A maps-only game (cfg.noRun, Dirty Harry 2026-12-06): no take to load, no run controls.
  if (cfg.noRun) {
    for (const id of ['play', 'seek', 'time']) $(id).style.display = 'none';
    $('follow').parentElement.style.display = 'none';
    scene.still('level', views.angled);
    page.ready = scene.planesShown().then(() => undefined);
    return page;
  }
  // The run: the take's frames over the level's span, each on the piece it stands on.
  const run = ppuRun(field);
  const { spans } = await run.load();
  const span = spans.find((s) => s[0] === level.n);
  const canvas = document.createElement('canvas');
  canvas.width = run.field.w;
  canvas.height = run.field.h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const pixels = new Uint32Array(256 * 240);
  const seek = $('seek'), follow = $('follow'), playBtn = $('play');
  scene.still('level', views.angled);
  if (!span) return page;
  [seek.min, seek.max, seek.value] = [span[1], span[2], span[1]];
  let f = span[1], playing = false;
  run.seek(f);
  const MAP = 88;
  function place() {
    run.draw(f, ctx);
    const st = run.state;
    $('time').textContent = `frame ${f}`;
    if (!st[1]) return;
    const ax = ((st[MAP + 1] << 8) | st[MAP]) << 16 >> 16, ay = ((st[MAP + 3] << 8) | st[MAP + 2]) << 16 >> 16;
    const cx = ax + canvas.width / 2, cy = ay + canvas.height / 2;
    const p = pieces.find((q) => cx >= q.x && cx < q.x + q.w && cy >= q.y && cy < q.y + q.h);
    if (!p) return;
    // The frame's pixels as the engine takes them (0xRRGGBB, the field from line `top`).
    const d = new Uint32Array(ctx.getImageData(0, 0, canvas.width, canvas.height).data.buffer);
    for (let i = 0; i < d.length; i++) { const v = d[i]; pixels[field.top * 256 + i] = ((v & 0xff) << 16) | (v & 0xff00) | ((v >> 16) & 0xff); }
    scene.follow = follow.checked;
    // Following, near enough to see the hero (the frame at least 1.2 times its size).
    if (follow.checked && scene.camera.zoom < 1.2) scene.turn(scene.camera.rx, scene.camera.ry, 1.2);
    scene.frame(p.id, { x: ax, y: ay }, { x: ax, y: ay }, pixels, true);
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
  playBtn.onclick = () => ((playing = !playing), (playBtn.textContent = playing ? '❚❚ Pause' : '▶ Run'), playBtn.blur());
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
  return page;
}
