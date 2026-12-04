/**
 * The known health codes (fceux/KNOWN-CODES.md) on one test: John left standing on floor 35 from
 * movie frame 5100, under the terrorists' fire, for 3000 frames. Without a code he is shot eight
 * times and dies on frame 5845 ($AC 16 → 0). Per code: the hits taken ($AC going down or `$A5`
 * set), the lowest $AC, and whether he died ($AC reaching 0: the death, `$8340`, follows).
 *   node --experimental-strip-types --no-warnings src/experiments/known-codes.ts
 */
import { Run } from '../run.ts';
import { decode, gameGenie } from '../game-genie.ts';

const SETS: Record<string, { gg?: string; ram?: string }> = {
  'no code': {},
  'Invincible (Whipon) AAXAPASZ': { gg: 'AAXAPASZ' },
  'Invincibility (Whipon) 00A5:05': { ram: '00A5:05' },
  'Infinite Health (Rune, VisitntX) 00AC:10': { ram: '00AC:10' },
  'vs gun shots (Galoob) SXEZTYSA': { gg: 'SXEZTYSA' },
  'vs machine gun (Galoob) SXOZIYSA': { gg: 'SXOZIYSA' },
  'vs punches (Galoob) SXXZLYSA': { gg: 'SXXZLYSA' },
  'the three Galoob codes': { gg: 'SXEZTYSA SXOZIYSA SXXZLYSA' },
  'immortal (ours, 8 codes)': { gg: 'SXEZTYSA SXOZIYSA SXXZLYSA SXNZEZVG SXEUUTSA SZEVSPVG SZKYNPVG SXNYUGSA' },
};
const FROM = 5100;
const N = 3000;
for (const [name, s] of Object.entries(SETS)) {
  const run = new Run();
  run.to(FROM);
  const gg = (s.gg ?? '').split(' ').filter(Boolean).map(decode);
  if (gg.length) gameGenie(run.m, gg);
  const held = (s.ram ?? '').split(' ').filter(Boolean).map((c) => c.split(':').map((h) => parseInt(h, 16)));
  for (let f = FROM; f < FROM + N; f++) run.pads[f] = 0;
  let hits = 0;
  let low = 16;
  let died = -1;
  let a5 = run.m.ram[0xa5];
  let ac = run.m.ram[0xac];
  for (let f = FROM + 1; f <= FROM + N; f++) {
    for (const [a, v] of held) run.m.ram[a] = v;
    run.to(f);
    const r = run.m.ram;
    if (r[0xac] < ac || (r[0xa5] > a5 && r[0xa5] >= 9)) hits++;
    a5 = r[0xa5];
    ac = r[0xac];
    low = Math.min(low, ac);
    if (died < 0 && ac === 0) died = f;
  }
  console.log(`${name}: ${hits} hits, lowest $AC ${low}, ${died < 0 ? 'alive' : `dead on ${died}`}`);
}
