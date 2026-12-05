/**
 * The game's font on screen (text-tiles.ts at frame 29000; the converter $FAA9, PRG 1FAA9):
 * ASCII 'A'-'Z' → tile $D2-$EB, '0'-'9' → $EC-$F5, '.' → $F6, ',' → $FA, '-' → $F7, '!' → $FB,
 * 'o' → $61, ' ' → $00 (the message printer writes $FF for it, $FD77).
 */
export const tileChar = (t: number) =>
  t >= 0xd2 && t <= 0xeb ? String.fromCharCode(65 + t - 0xd2)
  : t >= 0xec && t <= 0xf5 ? String.fromCharCode(48 + t - 0xec)
  : t === 0xf6 ? '.' : t === 0xfa ? ',' : t === 0xf7 ? '-' : t === 0xfb ? '!' : t === 0xff ? ' ' : '·';
