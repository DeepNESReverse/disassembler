// Where a piece moved since the run was packed (the seams set by eye, src/maps.ts): the frames and the
// route keep the places the pack gave them (out/levels/take-places.json: each piece's level, x, y, w, h
// then); the piece a place lies on is the one of its level whose rectangle held it, and the place
// moves by where that piece stands now (maps.json) less where it stood. After Mighty Final Fight's,
// by rectangle rather than by x: Super Mario Bros.' pieces lie in rows over one another. Shared by
// the workshop's page (player.js) and its server (the route, server.ts).

/** (level, x, y) → [dx, dy]: the shift of the piece a packed place lies on. */
export function shifter(places, levels) {
  if (!places) return () => [0, 0];
  const now = new Map();
  for (const l of levels) for (const p of l.pieces) now.set(p.id, [p.x, p.y]);
  const byLevel = new Map();
  for (const [id, [n, x, y, w, h]] of Object.entries(places)) {
    if (!byLevel.has(n)) byLevel.set(n, []);
    byLevel.get(n).push({ id, x, y, w, h });
  }
  return (n, x, y) => {
    const list = byLevel.get(n);
    if (!list) return [0, 0];
    const was = list.find((p) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h) ?? list[0];
    const is = now.get(was.id);
    return is ? [is[0] - was.x, is[1] - was.y] : [0, 0];
  };
}
