/**
 * How the walk is helped to reach one level's end (visit.ts calls these; one file per level,
 * `src/ends/level-<n>.ts`, its default export). Each help is backed by the cartridge's own end
 * condition, written in that file's doc comment and STATUS §2 ("Each level's end").
 */
import type { Run } from '../../libs/kit/src/run.ts';

export interface Help {
  /** Called on every instruction (the CPU address): jump over or answer a test (`m.nes.cpu.pc = …`). */
  exec?(run: Run, pc: number): void;
  /** Called once a frame after the walk's own pad (`b`, the pad bits: A $01, B $02, Select $04, Start $08,
   * Up $10, Down $20, Left $40, Right $80), from movie frame 489; returns the pad to hold. May poke RAM. */
  frame?(run: Run, b: number): number;
}
