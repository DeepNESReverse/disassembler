/**
 * Which weapon spends which ammo counter ($074B-$074E, STATUS §32's item kinds 0, 1, 2, 5): level 1
 * from its card, the player left to stand, then per weapon: fire (bit 1) a few times — the counter that
 * goes down is that weapon's — and Select to the next. The status bar's GUN box and the frame after
 * a shot are saved: runs/types/weapon-<k>.png. Also what Select changes in RAM (the weapon cell).
 *   node --experimental-strip-types src/experiments/weapons.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { cardState } from '../teleport.ts';

const { m } = cardState(0);
const r = m.ram;
m.frames(1180 - 900 + 120);
mkdirSync('runs/types', { recursive: true });
const ammo = () => [...r.subarray(0x74b, 0x74f)];
const B = 1, SELECT = 4; // fire is bit 1 on this machine (fire.ts: bit 2 does nothing)
for (let k = 0; k < 5; k++) {
  const before = ammo(), ram0 = r.slice(0, 0x800);
  // Face right, then fire: B pressed 2 frames in every 12, 6 times.
  m.frames(2, 128);
  let shot = false;
  for (let f = 0; f < 72; f++) {
    m.frame(f % 12 < 2 ? B : 0);
    if (!shot && f === 8) { writeFileSync(`runs/types/weapon-${k}.png`, encodePng(m.ppu.snapshot().pixels, 256, 240)); shot = true; }
  }
  const after = ammo();
  console.log(`weapon ${k}: ammo ${before} → ${after} (spent: ${after.map((v, i) => (v !== before[i] ? `$${(0x74b + i).toString(16).toUpperCase()} −${before[i] - v}` : '')).filter(Boolean).join(', ') || 'none'})`);
  const pre = r.slice(0, 0x800);
  m.frames(2, SELECT); m.frames(20);
  const changed: string[] = [];
  for (let a = 0; a < 0x800; a++) if (pre[a] !== r[a] && (a < 0x200 || a >= 0x300) && !(a >= 0x400 && a < 0x500) && a !== 0x0 ) changed.push(`$${a.toString(16).padStart(4, '0')} ${pre[a]}→${r[a]}`);
  console.log(`  Select: ${changed.filter((c) => /\$0(0[2-9a-f]|[67])/.test(c) || true).slice(0, 40).join(', ')}`);
  void ram0;
}
