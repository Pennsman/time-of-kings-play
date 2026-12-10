// Time of Kings: fixed-seed enemy timeline, 0..125 s. Deterministic.
import { makeRng } from '../sim/rng.js?v=51cd872';

const A = Math.PI / 180;
// Consistent flank angles (radians). 0 = +x.
const MAIN = [200 * A, 320 * A, 80 * A];   // raiders/brutes/captains rotate over these three gates
const ROT = { slinger: [260 * A, 20 * A], mage: [150 * A, 330 * A], wraith: [40 * A, 230 * A], bomber: [100 * A, 300 * A], necro: [60 * A, 250 * A] };

// id, start, end, interval, base count, extra count per 10 s, angles (null = MAIN), spread (rad)
const SCHEDULE = [
  ['raider',   0.5, 123, 2.6, 1, 0.8, null, 0.35],
  ['slinger', 10,   120, 5.5, 1, 0.55, ROT.slinger, 0.3],
  ['brute',   18,   122, 9,   1, 0.35, null, 0.2],
  ['assassin', 26,  118, 7.5, 1, 0.45, [135 * A], 0.12],       // always from the south-west flank
  ['mage',    36,   120, 10,  1, 0.3, ROT.mage, 0.25],
  ['sapper',  46,   122, 8,   1, 0.5, null, 0.45],
  ['wraith',  56,   122, 8,   1, 0.4, ROT.wraith, 0.3],
  ['captain', 68,   122, 14,  1, 0.2, null, 0.15],
  ['warlock', 82,   120, 17,  1, 0.12, [270 * A, 100 * A], 0.15],
  // v2 types (appended last so earlier types keep their random draws)
  ['shieldbearer', 30, 121, 11, 1, 0.25, null, 0.2],
  ['bomber',  52,   122, 12,  1, 0.3, ROT.bomber, 0.3],
  ['necromancer', 74, 120, 20, 1, 0.1, ROT.necro, 0.15],
  ['ogre',    88,   121, 16,  1, 0.1, null, 0.15],
];
// colossus bosses: single spawns (plus a heavy escort of raiders handled by the raider schedule)
const BOSSES = [[98, 0], [118, 180 * A]];

export function buildTimeline() {
  const rng = makeRng(20240601);
  const out = [];
  SCHEDULE.forEach(([id, t0, t1, every, base, grow, angs, spread], si) => {
    let gi = 0;
    for (let t = t0; t <= t1; t += every, gi++) {
      const n = Math.round(base + grow * (t - t0) / 10 + rng.range(-0.3, 0.3));
      const ang0 = angs ? angs[gi % angs.length] : MAIN[(gi + si) % MAIN.length];
      for (let j = 0; j < Math.max(1, n); j++) {
        const off = n > 1 ? (j / (n - 1) - 0.5) * 2 * spread : 0;
        out.push({ t: Math.min(124.9, +(t + j * 0.25 + rng.range(0, 0.15)).toFixed(3)), id, ang: +(ang0 + off).toFixed(4), a0: +ang0.toFixed(4), wv: si * 1000 + gi });
      }
    }
  });
  for (const [t, ang] of BOSSES) out.push({ t, id: 'colossus', ang, a0: ang, wv: 90000 + (t | 0) });
  out.sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : a.id > b.id ? 1 : a.ang - b.ang));
  return out;
}

/** Debug helper: per-10 s bucket of spawn count + total hp (given enemy defs). */
export function timelineTable(timeline, enemies) {
  const rows = [];
  for (let b = 0; b < 13; b++) {
    const lo = b * 10, hi = lo + 10, list = timeline.filter(s => s.t >= lo && s.t < hi);
    rows.push({ from: lo, to: hi, count: list.length, hp: list.reduce((a, s) => a + enemies[s.id].hp + (enemies[s.id].shield || 0), 0), types: [...new Set(list.map(s => s.id))].join(',') });
  }
  return rows;
}
