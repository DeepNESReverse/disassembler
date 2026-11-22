/**
 * The look (background palette number and CHR bank) of every grid cell, as the run shows it, with
 * the cells the run never shows filled in from their neighbours (STATUS §5) -> out/levels/looks.json.
 *
 * The game changes the look only at a zone's start (`$E0F8`: palette `$E24B,X`, CHR `$E23C,X`) and at
 * a transition (`$E5E9`: palette `$E6DA,X`, CHR `$E6C2,X`); between them the camera scrolls with the
 * look it has. So each cell takes the look the camera had most often while showing it (`$22`, and
 * `$22 + 1` / `$22 + cols` when scrolled). A cell never shown takes the look of the nearest cell that
 * has one: the transition targets' own (level.ts) first, then the run's, by breadth-first search over
 * neighbouring screens of the same row first, then of the same column.
 *   node --experimental-strip-types --no-warnings src/looks.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { Run } from './run.ts';
import { zone, ZONES, transitionsOf, type Zone } from './level.ts';

export interface Look {
  palette: number;
  bgChr: number;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const run = new Run();
  const m = run.m;
  let palette = -1;
  const cpu = m.nes.cpu as unknown as { a: number };
  const exec = m.hooks.exec;
  m.hooks.exec = (pc) => {
    exec?.(pc);
    if (pc === 0xc2f7) palette = cpu.a;
  };
  const counts = new Map<string, Map<string, number>>();
  const add = (z: number, cell: number, look: string) => {
    const k = `${z}:${cell}`;
    if (!counts.has(k)) counts.set(k, new Map());
    counts.get(k)!.set(look, (counts.get(k)!.get(look) ?? 0) + 1);
  };
  const zones = Array.from({ length: ZONES }, (_, z) => zone(z));
  const end = run.pads.length - 1;
  for (let f = run.frame + 1; f <= end; f++) {
    run.to(f);
    const z = m.ram[0x31];
    if (z >= ZONES || palette < 0) continue;
    const zn = zones[z];
    const c = m.ram[0x22];
    if (c >= zn.grid.length) continue;
    const mp = m.nes.mapper as unknown as { chr1: number };
    const look = `${palette}/${mp.chr1 & 0x1f}`;
    add(z, c, look);
    if (m.ram[0xfc]) add(z, c + 1, look);
    if (m.ram[0xfa]) add(z, c + zn.cols, look);
  }
  const out: Record<number, Record<number, Look>> = {};
  const seen: Record<number, number[]> = {};
  for (const zn of zones) {
    const looks = new Map<number, Look>();
    for (const [k, v] of counts) {
      const [z, cell] = k.split(':').map(Number);
      if (z !== zn.z || !zn.grid[cell]) continue;
      const [best] = [...v].sort((a, b) => b[1] - a[1])[0];
      const [p, ch] = best.split('/').map(Number);
      looks.set(cell, { palette: p, bgChr: ch });
    }
    seen[zn.z] = [...looks.keys()].sort((a, b) => a - b);
    out[zn.z] = Object.fromEntries(fillLooks(zn, looks));
  }
  mkdirSync('out/levels', { recursive: true });
  writeFileSync('out/levels/looks.json', JSON.stringify({ looks: out, seen }, null, 1));
  for (const zn of zones) console.log(`zone ${zn.name}: ${seen[zn.z].length} of ${zn.grid.filter(Boolean).length} screens shown by the run`);
}

/** Fill in the cells without a look: the zone start's and the transition targets' own, then BFS. */
export function fillLooks(zn: Zone, known: Map<number, Look>): Map<number, Look> {
  const looks = new Map(known);
  const seed = (cell: number, look: Look) => {
    if (zn.grid[cell] && !looks.has(cell)) looks.set(cell, look);
  };
  seed(zn.start, { palette: zn.palette, bgChr: zn.bgChr });
  for (const t of transitionsOf(zn).values()) if (t.x <= 0x18) seed(t.to, { palette: t.palette, bgChr: t.bgChr });
  // Along the rows as far as it goes, then one step along the columns, and again.
  const grow = (vertical: boolean) => {
    let any = false;
    for (let i = 0; i < zn.grid.length; i++) {
      if (!zn.grid[i] || looks.has(i)) continue;
      const x = i % zn.cols;
      const near = vertical ? [i - zn.cols, i + zn.cols] : [x > 0 ? i - 1 : -1, x < zn.cols - 1 ? i + 1 : -1];
      const from = near.find((j) => j >= 0 && j < zn.grid.length && zn.grid[j] && looks.has(j));
      if (from !== undefined) {
        looks.set(i, looks.get(from)!);
        any = true;
      }
    }
    return any;
  };
  for (;;) {
    while (grow(false));
    if (!grow(true)) break;
  }
  // Whatever is still alone (a screen with no neighbour) takes the zone's start look.
  for (let i = 0; i < zn.grid.length; i++) if (zn.grid[i] && !looks.has(i)) looks.set(i, { palette: zn.palette, bgChr: zn.bgChr });
  return looks;
}
