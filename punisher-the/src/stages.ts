/**
 * The stages the bot's run plays, in its order (src/experiments/stages.ts off runs/ram-trace.bin, the
 * frames the camera `$C9/$CA` jumps): the stage `$0120`, the mission, the frames, a frame to take
 * the look (CHR banks, palette) from, and the 128-px columns the camera reaches (a stage's camera
 * stops at $F00: 32 columns, 4 096 px; a side room's at $200: 6 columns). A side room (`$011E` = $80,
 * through a door) lies inside the frames of the stage it is entered from.
 */
export interface Played {
  stage: number;
  mission: number;
  from: number;
  to: number;
  look: number;
  columns: number;
  side?: boolean;
}

export const PLAYED: Played[] = [
  { mission: 1, stage: 2, from: 690, to: 16632, look: 3000, columns: 32 },
  { mission: 1, stage: 3, from: 16633, to: 32632, look: 20000, columns: 32 },
  { mission: 2, stage: 4, from: 40440, to: 56353, look: 43000, columns: 32 },
  { mission: 2, stage: 7, from: 56354, to: 74072, look: 58000, columns: 32 },
  { mission: 2, stage: 19, from: 59758, to: 61917, look: 60500, columns: 6, side: true },
  { mission: 3, stage: 9, from: 84240, to: 100153, look: 87000, columns: 32 },
  { mission: 3, stage: 6, from: 100154, to: 117312, look: 103000, columns: 32 },
  { mission: 3, stage: 25, from: 110998, to: 113157, look: 111800, columns: 6, side: true },
  { mission: 4, stage: 13, from: 148500, to: 164513, look: 151000, columns: 32 },
  { mission: 4, stage: 16, from: 164514, to: 180752, look: 167000, columns: 32 },
  { mission: 5, stage: 0, from: 190020, to: 207272, look: 193000, columns: 32 },
  { mission: 5, stage: 23, from: 197977, to: 200255, look: 198800, columns: 6, side: true },
  { mission: 5, stage: 8, from: 207273, to: 223651, look: 210000, columns: 32 },
  { mission: 6, stage: 10, from: 243000, to: 259272, look: 246000, columns: 32 },
  { mission: 6, stage: 11, from: 259273, to: 275292, look: 262000, columns: 32 },
  { mission: 6, stage: 12, from: 275293, to: 291191, look: 278000, columns: 32 },
];

/** The stage a frame of the run plays, by `$0120` and the frame. */
export const playedAt = (f: number, stage: number) => PLAYED.find((p) => p.stage === stage && f >= p.from && f <= p.to);
