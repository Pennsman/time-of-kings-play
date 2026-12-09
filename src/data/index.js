import { pieces } from './pieces.js?v=2804bbf';
import { enemies as baseEnemies } from './enemies.js?v=2804bbf';
import { recipes } from './recipes.js?v=2804bbf';
import { buildTimeline } from './waves.js?v=2804bbf';
import { kings } from './kings.js?v=2804bbf';
import { relics } from './relics.js?v=2804bbf';
import { boons } from './boons.js?v=2804bbf';
// Global difficulty knobs (tuned with tests/bot.mjs). Early seconds are gentler: the ramp reaches full strength at RAMP seconds.
export const TUNE = { hp: 1.9, dmg: 1.2, density: 1.6, ramp: 75 };
const ramp = (t, full) => 1 + (full - 1) * Math.min(1, t / TUNE.ramp);
const enemies = {};
for (const [id, d] of Object.entries(baseEnemies)) enemies[id] = { ...d, dmg: d.dmg * TUNE.dmg };
function dense(tl) {
  const out = []; let acc = 0;
  for (let i = 0; i < tl.length; i++) {
    const hpMul = ramp(tl[i].t, TUNE.hp);
    out.push({ ...tl[i], hpMul }); acc += ramp(tl[i].t, TUNE.density) - 1;
    while (acc >= 1) { acc -= 1; out.push({ ...tl[i], hpMul, t: tl[i].t + 0.35, ang: tl[i].ang + ((i % 2) ? 0.12 : -0.12) }); }
  }
  return out.sort((a, b) => a.t - b.t);
}
// Opening wave: a few raiders already stand ~6 units out when the round loads (they reach the king ~3 s after Start),
// all from the first flank, so the player can see where to build.
function withOpening(tl) {
  const first = tl.find((e) => e.id === 'raider') || tl[0]; const base = first.ang;
  const opening = [-0.25, 0, 0.25, 0.5].map((o, i) => ({ t: 0, id: 'raider', ang: base + o, dist: 6.5 + (i % 2) * 0.8, hpMul: 1 }));
  return [...opening, ...tl];
}
export const data = { pieces, enemies, recipes, kings, relics, boons, timeline: withOpening(dense(buildTimeline())) };
