import { Run } from '/Users/alex.m/disassembler/front-line/src/run.ts';
import { attribute } from '/Users/alex.m/disassembler/front-line/src/level.ts';
const run = new Run(); const ram = run.m.ram; let n = 0;
run.m.hooks.exec = (pc) => {
  if (pc === 0xe7b7 && n++ < 3) {
    const page = ram[0x16];
    console.log('frame', run.frame + 1, 'page', page, '$0a', ram[0x0a], '$17', ram[0x17].toString(16), '$18', ram[0x18].toString(16), 'built', [...ram.subarray(0x2ac, 0x2b4)].map((v) => v.toString(16)).join(' '));
    for (const p of [page - 1, page, page + 1]) for (let r = 0; r < 8; r++) {
      const row = Array.from({ length: 16 }, (_, c) => attribute(p, r, c).toString(16).padStart(2, '0')).join(' ');
      if (r < 8) console.log('  page', p, 'r', r, row);
    }
  }
};
run.to(1000);
