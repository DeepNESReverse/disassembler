/**
 * The eight stages as maps: out/levels/maps.json + the PNGs (the field, 192 px high: the
 * nametable's rows 6-29 under the status bar), named as the stage cards name them. A stage with
 * stairs (layout.ts LAYERED: Gayler's City Group, Jakko's Army) is one piece a section, laid out
 * floor over floor as its stairs join them; the others one strip.
 *   node --experimental-strip-types --no-warnings src/maps.ts
 */
import { mkdirSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { cardText, stage, NAMES } from './level.ts';
import { render } from './render.ts';
import { layout } from './layout.ts';
import { isMain } from '../libs/kit/src/game.ts';

export const STAGES = 8;

/** Page level n (1…) of a stage index ($EE). */
export function placeOf(s: number): { n: number } | null {
  return s >= 0 && s < STAGES ? { n: s + 1 } : null;
}

export function build(out = 'out/levels') {
  mkdirSync(out, { recursive: true });
  for (const f of readdirSync(out)) if (/^stage-\d\d(-s\d+)?\.png$/.test(f)) unlinkSync(`${out}/${f}`);
  const levels = [];
  for (let n = 0; n < STAGES; n++) {
    const s = stage(n);
    const { w, h, pixels } = render(s);
    const id = `stage-${String(n).padStart(2, '0')}`;
    // The name alone: the page puts "Stage n map" before it already.
    const label = NAMES[n];
    const lay = layout(n);
    let pieces, W = w, H = h, sections;
    if (!lay) {
      writeFileSync(`${out}/${id}.png`, encodePng(pixels, w, h));
      pieces = [{ id, label, src: `${id}.png`, x: 0, y: 0, w, h }];
    } else {
      pieces = lay.pieces.map((p) => {
        const pw = p.to - p.from;
        const cut = new Uint32Array(pw * h);
        for (let y = 0; y < h; y++) cut.set(pixels.subarray(y * w + p.from, y * w + p.to), y * pw);
        const pid = `${id}-s${p.k}`;
        writeFileSync(`${out}/${pid}.png`, encodePng(cut, pw, h));
        return { id: pid, label: `${label} — ${p.name}`, src: `${pid}.png`, x: p.x, y: p.y, w: pw, h, section: p.k, from: p.from };
      });
      W = lay.w;
      H = lay.h;
      sections = lay.pieces.map((p) => p.name);
    }
    levels.push({
      n: n + 1,
      label,
      stage: n,
      name: NAMES[n],
      card: cardText(n),
      w: W,
      h: H,
      tops: [0],
      halves: s.route.length,
      pages: s.pages.length,
      ...(sections ? { sections } : {}),
      pieces,
      next: n + 1 < STAGES ? [NAMES[n + 1]] : [],
    });
    console.log(`Stage ${n + 1}, ${label}: ${W}×${H}${lay ? `, ${pieces.length} sections` : ''}, ${s.route.length} halves of ${s.pages.length} pages; card ${cardText(n).join(' / ')}`);
  }
  writeFileSync(`${out}/maps.json`, JSON.stringify({ levels }, null, 1) + '\n');
}

if (isMain(import.meta.url)) build();
