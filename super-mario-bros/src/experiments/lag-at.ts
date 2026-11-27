// Which capture frames lagged (FCEUX's lag flag), to set beside sync.ts's bad frames.
//   node --experimental-strip-types --no-warnings src/experiments/lag-at.ts
import { readCapture } from '../capture.ts';
const lag: number[] = [];
for (const c of readCapture()) if (c.lagged) lag.push(c.frame);
console.log(lag.join(' '));
