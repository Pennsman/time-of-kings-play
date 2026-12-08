import { pieces } from './pieces.js?v=2649e76';
import { enemies as baseEnemies } from './enemies.js?v=2649e76';
import { recipes } from './recipes.js?v=2649e76';
import { buildTimeline } from './waves.js?v=2649e76';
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
export const data = { pieces, enemies, recipes, timeline: dense(buildTimeline()) };
