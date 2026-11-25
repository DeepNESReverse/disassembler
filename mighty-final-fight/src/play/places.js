// Where a part moved since the run was packed (the seams set by eye, src/maps.ts): the frames and the
// route keep the places the pack gave them (out/levels/take-places.json: each part's round, x, y, w, h
// then); the part a place lies on is the one of its round whose x span holds it (the gap after a part
// counted as its own), and the place moves by where that part stands now (maps.json) less where it
// stood. Shared by the workshop's page (player.js) and its server (the route, server.ts).

/** (round, x) → [dx, dy]: the shift of the part a packed place lies on. */
export function shifter(places, levels) {
  if (!places) return () => [0, 0];
  const now = new Map();
  for (const l of levels) for (const p of l.pieces) now.set(p.id, [p.x, p.y]);
  const byRound = new Map();
  for (const [id, [n, x, y, w]] of Object.entries(places)) {
    if (!byRound.has(n)) byRound.set(n, []);
    byRound.get(n).push({ id, x, y, w });
  }
  for (const list of byRound.values()) list.sort((a, b) => a.x - b.x);
  return (n, x) => {
    const list = byRound.get(n);
    if (!list) return [0, 0];
    let was = list[0];
    for (const p of list) if (p.x <= x) was = p;
    const is = now.get(was.id);
    return is ? [is[0] - was.x, is[1] - was.y] : [0, 0];
  };
}
