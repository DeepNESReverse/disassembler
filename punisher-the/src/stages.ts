/**
 * The stages the bot's run (fceux/bot-drain.fm2, BOSS_DRAIN=8) plays, in its order (src/experiments/stages.ts off runs/ram-trace.bin, the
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
  { mission: 2, stage: 4, from: 33690, to: 49644, look: 36000, columns: 32 },
  { mission: 2, stage: 7, from: 49645, to: 65663, look: 52000, columns: 32 },
  // The bot of fceux/bot-drain.fm2 passed this door by: the map, with no run (the first run's look).
  { mission: 2, stage: 19, from: 65663, to: 65662, look: -1, columns: 6, side: true },
  { mission: 3, stage: 9, from: 67770, to: 83724, look: 70500, columns: 32 },
  { mission: 3, stage: 6, from: 83725, to: 100943, look: 86500, columns: 32 },
  { mission: 3, stage: 25, from: 94589, to: 96748, look: 95400, columns: 6, side: true },
  { mission: 4, stage: 13, from: 102630, to: 119064, look: 105000, columns: 32 },
  { mission: 4, stage: 16, from: 119065, to: 135203, look: 122000, columns: 32 },
  { mission: 5, stage: 0, from: 137730, to: 155003, look: 140500, columns: 32 },
  { mission: 5, stage: 23, from: 145709, to: 147988, look: 146500, columns: 6, side: true },
  { mission: 5, stage: 8, from: 155004, to: 171383, look: 158000, columns: 32 },
  { mission: 6, stage: 10, from: 173040, to: 189172, look: 176000, columns: 32 },
  { mission: 6, stage: 11, from: 189173, to: 205192, look: 192000, columns: 32 },
  { mission: 6, stage: 12, from: 205193, to: 221090, look: 208000, columns: 32 },
];

/** The stage a frame of the run plays, by `$0120` and the frame. */
export const playedAt = (f: number, stage: number) => PLAYED.find((p) => p.stage === stage && f >= p.from && f <= p.to);
