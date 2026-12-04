/**
 * Cached NES states of the run on disk (COST.md point 7): `run.to(f)` starts from the nearest
 * cached state before f instead of replaying the movie from power-on. Predator's 48 619 frames
 * take ~107 s to replay; a state is ~40 KB gzipped (no pictures, no ROM bytes: machine.ts
 * `isCartBytes`), one every `run.stateEvery` frames (1000 → ~2 MB for a whole run).
 *
 * Where: <game>/runs/states/<key>/<frame>.v8.gz (runs/ is gitignored). The key is a hash of
 * everything the states depend on — the ROM, the movie, the machine's options, the kit's
 * machine.ts / run.ts and xrom-libs' NES sources, the game's setup module — so a change to any of
 * them starts a fresh folder and an old state is never loaded into a different machine.
 *
 *   STATES=0      no cache (read or write)
 *   STATES=fresh  ignore what is cached, write anew
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { resolve } from 'node:path';
import { serialize, deserialize } from 'node:v8';
import { gzipSync, gunzipSync } from 'node:zlib';
import { saveState, loadState, stateRecords, stateFrom, type Machine } from './machine.ts';

const KIT = resolve(import.meta.dirname, '..');

export class StateCache {
  readonly dir: string;
  readonly every: number;
  readonly read: boolean;
  readonly write: boolean;
  private frames: number[] | null = null;

  constructor(m: Machine, gameDir: string, inputs: (Uint8Array | string)[], every = 1000) {
    const mode = process.env.STATES ?? '1';
    this.read = mode === '1';
    this.write = mode !== '0';
    this.every = every;
    const h = createHash('sha1');
    for (const x of inputs) h.update(x).update('\0');
    h.update(JSON.stringify(m.options));
    for (const f of ['src/machine.ts', 'src/run.ts', 'src/states.ts', 'libs/nes/src/nes.ts', 'libs/nes/src/ppu.ts', 'libs/nes/src/mappers.ts'])
      h.update(readFileSync(resolve(KIT, f))).update('\0');
    this.dir = resolve(gameDir, 'runs/states', h.digest('hex').slice(0, 16));
  }

  /** The cached frames, ascending. */
  list(): number[] {
    if (!this.frames) {
      this.frames = existsSync(this.dir)
        ? readdirSync(this.dir)
            .filter((f) => f.endsWith('.v8.gz'))
            .map((f) => Number(f.split('.')[0]))
            .sort((a, b) => a - b)
        : [];
    }
    return this.frames;
  }

  /** The latest cached frame k with after < k < before (strictly: the frame `before` is still run, so its picture is drawn). */
  best(after: number, before: number): number {
    if (!this.read) return -1;
    let k = -1;
    for (const f of this.list()) if (f > after && f < before) k = f;
    return k;
  }

  load(m: Machine, frame: number): Record<string, unknown> {
    const { records, extra } = deserialize(gunzipSync(readFileSync(resolve(this.dir, `${frame}.v8.gz`)))) as { records: Record<string, unknown>[]; extra: Record<string, unknown> };
    loadState(m, stateFrom(m, records));
    return extra;
  }

  has(frame: number): boolean {
    return this.read && this.list().includes(frame);
  }

  save(m: Machine, frame: number, extra: Record<string, unknown> = {}) {
    if (!this.write || (this.read && this.list().includes(frame))) return;
    mkdirSync(this.dir, { recursive: true });
    const body = gzipSync(serialize({ records: stateRecords(m, saveState(m, true)), extra }), { level: 6 });
    const file = resolve(this.dir, `${frame}.v8.gz`);
    writeFileSync(file + '.tmp', body);
    renameSync(file + '.tmp', file); // another process reading the folder never sees half a file
    this.list().push(frame);
    this.frames!.sort((a, b) => a - b);
  }
}
