import { pieces } from './pieces.js?v=c0c520c';
import { enemies as baseEnemies } from './enemies.js?v=c0c520c';
import { recipes } from './recipes.js?v=c0c520c';
import { buildTimeline } from './waves.js?v=c0c520c';
// Global difficulty knobs (tuned with tests/bot.mjs)
export const TUNE = { hp: 2.2, dmg: 1.5, density: 1.8 };
const enemies = {};
for (const [id, d] of Object.entries(baseEnemies)) enemies[id] = { ...d, hp: Math.round(d.hp * TUNE.hp), dmg: d.dmg * TUNE.dmg, bounty: d.bounty };
function dense(tl) {
  const out = []; let acc = 0;
  for (let i = 0; i < tl.length; i++) {
    out.push(tl[i]); acc += TUNE.density - 1;
    while (acc >= 1) { acc -= 1; out.push({ ...tl[i], t: tl[i].t + 0.35, ang: tl[i].ang + ((i % 2) ? 0.12 : -0.12) }); }
  }
  return out.sort((a, b) => a.t - b.t);
}
export const data = { pieces, enemies, recipes, timeline: dense(buildTimeline()) };
