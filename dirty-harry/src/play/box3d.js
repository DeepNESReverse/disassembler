// Dirty Harry's pseudo-3D rooms folded into boxes (the user, 2026-12-06; the trial is room-proto.html).
// The game draws an office or a corridor floor from one viewpoint: a back wall (a rectangle), side
// walls and a floor in perspective (trapezoids), the hallway's front wall flat. Each face's quad is
// found on the picture by pixel — the outline is the first pixel down a column that is not the walls'
// or the ceiling's grey; the floor's back edge is its first row, its front its last — and unwarped onto
// a rectangle (the inverse homography, pixel by pixel); the faces stand as a box in the picture's own
// coordinates, its open front at z 0 and its floor on the picture's last floor row, so a box takes the
// flat picture's place. An office's furniture whose feet come onto the floor is cut out whole and
// stood on the floor where its feet are. The game keeps no single perspective (its floor lines and
// ceiling lines meet at different points), so each face is unwarped alone; drawings across a corner
// (a crack, an open door) part when the box is turned far from the game's view.

/** The homography taking the unit square's corners (0,0) (1,0) (1,1) (0,1) to the quad's p0..p3. */
function squareToQuad([[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2;
  const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den;
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h];
}
function invert([a, b, c, d, e, f, g, h]) {
  const A = e - f * h, B = c * h - b, C = b * f - c * e, D = f * g - d, E = a - c * g, F = c * d - a * f, G = d * h - e * g, H = b * g - a * h, I = a * e - b * d;
  return [A / I, B / I, C / I, D / I, E / I, F / I, G / I, H / I];
}
const same = (d, i, c) => d[i] === c[0] && d[i + 1] === c[1] && d[i + 2] === c[2];
const key = (d, i) => (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
const rgb = (k) => [k >> 16, (k >> 8) & 255, k & 255];

/** The picture's pixels. */
export function pixels(img) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth || img.width;
  c.height = img.naturalHeight || img.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  return { w: c.width, h: c.height, d: ctx.getImageData(0, 0, c.width, c.height).data };
}

/** A canvas w × h holding the picture's quad (top-left, top-right, bottom-right, bottom-left of the face). */
export function unwarp(p, quad, w, h, clean = null) {
  w = Math.max(1, Math.round(w));
  h = Math.max(1, Math.round(h));
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d');
  const od = octx.createImageData(w, h);
  const [a, b, c, d, e, f, g, hh] = squareToQuad(quad);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w, v = (y + 0.5) / h;
      const z = g * u + hh * v + 1;
      const sx = Math.floor((a * u + b * v + c) / z), sy = Math.floor((d * u + e * v + f) / z);
      if (sx < 0 || sy < 0 || sx >= p.w || sy >= p.h) continue;
      const i = (sy * p.w + sx) * 4, o = (y * w + x) * 4;
      // A floor face takes the floor's colour alone: what stands on it belongs to a wall.
      const keep = !clean || same(p.d, i, clean);
      const [cr, cg, cb] = keep ? [p.d[i], p.d[i + 1], p.d[i + 2]] : clean;
      od.data[o] = cr; od.data[o + 1] = cg; od.data[o + 2] = cb; od.data[o + 3] = 255;
    }
  octx.putImageData(od, 0, 0);
  out.className = 'boxface';
  return out;
}

/** A flat piece of the picture (x, y, w, h) at (x, y, z). */
export function flat(p, x, y, w, h, z = 0) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d'), od = ctx.createImageData(w, h);
  for (let yy = 0; yy < h; yy++)
    for (let xx = 0; xx < w; xx++) {
      const i = ((y + yy) * p.w + x + xx) * 4, o = (yy * w + xx) * 4;
      od.data[o] = p.d[i]; od.data[o + 1] = p.d[i + 1]; od.data[o + 2] = p.d[i + 2]; od.data[o + 3] = 255;
    }
  ctx.putImageData(od, 0, 0);
  c.className = 'boxface';
  c.style.transform = `translate3d(${x}px, ${y}px, ${z}px)`;
  return c;
}

/** The picture's measures: the floor's colour, each column's outline row and the floor's first and last rows. */
function measure(p) {
  const at = (x, y) => (y * p.w + x) * 4;
  // The floor: the commonest colour of the picture's lower middle.
  const n = new Map();
  for (let y = Math.floor(p.h * 0.62); y < Math.floor(p.h * 0.76); y++)
    for (let x = Math.floor(p.w * 0.35); x < Math.floor(p.w * 0.65); x++) n.set(key(p.d, at(x, y)), (n.get(key(p.d, at(x, y))) ?? 0) + 1);
  const floor = rgb([...n].sort((a, b) => b[1] - a[1])[0][0]);
  // The outline: the first pixel down a column that is neither that column's ceiling (its top pixel)
  // nor the walls' colour (the commonest of the picture's upper middle).
  const w = new Map();
  for (let y = Math.floor(p.h * 0.2); y < Math.floor(p.h * 0.35); y++)
    for (let x = Math.floor(p.w * 0.4); x < Math.floor(p.w * 0.6); x++) w.set(key(p.d, at(x, y)), (w.get(key(p.d, at(x, y))) ?? 0) + 1);
  const wallKey = [...w].sort((a, b) => b[1] - a[1])[0][0];
  const line = [], first = [], last = [];
  for (let x = 0; x < p.w; x++) {
    const ceil = key(p.d, at(x, 0));
    line[x] = -1;
    // A black column (the picture's edge past a narrow room) has no outline.
    if (ceil !== 0) for (let y = 0; y < 40; y++) {
      const k = key(p.d, at(x, y));
      if (k !== ceil && k !== wallKey) { line[x] = y; break; }
    }
    first[x] = -1;
    for (let y = 8; y < p.h - 2; y++) if (same(p.d, at(x, y), floor) && same(p.d, at(x, y + 1), floor) && same(p.d, at(x, y + 2), floor)) { first[x] = y; break; }
    last[x] = -1;
    for (let y = p.h - 1; y > 0; y--) if (same(p.d, at(x, y), floor)) { last[x] = y; break; }
  }
  return { floor, wall: rgb(wallKey), line, first, last, at };
}
const mode = (xs) => {
  const n = new Map();
  for (const x of xs) if (x >= 0) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? -1;
};

/** The highest (smallest) row that at least a tenth of the values share. */
const common = (xs) => {
  const n = new Map();
  for (const x of xs) if (x >= 0) n.set(x, (n.get(x) ?? 0) + 1);
  return Math.min(...[...n].filter(([, c]) => c >= xs.length / 10).map(([v]) => v));
};

/** The furniture standing in front of the back wall (x0-x1), cut out; the picture's copy painted out. */
function furniture(p, x0, x1, wallFoot, floorY, wall, floor) {
  const d = new Uint8ClampedArray(p.d);
  const q = { ...p, d };
  const at = (x, y) => (y * p.w + x) * 4;
  const foot = (x) => { let f = -1; for (let y = wallFoot; y <= floorY; y++) if (!same(d, at(x, y), floor)) f = y; return f; };
  const runs = [];
  for (let x = x0; x < x1; x++) {
    const f = foot(x);
    if (f > wallFoot + 1) {
      const r = runs[runs.length - 1];
      if (r && x - r.xb <= 2) (r.xb = x), (r.foot = Math.max(r.foot, f));
      else runs.push({ xa: x, xb: x, foot: f });
    }
  }
  const objects = [];
  for (const r of runs) {
    let top = wallFoot, empty = 0;
    for (let y = wallFoot; y > 0 && empty < 2; y--) {
      let k = 0;
      for (let x = r.xa; x <= r.xb; x++) if (!same(d, at(x, y), wall)) k++;
      empty = k ? 0 : empty + 1;
      if (k) top = y;
    }
    const w = r.xb - r.xa + 1, h = r.foot - top + 1;
    const o = document.createElement('canvas');
    o.width = w; o.height = h;
    const oc = o.getContext('2d'), od = oc.createImageData(w, h);
    for (let y = top; y <= r.foot; y++)
      for (let x = r.xa; x <= r.xb; x++) {
        const i = at(x, y), k = ((y - top) * w + (x - r.xa)) * 4;
        const bg = y <= wallFoot ? wall : floor;
        if (same(d, i, bg)) continue;
        od.data[k] = d[i]; od.data[k + 1] = d[i + 1]; od.data[k + 2] = d[i + 2]; od.data[k + 3] = 255;
        d[i] = bg[0]; d[i + 1] = bg[1]; d[i + 2] = bg[2];
      }
    oc.putImageData(od, 0, 0);
    o.className = 'boxface';
    objects.push({ ...r, top, canvas: o });
  }
  return { objects, picture: q };
}

/**
 * The box: back (X0..X1 × top..foot) at depth D, the side walls from the front corners (lx, rx) to the
 * back ones, the floor from the back wall's foot to the front row; placed in the picture's coordinates
 * at (bx, by) with W × H its front, the floor on the box's bottom.
 */
function makeBox(p, g) {
  const { bx, by, W, H, D, back, left, right, floorQuad, floor, objects } = g;
  const el = document.createElement('div');
  el.className = 'box3d';
  el.style.transform = `translate3d(${bx}px, ${by}px, 0)`;
  const put = (c, t) => ((c.style.transform = t), el.append(c));
  put(unwarp(p, back, W, H), `translate3d(0, 0, ${-D}px)`);
  put(unwarp(p, floorQuad, W, D, floor), `translate3d(0, ${H}px, ${-D}px) rotateX(90deg)`);
  if (left) put(unwarp(p, left, D, H), 'rotateY(90deg)');
  if (right) put(unwarp(p, right, D, H), `translate3d(${W}px, 0, ${-D}px) rotateY(-90deg)`);
  if (objects?.length) {
    const toFloor = invert(squareToQuad(floorQuad));
    const backW = floorQuad[1][0] - floorQuad[0][0], frontW = floorQuad[2][0] - floorQuad[3][0];
    for (const o of objects) {
      const px = (o.xa + o.xb + 1) / 2, py = o.foot + 1;
      const [a, b, c, d, e, f, gg, h] = toFloor;
      const z = gg * px + h * py + 1, u = (a * px + b * py + c) / z, v = (d * px + e * py + f) / z;
      const t = (py - floorQuad[0][1]) / (floorQuad[3][1] - floorQuad[0][1]);
      const k = W / (backW + t * (frontW - backW));
      const w = o.canvas.width * k, hh = o.canvas.height * k;
      put(o.canvas, `translate3d(${u * W - w / 2}px, ${H - hh}px, ${-D + v * D}px) scale(${k})`);
    }
  }
  return el;
}

/**
 * An office: one box. Every office is built of the same blocks, so its rows are the same in all 62: the
 * back wall from its top line y 13 to its foot y 56, the floor's front y 87 (measured on all: 59 of 62
 * the same, and the rows in the other three too); the side walls 48 px out (their feet slope 1/2,
 * their tops 1/4). Across, the back wall is the run of the outline at y 13 round the picture's middle
 * (x 64-224 in most; 48-208 in the 256 px office, 64-240, 64-160, 48-192 in three others) — where
 * stripes of fallen plaster hide that line, the common x 64-224; a side wall stops at the black past
 * a narrow room.
 */
export function officeBox(img) {
  const p0 = pixels(img);
  const m = measure(p0);
  const top = 13, foot = 56, front = Math.min(87, p0.h - 1);
  const mid = Math.floor(p0.w / 2);
  let X0 = mid, X1 = mid;
  while (X0 > 0 && Math.abs(m.line[X0 - 1] - top) <= 1) X0--;
  while (X1 < p0.w - 1 && Math.abs(m.line[X1 + 1] - top) <= 1) X1++;
  X1++;
  if (Math.abs(m.line[mid] - top) > 1 || X1 - X0 < 64) [X0, X1] = [64, 224];
  const dark = (x) => key(p0.d, m.at(x, 0)) === 0 && key(p0.d, m.at(x, 40)) === 0;
  let lx = Math.max(0, X0 - 48), rx = Math.min(p0.w, X1 + 48);
  while (lx < X0 && dark(lx)) lx++;
  while (rx > X1 && dark(rx - 1)) rx--;
  const k = 2; // columns per row of the side walls' feet (measured: (64, 56) → (16, 80))
  const footL = foot + (X0 - lx) / k, footR = foot + (rx - X1) / k;
  const topL = top - (X0 - lx) / 4, topR = top - (rx - X1) / 4;
  const W = X1 - X0, H = foot - top, D = 2 * Math.max(X0 - lx, rx - X1, 24);
  const { objects, picture: p } = furniture(p0, X0, X1, foot, front, m.wall, m.floor);
  const ext = (front - foot) * k;
  return makeBox(p, {
    bx: X0, by: front - H, W, H, D,
    back: [[X0, top], [X1, top], [X1, foot], [X0, foot]],
    left: lx < X0 ? [[lx, topL], [X0, top], [X0, foot], [lx, footL]] : null,
    right: rx > X1 ? [[X1, top], [rx, topR], [rx, footR], [X1, foot]] : null,
    floorQuad: [[X0, foot], [X1, foot], [X1 + ext, front], [X0 - ext, front]],
    floor: m.floor,
    objects,
  });
}

/**
 * A corridor floor: its front wall flat where the outline is at its highest from either edge, the hallway
 * between those edges a box — the back wall where the outline is at its most common lower row, the
 * floor to its commonest last row; what lies below the floor's front across the opening (the steps'
 * edges, the floor's lip) flat at the front.
 */
export function corridorBox(img) {
  const p = pixels(img);
  const m = measure(p);
  const frontTop = Math.min(...m.line.filter((y) => y >= 0));
  let LF = 0, RF = p.w;
  while (LF < p.w && m.line[LF] === frontTop) LF++;
  while (RF > 0 && m.line[RF - 1] === frontTop) RF--;
  if (RF - LF < 32) return null;
  const inner = m.line.slice(LF, RF);
  const backTop = mode(inner.filter((y) => y > frontTop));
  let X0 = LF, X1 = RF;
  while (X0 < RF && m.line[X0] !== backTop) X0++;
  while (X1 > X0 && m.line[X1 - 1] !== backTop) X1--;
  if (X1 - X0 < 16) return null;
  // The hall's side walls are the short slants next to the front wall (16-32 px); a corner further in
  // is a passage going back, so the hall's own slant is taken as 16 px there.
  if (X0 - LF > 40) X0 = LF + 16;
  if (RF - X1 > 40) X1 = RF - 16;
  const foot = mode(m.first.slice(X0, X1));
  const front = Math.max(...m.last.slice(LF, RF));
  const kL = X0 - LF, kR = RF - X1;
  const W = RF - LF, H = front - frontTop, D1 = Math.min(64, 2 * Math.max(kL, kR, 12));
  // The back plane's x in the box for a picture column (the hall's back corners X0, X1 at 0 and W).
  const xb = (px) => ((px - X0) * W) / (X1 - X0);

  // The passages going back (the stairwells): runs of columns where the floor shows higher than the
  // back wall's foot. In each, the far wall is the run's highest floor; its walls run from the back
  // plane's opening to the far wall's corners; one in a corner carries the hall's side wall on back.
  // Its depth from the picture: the far wall as wide against the opening as the scale there against
  // the back plane's (a straight tunnel), the scale ∝ 1 / distance, the front plane at scale 1.
  const passages = [];
  for (let x = LF, run = null; x <= RF; x++) {
    const deep = x < RF && m.first[x] >= 0 && m.first[x] <= foot - 4;
    if (deep) run ? (run.b = x) : (run = { a: x, b: x });
    if ((!deep || x === RF) && run) {
      if (run.b - run.a >= 10) passages.push(run);
      run = null;
    }
  }
  const s1 = (X1 - X0) / W;
  const Z0 = s1 < 0.98 ? D1 / (1 / s1 - 1) : 160;
  for (const ps of passages) {
    const fmin = Math.min(...m.first.slice(ps.a, ps.b + 1).filter((y) => y >= 0));
    const far = [];
    for (let x = ps.a; x <= ps.b; x++) if (m.first[x] >= 0 && m.first[x] <= fmin + 2) far.push(x);
    ps.fa = far[0];
    ps.fb = far[far.length - 1] + 1;
    ps.farTop = mode(m.line.slice(ps.fa, ps.fb));
    ps.farFoot = fmin;
    ps.cornerL = ps.a - LF <= kL + 8;
    ps.cornerR = RF - (ps.b + 1) <= kR + 8;
    ps.pa = ps.cornerL ? X0 : ps.a;
    ps.pb = ps.cornerR ? X1 : ps.b + 1;
    const s2 = (s1 * (ps.fb - ps.fa)) / Math.max(1, ps.pb - ps.pa);
    ps.D2 = Math.min(400, Math.max(D1 + 32, Z0 * (1 / s2 - 1)));
  }

  const box = document.createElement('div');
  box.className = 'box3d';
  box.style.transform = `translate3d(${LF}px, ${frontTop}px, 0)`;
  const put = (c, t) => ((c.style.transform = t), box.append(c));
  const cornerL = passages.find((s) => s.cornerL), cornerR = passages.find((s) => s.cornerR);
  // The back wall: the back plane less the passages' openings.
  let from = X0;
  for (const ps of [...passages].sort((a, b) => a.pa - b.pa)) {
    if (ps.pa - from >= 2) put(unwarp(p, [[from, backTop], [ps.pa, backTop], [ps.pa, foot], [from, foot]], xb(ps.pa) - xb(from), H), `translate3d(${xb(from)}px, 0, ${-D1}px)`);
    from = Math.max(from, ps.pb);
  }
  if (X1 - from >= 2) put(unwarp(p, [[from, backTop], [X1, backTop], [X1, foot], [from, foot]], xb(X1) - xb(from), H), `translate3d(${xb(from)}px, 0, ${-D1}px)`);
  put(unwarp(p, [[X0, foot], [X1, foot], [X1 + (front - foot), front], [X0 - (front - foot), front]], W, D1, m.floor), `translate3d(0, ${H}px, ${-D1}px) rotateX(90deg)`);
  // The hall's side walls, or the long ones a corner passage carries back to its far wall.
  if (cornerL) put(unwarp(p, [[LF, frontTop], [cornerL.fa, cornerL.farTop], [cornerL.fa, cornerL.farFoot], [LF, foot + kL]], cornerL.D2, H), 'rotateY(90deg)');
  else if (kL > 0) put(unwarp(p, [[LF, frontTop], [X0, backTop], [X0, foot], [LF, foot + kL]], D1, H), 'rotateY(90deg)');
  if (cornerR) put(unwarp(p, [[cornerR.fb, cornerR.farTop], [RF, frontTop], [RF, foot + kR], [cornerR.fb, cornerR.farFoot]], cornerR.D2, H), `translate3d(${W}px, 0, ${-cornerR.D2}px) rotateY(-90deg)`);
  else if (kR > 0) put(unwarp(p, [[X1, backTop], [RF, frontTop], [RF, foot + kR], [X1, foot]], D1, H), `translate3d(${W}px, 0, ${-D1}px) rotateY(-90deg)`);
  // Each passage: its floor, its far wall, its own side walls (those not carried by the hall's).
  for (const ps of passages) {
    const a = xb(ps.pa), b = xb(ps.pb), w = b - a, d = ps.D2 - D1;
    put(unwarp(p, [[ps.fa, ps.farFoot], [ps.fb, ps.farFoot], [ps.pb, foot], [ps.pa, foot]], w, d, m.floor), `translate3d(${a}px, ${H}px, ${-ps.D2}px) rotateX(90deg)`);
    put(unwarp(p, [[ps.fa, ps.farTop], [ps.fb, ps.farTop], [ps.fb, ps.farFoot], [ps.fa, ps.farFoot]], w, H), `translate3d(${a}px, 0, ${-ps.D2}px)`);
    if (!ps.cornerL) put(unwarp(p, [[ps.pa, backTop], [ps.fa, ps.farTop], [ps.fa, ps.farFoot], [ps.pa, foot]], d, H), `translate3d(${a}px, 0, ${-D1}px) rotateY(90deg)`);
    if (!ps.cornerR) put(unwarp(p, [[ps.fb, ps.farTop], [ps.pb, backTop], [ps.pb, foot], [ps.fb, ps.farFoot]], d, H), `translate3d(${b}px, 0, ${-ps.D2}px) rotateY(-90deg)`);
  }

  const g = document.createElement('div');
  g.className = 'box3d';
  g.append(box);
  if (LF > 0) g.append(flat(p, 0, 0, LF, p.h));
  if (RF < p.w) g.append(flat(p, RF, 0, p.w - RF, p.h));
  if (front + 1 < p.h) g.append(flat(p, LF, front + 1, RF - LF, p.h - front - 1));
  // For the scene's stairs: the floor's line and depth, and each passage's span and depth, in the
  // picture's own coordinates (x from its left, y from its top, z 0 at the front).
  g.meta = {
    floorY: frontTop + H,
    D1,
    passages: passages.map((s) => ({ x0: LF + xb(s.pa), x1: LF + xb(s.pb), D2: s.D2 })),
  };
  return g;
}

/** The CSS the boxes need. */
export const BOX_CSS = `.box3d { position: absolute; left: 0; top: 0; transform-style: preserve-3d; transform-origin: 0 0; }
.boxface { position: absolute; left: 0; top: 0; transform-origin: 0 0; image-rendering: pixelated; backface-visibility: visible; }`;
