import { pieces } from './pieces.js?v=6e6af37';
import { enemies as baseEnemies } from './enemies.js?v=6e6af37';
import { recipes } from './recipes.js?v=6e6af37';
import { buildTimeline } from './waves.js?v=6e6af37';
import { kings } from './kings.js?v=6e6af37';
import { relics } from './relics.js?v=6e6af37';
import { boons } from './boons.js?v=6e6af37';
// Global difficulty knobs (tuned with tests/bot.mjs). Early seconds are gentler: the ramp reaches full strength at RAMP seconds.
export const TUNE = { hp: 1.0, dmg: 0.85, density: 1.6, ramp: 75 };
const ramp = (t, full) => 1 + (full - 1) * Math.min(1, t / TUNE.ramp);
// Each enemy type is stronger than the one before it: type k (by tier, then list order) gets +STEP*k hp and damage (2nd +20%, 3rd +40%, ...).
export const STEP = 0.2;
const order = Object.keys(baseEnemies).sort((a, b) => (baseEnemies[a].tier - baseEnemies[b].tier) || (Object.keys(baseEnemies).indexOf(a) - Object.keys(baseEnemies).indexOf(b)));
const typeMul = {}; order.forEach((id, i) => { typeMul[id] = 1 + STEP * i; });
const enemies = {};
for (const [id, d] of Object.entries(baseEnemies)) enemies[id] = { ...d, dmg: d.dmg * TUNE.dmg * typeMul[id] };
function dense(tl) {
  const out = []; let acc = 0;
  for (let i = 0; i < tl.length; i++) {
    const hpMul = ramp(tl[i].t, TUNE.hp) * (typeMul[tl[i].id] || 1);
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
