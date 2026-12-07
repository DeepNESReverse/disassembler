/** The per-level helps (help.ts), by level number. */
import type { Help } from './help.ts';
import l2 from './level-2.ts';
import l3 from './level-3.ts';
import l4 from './level-4.ts';
import l5 from './level-5.ts';
import l6 from './level-6.ts';

export const HELPS: Record<number, Help> = { 2: l2, 3: l3, 4: l4, 5: l5, 6: l6 };
