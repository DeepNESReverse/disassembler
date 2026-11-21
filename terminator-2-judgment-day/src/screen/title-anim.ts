/**
 * The title's animation played on the headless NES as fceux/boss-skin.lua plays it (keep the two alike; STATUS
 * §40). The frames (anim.json, src/screen/animate.ts): on a frame change the tiles that differ go into CHR ROM
 * (rom.writebyte in FCEUX, the cartridge's CHR here), and the attribute table is sent by the NMI in place of its
 * palette upload: at $C0E4 / $C0E9 (STA $2006, the address $3F00) A becomes $23C0 + 32 x half, and at its 32 STA
 * $2007 ($C0EF + 6k) the half's bytes — the palette in the PPU stays as the frame before left it. The table goes
 * in two halves, on two NMIs.
 * When: the title is a run of steps ($E0: 88, 90 … 98, 100, then — not on the first showing after power-on —
 * 66 … 82, most 140 frames long; src/experiments/title-e0.ts) and it fades out (then black, then THE STORY) as
 * 98 turns 100 on the first showing, 4 frames into 78 on the others (there the NMI stops its palette upload,
 * $67 = $FF, from the end of the fade). The exhale is cued so the cloud is full 8 frames before the fade: it starts
 * `lead` frames (+ 2 for the attribute table's two NMIs) before a cue's moment (CUES: the step and the frame into
 * it — past 140 runs into the next step), plays the timeline from its second step and, if the title stays (98 → 100
 * on the later showings), flies off left and waits for the next cue on frame 0.
 */
import type { Machine } from '../machine.ts';
import { onFn, rectsOf, type On } from './picture.ts';

export interface Anim { addrs: number[]; frames: { pat: string; attr: string }[]; timeline: [number, number][]; once?: boolean }

export const ATTR_SITES = Array.from({ length: 32 }, (_, k) => 0xc0ef + 6 * k);
/** [the step ($E0), the frame into it] at which the title goes on — the cloud is to be full then. */
export const CUES: [number, number][] = [[98, 140 - 8], [76, 144 - 8]];

/** Frames from the exhale's start to the full cloud: the holds before the grow's longest (its last) step. */
export function leadOf(timeline: [number, number][]) {
  let full = 1;
  for (let k = 1; k < timeline.length; k++) { if (timeline[k][1] > timeline[full][1]) full = k; if (timeline[k][1] < timeline[k - 1][1] && k > full) break; }
  let lead = 0; for (let k = 1; k < full; k++) lead += timeline[k][1];
  return { full, lead };
}

/** The frames after its start (shown, or its rectangle drawn) a screen's zones go on: after the game's own table. */
export const ZONE_SENDS = [5, 20];

/**
 * A screen's own colour zones sent over the game's (build-edits.ts `zones`): the attribute table through the NMI,
 * as the animation sends its frames' — 5 and 20 frames after the screen comes on, or after its rectangle is drawn
 * into its nametable (`where`: the head's goes into nametable 1 while John is shown — no flash of the game's colours
 * when it comes). The table waiting is dropped when its picture has gone (another rectangle in its nametable; one
 * told by its banks: not on), so it never lands on the next screen.
 */
export function hookAttrOnce(m: Machine, banks: On, attr: number[], where: { nt?: number; rectAt?: number } = {}) {
  const on = onFn(m, banks), nt = where.nt ?? 0, rects = where.rectAt === undefined ? null : rectsOf(m);
  const gone = () => (rects ? rects.at[nt] !== undefined && rects.at[nt] !== where.rectAt : !on());
  const before = m.hooks.exec;
  let t = -1, was = false, draws = rects?.draws[nt] ?? 0, want = false, half = -1;
  m.hooks.exec = (pc) => {
    before?.(pc);
    if (pc === 0xc0c0) {
      const now = on();
      if (now && !was) t = 0;
      was = now;
      if (rects && rects.draws[nt] !== draws) { draws = rects.draws[nt]; if (rects.at[nt] === where.rectAt) t = 0; }
      if (t >= 0) {
        t++;
        if (gone()) { t = -1; want = false; }
        else { if (ZONE_SENDS.includes(t)) want = true; if (t >= ZONE_SENDS[ZONE_SENDS.length - 1]) t = -1; }
      }
      if (want && half < 0) { half = 0; want = false; }
      return;
    }
    if (half < 0) return;
    if (pc === 0xc0e4 && m.peek(0xc0e4) === 0x8d) { if (gone()) { half = -1; return; } m.cpu.a = 0x23 + 4 * nt; return; }
    if (pc === 0xc0e9 && m.peek(0xc0e9) === 0x8d) { m.cpu.a = 0xc0 + 32 * half; return; }
    const k = ATTR_SITES.indexOf(pc);
    if (k >= 0 && m.peek(pc) === 0x8d) { m.cpu.a = attr[half * 32 + k]; if (k === 31) half = half === 0 ? 1 : -1; }
  };
}

/**
 * A screen's old sprites hidden (build-edits.ts `hideOwn`): before the NMI's OAM DMA ($C0DD) every sprite of those
 * palettes inside those areas gets Y $F8 (off the screen) in the game's OAM page ($0200).
 */
export function hookHideSprites(m: Machine, banks: On, rule: { palettes: number[]; areas: { x0: number; y0: number; x1: number; y1: number }[]; sprites?: { y: number; tile: number; attr: number; x: number }[] }) {
  const on = onFn(m, banks), before = m.hooks.exec;
  // (what it wrote last time: an entry the game has not written over since — it leaves unused ones as they were — is
  // hidden at the next DMA, so none stays once the picture has gone; fceux/boss-skin.lua's bike_wrote alike)
  const wrote = new Map<number, number[]>();
  m.hooks.exec = (pc) => {
    before?.(pc);
    if (pc !== 0xc0dd) return;
    // (while the picture is on, ours the game has not written over stay — it does not lay a still picture's sprites
    // again: hidden as stale, the bike's skin went from its second frame on; §57 — and once it has gone, hidden)
    const now = on(), keep = new Map<number, number>();
    for (const [o, e] of wrote) if (e.slice(0, 4).every((v, i) => m.ram[0x200 + o + i] === v)) { if (now) keep.set(o, e[4]); else m.ram[0x200 + o] = 0xf8; }
    wrote.clear();
    if (!now) return;
    for (const [o, k] of keep) { const s = rule.sprites![k]; wrote.set(o, [s.y, s.tile, s.attr, s.x, k]); }
    const used = new Set(keep.values());
    // (the slots found in OAM order: the first ones take the skin's sprites, the rest go off the screen)
    let k = 0;
    for (let n = 0; n < 64; n++) {
      if (keep.has(n * 4)) continue;
      const y = m.ram[0x200 + n * 4] + 1, a = m.ram[0x202 + n * 4], x = m.ram[0x203 + n * 4];
      if (y >= 0xf0 || !rule.palettes.includes(a & 3)) continue;
      if (!rule.areas.some((r) => x >= r.x0 && x < r.x1 && y >= r.y0 && y < r.y1)) continue;
      while (used.has(k)) k++;
      const s = rule.sprites?.[k];
      if (s) { m.ram[0x200 + n * 4] = s.y; m.ram[0x201 + n * 4] = s.tile; m.ram[0x202 + n * 4] = s.attr; m.ram[0x203 + n * 4] = s.x; wrote.set(n * 4, [s.y, s.tile, s.attr, s.x, k]); }
      else m.ram[0x200 + n * 4] = 0xf8;
      k++;
    }
  };
}

/**
 * Hooks the player in for a screen told by its banks; `want(nmi)` overrides the timeline (for checking single frames).
 * Two ways: cued off the title's steps (the smoke, below), or `once` — the timeline from the screen's first frame,
 * its last frame then kept (the stop-hand's finger). Returns the state.
 */
export function hookTitleAnim(m: Machine, anim: Anim, want?: (nmi: number) => number) { return hookAnim(m, anim, [0x16, 0x18], want); }
export function hookAnim(m: Machine, anim: Anim, banks: On, want?: (nmi: number) => number) {
  const screenOn = onFn(m, banks);
  const chr = m.cart.chr, chrStart = 16 + m.cart.prg.length;
  const st = { shown: 0, half: -1, attr: [] as number[], nmi: 0, step: 0, t: 0, e0: -1, e0t: 0, log: [] as string[] };
  const { lead } = leadOf(anim.timeline);
  const before = m.hooks.exec;
  const put = (n: number) => {
    const p = anim.frames[n].pat, q = anim.frames[st.shown].pat;
    anim.addrs.forEach((a, i) => {
      const s = p.substr(i * 32, 32);
      if (s === q.substr(i * 32, 32)) return;
      for (let b = 0; b < 16; b++) chr[a - chrStart + b] = parseInt(s.substr(b * 2, 2), 16);
    });
    st.shown = n;
    st.attr = Array.from({ length: 64 }, (_, i) => parseInt(anim.frames[n].attr.substr(i * 2, 2), 16));
    st.half = 0;
  };
  // Once a frame (at the NMI): the cue and the timeline, as the script's anim_tick.
  const tick = () => {
    if (!screenOn()) { if (st.shown !== 0) { put(0); st.half = -1; } st.step = 0; st.t = 0; st.e0 = -1; return; }
    const e0 = m.ram[0xe0];
    if (e0 !== st.e0) { st.e0 = e0; st.e0t = 0; } else st.e0t++;
    if (want) { const n = want(st.nmi); if (n !== st.shown && st.half < 0) put(n); return; }
    if (anim.once) {
      // From the screen's first frame: each step held its frames, the last one kept.
      st.t++;
      if (st.step < anim.timeline.length - 1 && st.t >= anim.timeline[st.step][1] && st.half < 0) {
        st.t = 0; st.step++;
        const n = anim.timeline[st.step][0];
        if (n !== st.shown) put(n);
      }
      return;
    }
    if (st.step === 0) {
      if (st.half < 0 && CUES.some(([s, at]) => e0 === s && st.e0t === at - lead - 2)) {
        st.step = 1; st.t = 0; put(anim.timeline[1][0]); st.log.push(`cue $E0 ${e0} +${st.e0t}`);
      }
      return;
    }
    st.t++;
    if (st.t >= anim.timeline[st.step][1] && st.half < 0) {
      st.t = 0; st.step = (st.step + 1) % anim.timeline.length;
      const n = anim.timeline[st.step][0];
      if (n !== st.shown) put(n);
    }
  };
  m.hooks.exec = (pc) => {
    before?.(pc);
    if (pc === 0xc0c0) { st.nmi++; tick(); return; }
    if (st.half < 0) return;
    if (pc === 0xc0e4 && m.peek(0xc0e4) === 0x8d) { m.cpu.a = 0x23; return; }
    if (pc === 0xc0e9 && m.peek(0xc0e9) === 0x8d) { m.cpu.a = 0xc0 + 32 * st.half; return; }
    const k = ATTR_SITES.indexOf(pc);
    if (k >= 0 && m.peek(pc) === 0x8d) {
      m.cpu.a = st.attr[st.half * 32 + k];
      if (k === 31) st.half = st.half === 0 ? 1 : -1;
    }
  };
  return st;
}
