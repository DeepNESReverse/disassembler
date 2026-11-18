/**
 * The stages the bot's run (fceux/bot-doors.fm2, BOSS_DRAIN=8) plays, in its order (src/experiments/stages.ts off runs/ram-trace.bin, the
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
  { mission: 1, stage: 3, from: 16633, to: 33403, look: 20000, columns: 32 },
  { mission: 1, stage: 21, from: 26569, to: 28728, look: 27400, columns: 6, side: true },
  { mission: 2, stage: 4, from: 34920, to: 50864, look: 37500, columns: 32 },
  { mission: 2, stage: 7, from: 50865, to: 68351, look: 53000, columns: 32 },
  { mission: 2, stage: 19, from: 54077, to: 56236, look: 54900, columns: 6, side: true },
  { mission: 3, stage: 9, from: 70470, to: 87552, look: 73000, columns: 32 },
  { mission: 3, stage: 27, from: 83237, to: 85396, look: 84000, columns: 6, side: true },
  { mission: 3, stage: 6, from: 87553, to: 104771, look: 90000, columns: 32 },
  { mission: 3, stage: 25, from: 98417, to: 100576, look: 99200, columns: 6, side: true },
  { mission: 4, stage: 13, from: 106470, to: 123732, look: 109000, columns: 32 },
  { mission: 4, stage: 18, from: 115397, to: 117556, look: 116200, columns: 6, side: true },
  { mission: 4, stage: 16, from: 123733, to: 141489, look: 126500, columns: 32 },
  { mission: 4, stage: 26, from: 131056, to: 133395, look: 131900, columns: 6, side: true },
  { mission: 5, stage: 0, from: 144030, to: 161472, look: 147000, columns: 32 },
  { mission: 5, stage: 23, from: 152177, to: 154456, look: 153000, columns: 6, side: true },
  { mission: 5, stage: 8, from: 161473, to: 177851, look: 164000, columns: 32 },
  { mission: 6, stage: 10, from: 179550, to: 196752, look: 182000, columns: 32 },
  { mission: 6, stage: 27, from: 186317, to: 188476, look: 187100, columns: 6, side: true },
  { mission: 6, stage: 11, from: 196753, to: 212712, look: 199500, columns: 32 },
  { mission: 6, stage: 12, from: 212713, to: 228670, look: 215500, columns: 32 },
];

/** The stage a frame of the run plays, by `$0120` and the frame. */
export const playedAt = (f: number, stage: number) => PLAYED.find((p) => p.stage === stage && f >= p.from && f <= p.to);
