/**
 * The doors of a record from runs recorded by hand ("Record screens" in the workshop's player,
 * ~/.cache/xrom-player/snapshots/<cartridge id>/*.jsonl): every jump of the camera that is not the
 * camera scrolling (more than 40 px between two snapshots 8 frames apart), as "from → to", each side
 * the place (the police station's: the corridor's two copies, the hall's three screens, the rooms;
 * any other record: its x) and the hero's x, y where he went in and where he came out; then the
 * links counted, each once, both ways merged.
 *   node --experimental-strip-types --no-warnings src/experiments/doors.ts [record, 13] [file.jsonl …]
 * (no files: every session recorded for the cartridge)
 */
import { readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const rec = Number(process.argv[2] ?? 13);
const dir = join(homedir(), '.cache/xrom-player/snapshots/b57c4e9ce3212f4e75b71a733ff2907970521d40');
const files = process.argv.slice(3).length ? process.argv.slice(3) : readdirSync(dir).filter((f) => f.endsWith('.jsonl')).map((f) => join(dir, f));

/** The police station's places by the camera (STATUS §6). */
function place(cam: number) {
  if (rec !== 13) return `x${cam}`;
  if (cam < 1536) return 'other half';
  if (cam < 3072) return 'start half';
  if (cam < 3840) return ['portraits', 'lift', 'burning door'][(cam - 3072) >> 8];
  return ['cabinets', 'desk', 'fire'][Math.min(2, (cam - 3840) >> 8)];
}
/** The hero's x in his place (the halves measured each from its own left end). */
function local(cam: number, x: number) {
  if (rec !== 13) return x;
  if (cam < 1536) return x;
  if (cam < 3072) return x - 1536;
  return x - (cam < 3840 ? 3072 + ((cam - 3072) & ~255) : 3840 + Math.min(512, (cam - 3840) & ~255));
}

const links = new Map<string, number>();
for (const file of files) {
  const st = readFileSync(file, 'utf8').trim().split('\n').map((l) => {
    const r = JSON.parse(l);
    const ram = Buffer.from(r.ram, 'base64');
    return { f: r.frame as number, rec: ram[0x537], cam: ram[0x738] | (ram[0x739] << 8), x: ram[0x5d9] | (ram[0x5da] << 8), y: ram[0x5e6] };
  });
  console.log(`== ${file.split('/').pop()} (${st.length} snapshots)`);
  for (let i = 0; i + 1 < st.length; i++) {
    const a = st[i], b = st[i + 1];
    if (a.rec !== rec || b.rec !== rec || Math.abs(b.cam - a.cam) <= 40) continue;
    // The hero's x is set a little after the jump: the first snapshot where it moved.
    let j = i + 1;
    while (j + 1 < st.length && st[j].x === a.x) j++;
    const to = st[j];
    const from = `${place(a.cam)} x ${local(a.cam, a.x)} y ${a.y}`;
    const into = `${place(to.cam)} x ${local(to.cam, to.x)} y ${to.y}`;
    console.log(`frame ${b.f}: ${from}  →  ${into}`);
    const key = [`${place(a.cam)}@${Math.round(local(a.cam, a.x) / 16) * 16}`, `${place(to.cam)}@${Math.round(local(to.cam, to.x) / 16) * 16}`].sort().join('  ↔  ');
    links.set(key, (links.get(key) ?? 0) + 1);
  }
}
console.log('\nlinks (to 16 px, both ways merged):');
for (const [k, n] of [...links].sort()) console.log(`  ${k}   ×${n}`);
