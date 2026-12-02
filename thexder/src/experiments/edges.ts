// Each map's two edge columns beside the next one's first two ("#" wall): only rows $0E-$0F are open.
import { mapCells, COLUMNS, ROWS } from '../level.ts';
const col = (map: number, c: number) => [...Array(ROWS)].map((_, r) => (mapCells(map)[r * COLUMNS + c] ? '#' : '.')).join('');
for (let m = 0; m < 5; m++) {
  const n = (m + 1) % 5;
  console.log(`map ${m + 1} right  ${col(m, 254)}\n        ${col(m, 255)}\nmap ${n + 1} left   ${col(n, 0)}\n        ${col(n, 1)}\n`);
}
