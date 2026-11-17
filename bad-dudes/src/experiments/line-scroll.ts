/**
 * The scroll each screen line is drawn with (machine.ts lineX/lineY), as runs of lines, at movie
 * frames of the TAS, beside the camera ($0203:$0202, $74) (STATUS §5).
 *   node --experimental-strip-types --no-warnings src/experiments/line-scroll.ts <frame> …
 */
import { Run } from '../run.ts';

const run = new Run();
const m = run.m;
for (const f of process.argv.slice(2).map(Number)) {
  run.to(f);
  const parts: string[] = [];
  let from = 0;
  for (let l = 1; l <= 240; l++) {
    if (l === 240 || m.lineX[l] !== m.lineX[from] || m.lineY[l] - l !== m.lineY[from] - from) {
      parts.push(`${from}-${l - 1}: x ${m.lineX[from]} y ${m.lineY[from] - from}`);
      from = l;
    }
  }
  console.log(`frame ${f} cam ${(m.ram[0x203] << 8) | m.ram[0x202]},${m.ram[0x74]} lvl ${m.ram[0x2c0]}: ${parts.join(' | ')}`);
}
