/**
 * Every stage part's sections, reached from its first section (`$F132`) through the exits table
 * (bank 7, `$B917`), with each section's record and exits (STATUS §4).
 *   node --experimental-strip-types --no-warnings src/experiments/sections-walk.ts
 */
import { exits, firstSection, pairOfPart, PARTS, section } from '../level.ts';

const h = (n: number) => n.toString(16).padStart(2, '0');
const owner = new Map<number, number>();
for (let part = 0; part < PARTS; part++) {
  const p = pairOfPart(part);
  const todo = [firstSection(part)];
  const seen: number[] = [];
  while (todo.length) {
    const s = todo.shift()!;
    if (seen.includes(s) || !s) continue;
    seen.push(s);
    if (!owner.has(s)) owner.set(s, part);
    for (const e of exits(s)) if (e.to) todo.push(e.to);
  }
  console.log(`part ${h(part)} (banks ${p},${p + 1}):`);
  for (const s of seen) {
    const sec = section(s, p);
    const ex = exits(s).map((e) => `${e.to ? h(e.to) : 'end'}@${e.screen}:${e.col},${e.yScreen}:${e.row}`).join(' ');
    console.log(`  section ${h(s)}: map ${h(sec.map)} start ${sec.x},${sec.y} ${sec.screens} screens${sec.tall ? ' tall' : ''}${sec.vertical ? ' vertical' : ''}${sec.xHalf ? ' x+8' : ''}${sec.flag70 ? ' $70' : ''} raw ${sec.raw.map(h).join(' ')}  exits ${ex}`);
  }
}
const all = Array.from({ length: 0x32 }, (_, i) => i + 1).filter((s) => !owner.has(s));
console.log(`sections no part reaches: ${all.map(h).join(' ')}`);
