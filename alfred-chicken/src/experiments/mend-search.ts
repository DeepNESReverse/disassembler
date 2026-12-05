/**
 * Which one-place shift of the bk2's rows keeps Alfred alive longest: k empty rows put in before
 * row r (k > 0, the converter's MEND r:k) or k rows taken out from r on (k < 0), tried from a state
 * of the base fm2 at row r - 1, each played until the first death ($00C0 → 0F) or `until`.
 *   node --experimental-strip-types --no-warnings src/experiments/mend-search.ts <base.fm2> <from> <to> <until> [k,k,…] [mends r:k,…]
 * `mends` are applied to the base first (a search past an earlier fix).
 */
import { player } from './movie-play.ts';
import { saveState, loadState } from '../../libs/kit/src/machine.ts';

const [path, fromS, toS, untilS, ksS = '1,-1', mendsS = ''] = process.argv.slice(2);
const until = Number(untilS);
const ks = ksS.split(',').map(Number);
const p = player(path);
const base = p.pads.slice(); // row index → pad (player() already dropped readMovie's frame 0)
const base2: number[] = []; // pad 2 unused here
for (const [r, k] of mendsS.split(',').filter(Boolean).map((x) => x.split(':').map(Number)).sort((a, b) => b[0] - a[0]))
  k > 0 ? base.splice(r, 0, ...new Array(k).fill(0)) : base.splice(r, -k);
void base2;

// Drive the machine with our own pad array (player()'s beforeVblank reads its own copy).
let pads = base;
const m = p.m;
const st = p.st;
m.nes.beforeVblank = () => {
  st.frame++;
  m.nes.buttons = pads[st.frame] ?? 0;
  m.buttons2 = 0;
};
const step = () => m.frame(m.nes.buttons, m.buttons2);
const firstDeath = (from: number) => {
  let c0 = m.ram[0xc0];
  while (st.frame < until) {
    step();
    const v = m.ram[0xc0];
    if (v === 0x0f && c0 !== 0x0f && st.frame > from) return st.frame;
    c0 = v;
  }
  return Infinity;
};

const from = Number(fromS);
pads = base;
while (st.frame < from - 1) step();
const baseState = saveState(m, true);
const baseFrame = st.frame;
const baseDeath = firstDeath(from);
console.log(`base: first death ${baseDeath}`);
loadState(m, baseState);
st.frame = baseFrame;
for (let r = from; r <= Number(toS); r++) {
  // here st.frame = r - 1 on the base pads
  const s = saveState(m, true);
  const f0 = st.frame;
  for (const k of ks) {
    const v = base.slice();
    if (k > 0) v.splice(r, 0, ...new Array(k).fill(0));
    else {
      if (v.slice(r, r - k).some((x) => x !== 0)) continue; // only empty rows may go
      v.splice(r, -k);
    }
    pads = v;
    const d = firstDeath(r);
    // the death's frame, put back on the base's rows
    const shifted = d === Infinity ? d : d - k;
    if (shifted > baseDeath + 30) console.log(`r ${r} k ${k}: first death ${d}`);
    loadState(m, s);
    st.frame = f0;
  }
  pads = base;
  step();
}
console.log('done');
