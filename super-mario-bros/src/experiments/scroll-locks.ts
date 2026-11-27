// The scroll-lock objects of an area (STATUS §10): the columns where the game's parser runs the
// handler that flips the lock `$0723` (`$970D`, reached from the object dispatcher `$9565`), with
// the area built as level.ts builds it.
//   node --experimental-strip-types --no-warnings src/experiments/scroll-locks.ts 42 [world]
import { Machine } from '../machine.ts';
import { romFile } from '../rom.ts';
import { call } from '../level.ts';

const byte = parseInt(process.argv[2] ?? '42', 16);
const world = Number(process.argv[3] ?? 0);
const m = new Machine(romFile());
m.ram.fill(0);
m.ram[0x75f] = world;
m.ram[0x750] = byte;
(m.cpu as unknown as { s: number }).s = 0xff;
call(m, 0x8fe4);
let col = 0;
const locks: number[] = [];
m.hooks.exec = (p) => {
  if (p === 0x970d) locks.push(col);
};
for (col = 0; col < 200; col++) {
  call(m, 0x93fc);
  call(m, 0x92db);
}
console.log(`area $${byte.toString(16)}: the scroll lock flips at columns ${locks.join(', ')} (x ${locks.map((c) => c * 16).join(', ')})`);
