// A place on an area's map (its 128 columns in one row, as the run is packed: the camera's x, the
// route's points) → the place on the page's map, where the area is laid as pieces (src/maps.ts):
// the piece whose columns hold x, moved to where it stands. Shared by the page (player.js) and its
// server (the route, server.ts), so a seam set by eye moves the frames and the route at once.

/** (page level, x, y) → [x, y] on the laid map. */
export function placer(levels) {
  return (n, x, y) => {
    const l = levels[n - 1];
    if (!l?.pieces) return [x, y];
    const c = Math.floor(x / 16);
    const p = l.pieces.find((q) => c >= q.from && c <= q.to) ?? l.pieces[0];
    return [p.x + x - p.from * 16, p.y + y];
  };
}
