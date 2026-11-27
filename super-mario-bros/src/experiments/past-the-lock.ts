// What lies past a bonus room's scroll lock (STATUS §10): the run in 1-1's room (frame 760), the
// lock `$0723` read as 0 whatever the game writes (Machine.pins), Mario put past the room's pipe out
// (x 280, on the floor, the camera at 144 with him) and walked right holding B. Every 30 frames: the camera, the parser's column,
// where the next pipe leads (`$0750`/`$0751`) and a picture (runs/past-the-lock/<frame>.png); when an
// area loads (`$9C22`), what it is.
//   node --experimental-strip-types --no-warnings src/experiments/past-the-lock.ts [frames]
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';
import { BUTTON } from '../machine.ts';
import { Run } from '../run.ts';

const frames = Number(process.argv[2] ?? 900);
const dir = 'runs/past-the-lock';
mkdirSync(dir, { recursive: true });
const run = new Run();
const m = run.m;
const START = 760;
run.to(START);
const r = m.ram;
console.log(`frame ${START}: camera ${r[0x71a] * 256 + r[0x71c]}, Mario x ${r[0x6d] * 256 + r[0x86]} y ${r[0xce]}, parser column ${r[0x725] * 16 + r[0x726]}, lock $0723 ${r[0x723]}`);
m.pins.set(0x723, 0);
/** Mario past the pipe, on the floor (held for the first frames, before the game moves him). */
const put = () => {
  r[0x6d] = 1;
  r[0x86] = 0x18;
  r[0xce] = 0xb0;
  // The camera with him, or `$B01A` keeps him on the screen it stands at (put back to x 4).
  r[0x71a] = 0;
  r[0x71c] = 0x90;
};
// INTO=1: on into the next room — once Mario stands at its left wall (120 frames on, the parser past
// column 32), he is put over the wall at x 530; the camera is left as the game has it.
const into = process.env.INTO === '1';
const over = () => {
  r[0x6d] = 2;
  r[0x86] = 0x12;
  r[0xce] = 0xb0;
};
put();
m.hooks.exec = (pc) => {
  if (pc === 0x9c22) console.log(`  loads area $${(r[0x750] & 0x7f).toString(16)} entered at page ${r[0x751]} (world ${r[0x75f] + 1}-${r[0x75c] + 1})`);
};
m.nes.beforeVblank = () => {
  m.nes.buttons = BUTTON.right | BUTTON.B;
};
for (let i = 1; i <= frames; i++) {
  if (i < 4) put();
  if (into && i >= 120 && i < 123) over();
  m.frame(m.nes.buttons);
  if (i % 30 === 0) {
    const f = START + i;
    console.log(
      `frame ${f}: camera ${r[0x71a] * 256 + r[0x71c]}, Mario x ${r[0x6d] * 256 + r[0x86]} y ${r[0xce]}, parser column ${r[0x725] * 16 + r[0x726]}, next pipe → $${(r[0x750] & 0x7f).toString(16)} page ${r[0x751]}, mode $0770 ${r[0x770]} $000E ${r[0x0e]}`,
    );
    writeFileSync(`${dir}/${f}.png`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 1));
  }
}
