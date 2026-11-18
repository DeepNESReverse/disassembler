/**
 * The stages' lists on the page's maps (STATUS §9): every entry of a stage's list where it puts its
 * object — x the column × 16 + the template's x, y the entry's — with the picture of its kind
 * (src/objects-table.ts's kind-boxes.json: the picture's place against the slot), and the frame the
 * run sent it (runs/spawns-lists.txt; a generator's: the first object it made there).
 *   node --experimental-strip-types --no-warnings src/objects-layer.ts   → out/levels/objects.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { generator, listOf, template } from './objects.ts';
import { PAGES } from './maps.ts';
import { PLAYED } from './stages.ts';

const boxes: Record<string, { img: string; w: number; h: number; ox: number; oy: number }> = JSON.parse(
  readFileSync('out/levels/kind-boxes.json', 'utf8'),
);
const hex = (k: number) => k.toString(16).toUpperCase().padStart(2, '0');
const idOf = (type: number, script: number) => `${hex(type)}-${hex(script)}`;

/** The frames the run sent each entry (by stage and offset in its bank), and each generator's first make there. */
const sent = new Map<string, number>();
const genFirst = new Map<string, number>();
for (const line of readFileSync('runs/spawns-lists.txt', 'utf8').split('\n')) {
  const m = line.match(/^f(\d+) .* in x (\d+) y (\d+) type \w+ entry (\w+) template \w+ gen (\w+) stage (\d+) by .* < (C460|C966) </);
  if (!m) continue;
  const [, f, x, y, entry, g, stage, by] = m;
  if (by === 'C460') {
    const k = `${stage}:${parseInt(entry, 16) & 0x1fff}`;
    if (!sent.has(k)) sent.set(k, Number(f));
  } else {
    const k = `${stage}:${parseInt(g, 16) & 0x7f}:${y}`;
    if (!genFirst.has(k)) genFirst.set(k, Number(f));
    void x;
  }
}

const out: Record<number, unknown[]> = {};
let total = 0;
let pictured = 0;
for (const p of PLAYED) {
  const page = PAGES.findIndex((q) => q.stage === p.stage && q.from === p.from) + 1;
  const list = [];
  for (const e of listOf(p.stage, p.columns * 8)) {
    total++;
    const first = e.generator === undefined ? template(e.t) : template(generator(e.generator)[0].t);
    const id = idOf(first.type, first.script);
    const box = boxes[id];
    const x = e.generator === undefined ? e.x : e.column * 16 + first.dx;
    const frame = e.generator === undefined ? sent.get(`${p.stage}:${e.at & 0x1fff}`) ?? null : genFirst.get(`${p.stage}:${e.generator}:${e.y}`) ?? null;
    if (box) pictured++;
    list.push({
      n: e.n,
      id,
      x,
      y: e.y,
      ...(box ? { img: box.img, left: x + box.ox, top: e.y + box.oy, w: box.w, h: box.h } : {}),
      ...(e.generator !== undefined ? { generator: e.generator, makes: e.makes!.length } : {}),
      hidden: e.t >= 0x80,
      frame,
    });
  }
  out[page] = list;
}
writeFileSync('out/levels/objects.json', JSON.stringify({ pages: out }) + '\n');
console.log(`${total} entries on ${Object.keys(out).length} pages, ${pictured} with a picture`);
