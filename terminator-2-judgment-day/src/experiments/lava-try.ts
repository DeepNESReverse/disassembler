// The steel mill's lava (level 5): from a frame saved by lava-states.ts, the pads replaced (PAD, a
// number, for FRAMES frames; or the movie's own with PAD=movie) and Genie codes put on (CODES="…").
// Logged: every death call `$D042` (its A, and from where), every blow `$EADF` (A, from where),
// the player's death test at `$9908`/`$990C` (the tile flags `$EE`, y `$0487/$0488`), health `$071B`,
// lives `$071C`, and the frame the area or the lives change.
//   PADS="128*286,129*20" overrides PAD. PAD=128 FRAMES=600 CODES="" node --experimental-strip-types --no-warnings src/experiments/lava-try.ts <saved frame>
import { gameGenie, decode } from '../game-genie.ts';
import { runAt } from './lava-states.ts';
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../../libs/nes/src/ppu.ts';

const from = Number(process.argv[2]);
const frames = Number(process.env.FRAMES ?? 600);
const pad = process.env.PAD ?? '128';
const codes = (process.env.CODES ?? '').split(/[\s,]+/).filter(Boolean);
const run = runAt(from);
const m = run.m; const r = m.ram;
if (pad !== 'movie') for (let f = from; f <= from + frames + 1; f++) run.pads[f] = Number(pad);
// PADS="128*286,129*20,128*600": pad values one after another from the saved frame on.
if (process.env.PADS) {
  let f = from;
  for (const part of process.env.PADS.split(',')) { const [v, n] = part.split('*').map(Number); for (let i = 0; i < n; i++) run.pads[f++] = v; }
}
if (codes.length) gameGenie(m, codes.map(decode));
const h = (v: number) => v.toString(16);
let a = 0, sp = 0;
const caller = () => { const lo = r[0x100 + ((sp + 1) & 0xff)], hi = r[0x100 + ((sp + 2) & 0xff)]; return ((hi << 8) | lo) - 2; };
const seen = new Map<string, number>();
const note = (s: string) => { const k = s.replace(/^\d+: /, ''); const n = (seen.get(k) ?? 0) + 1; seen.set(k, n); if (n <= 3) console.log(s); };
m.hooks.exec = (pc) => {
  a = m.cpu.a; sp = m.cpu.s;
  if (pc === 0xd042) note(`${run.frame}: $D042 A=${h(a)} from ${h(caller())} bank@8000 ${m.bankAt(0x8000)}`);
  if (pc === 0xeadf) note(`${run.frame}: $EADF A=${a} from ${h(caller())}`);
  if (pc === 0x990c && m.bankAt(0x8000) === 2)
    note(`${run.frame}: death test $990C: $EE=${h(r[0xee])} screen y=${h(r[0x488])}:${h(r[0x487])} $017E-80=${h(r[0x17e])} ${h(r[0x17f])} ${h(r[0x180])}`);
};
let last = '';
// BOT=1: right held, and A while he stands at a bottom pit's floor (screen y $D7, on the lava with the codes).
let lavaStands = 0;
for (let f = from + 1; f <= from + frames; f++) {
  run.to(f);
  if (process.env.BOT) {
    const onLava = r[0x487] === 0xd7 && r[0x488] === 0 && r[0xe8] === 0;
    if (onLava && run.pads[f] !== 129) lavaStands++;
    run.pads[f + 1] = 128 | (onLava ? 1 : 0);
  }
  const k = `$D1 ${r[0xd1]} hp ${r[0x71b]} lives ${r[0x71c]} $CF ${h(r[0xcf])}`;
  if (k !== last) console.log(`${f}: ${k}`);
  if (f >= Number(process.env.T0 ?? Infinity) && f <= Number(process.env.T1 ?? 0))
    console.log(`  ${f}: level y ${h(r[0x448])}:${h(r[0x447])} screen y ${h(r[0x488])}:${h(r[0x487])} $EE ${h(r[0xee])} cells ${h(r[0x17e])} ${h(r[0x17f])} ${h(r[0x180])} $E8 ${r[0xe8]} pad ${h(m.nes.buttons)}`);
  last = k;
}
if (process.env.BOT) console.log(`stood in lava ${lavaStands} times; level y ${h(r[0x448])}:${h(r[0x447])}`);
if (process.env.RAM) writeFileSync(process.env.RAM, r);
writeFileSync(`runs/lava-${from}-${pad}.png`, encodePng(m.ppu.pixels, WIDTH, HEIGHT, 2));
