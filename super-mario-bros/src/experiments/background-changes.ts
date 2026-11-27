// Where an area's background colour control `$0744` changes part way (an area object, `$96C6`),
// as the game's parser builds the area (level.ts `bg`) (STATUS §6).
//   node --experimental-strip-types --no-warnings src/experiments/background-changes.ts
import { AREAS, area } from '../level.ts';

for (const b of AREAS) {
  const a = area(b);
  const changes: string[] = [];
  let last = a.header.bgColor;
  a.bg.forEach((v, i) => {
    if (v !== last) changes.push(`column ${i} → ${v}`);
    last = v;
  });
  if (changes.length || a.header.bgColor) console.log(`$${b.toString(16)}: header ${a.header.bgColor}; ${changes.join(', ') || 'no change'}`);
}
