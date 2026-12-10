import { pieces } from './pieces.js?v=45ef186';
import { enemies as baseEnemies } from './enemies.js?v=45ef186';
import { recipes } from './recipes.js?v=45ef186';
import { buildTimeline } from './waves.js?v=45ef186';
import { kings } from './kings.js?v=45ef186';
import { relics } from './relics.js?v=45ef186';
import { boons } from './boons.js?v=45ef186';
import { buildRelicPieces } from './relicPieces.js?v=45ef186';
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
  const opening = [-0.25, 0, 0.25, 0.5].map((o, i) => ({ t: 0, id: 'raider', ang: base + o, a0: base, wv: 'open', dist: 6.5 + (i % 2) * 0.8, hpMul: 1 }));
  // Early spawns start close and step out to the full spawn distance, so arrivals follow the opening wave without a lull.
  for (const s of tl) { const sp = baseEnemies[s.id]?.speed || 1.6, d = 6.5 + 0.25 * sp * s.t; if (d < 15 && !s.dist) s.dist = +d.toFixed(2); }
  return [...opening, ...tl];
}
// Kill gold is normalised per 5 s window of the timeline: enemy count and bounty both climb, but the gold a window can pay grows only gently
// (WIN_GOLD = base + step * windowIndex), split between its enemies by their bounties. Each slot's `gold` is a float; the sim carries fractions.
export const WIN_GOLD = { base: 20, step: 5, win: 5 };
function priceSlots(tl) {
  const wins = new Map();
  for (const s of tl) { const w = Math.floor(s.t / WIN_GOLD.win); const raw = enemies[s.id]?.bounty ?? 1; s.w = w; s.raw = raw; wins.set(w, (wins.get(w) || 0) + raw); }
  for (const s of tl) { s.gold = (WIN_GOLD.base + WIN_GOLD.step * s.w) * s.raw / wins.get(s.w); }
  return tl;
}
// Melee heroes defend a full circle and roam a leash zone (radius `leash`, centred a little in front of home). Guards roam little, brave types roam far.
export const LEASH_MAX_RANGE = 2.6;
const BRAVE = new Set(['warlord_cleaver', 'wolf_pup', 'dire_wolf', 'pack_leader', 'cinder_hound', 'werewolf', 'crusader', 'blood_knight', 'thunder_knight', 'duelist', 'captain', 'fenrir', 'bone_colossus', 'war_champion', 'berserker']);
for (const [id, d] of Object.entries(pieces)) {
  if (d.attack?.type === 'melee' && (d.stats?.range ?? 9) <= LEASH_MAX_RANGE) {
    d.arc = 360;
    d.leash = d.leash ?? (BRAVE.has(id) ? 3.2 : (d.tags?.includes('tank') || (d.stats.hp ?? 0) >= 300) ? 1.2 : 2.0);
  }
}
// Items are fragile: buffs, auras and economy pieces die in a hit or two, so tuck them away behind the line.
for (const [id, d] of Object.entries(pieces)) {
  if (!d.stats || d.attack || d.solid) continue;
  if (d.kind === 'item' || d.kind === 'buff' || d.kind === 'aura') d.stats.hp = Math.max(4, Math.round(d.stats.hp * 0.15));
}
if (pieces.coin_pot) pieces.coin_pot.stats.hp = 5;
// Fighters, turrets and walls are mortal too: a starting Mage falls to 4 raider hits, a Knight to 10.
export const BODY_HP = 0.3;
for (const d of Object.values(pieces)) {
  if (!d.stats?.hp || !(d.attack || d.solid || d.kind === 'hero' || d.kind === 'turret')) continue;
  d.stats.hp = Math.max(8, Math.round(d.stats.hp * BODY_HP));
}
pieces.mage.stats.hp = 17; pieces.knight.stats.hp = 42;
Object.assign(pieces, buildRelicPieces(relics)); // added after the health scaling above: relic bodies use their own numbers
// Walls are built to be chewed on: real health, plus armor that is subtracted from every hit. [hp, armor]
const WALLS = {
  barricade: [130, 1], thorn_bush: [60, 1], spike_wall: [160, 2], iron_gate: [320, 3], razor_gate: [450, 3], bramble_wall: [180, 1], glacier_wall: [210, 2], thorn_bulwark: [220, 2],
  seedling: [40, 1], thicket: [260, 1], endless_forest: [800, 3], iron_rose: [190, 2],
  relic_briar_crown: [180, 1], relic_mason_trowel: [260, 2], relic_kings_rampart: [380, 3], relic_cursed_idol: [120, 1], relic_briar_heart: [170, 1],
};
for (const [id, [hp, armor]] of Object.entries(WALLS)) { const d = pieces[id]; if (d) d.stats = { ...d.stats, hp, armor }; }
export const data = { healScale: 0.4, pieces, enemies, recipes, kings, relics, boons, timeline: priceSlots(withOpening(dense(buildTimeline()))) };
