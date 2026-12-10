// Progress that outlives a run, modelled on Backpack Brawl: kings earn XP and level up (each level opens a chest of
// that king's cards), clearing rounds 5 / 10 / 15 gives chests, every round won adds a crown to a meter with chest
// thresholds, and cards of a piece are spent (more each time) to research it: a small boost in every future game.
// Pure data in, pure data out: no DOM, no storage.
import { makeRng } from './rng.js?v=45ef186';

export const KING_MAX_LEVEL = 15;
/** XP needed to go from `level` to the next one. */
export const xpToNext = (level) => 100 + 50 * (level - 1);
export const XP_PER_ROUND = 20;
export const XP_BONUS = { 10: 50, 15: 100 };
export const ROUND_CHESTS = { 5: 'bronze', 10: 'silver', 15: 'gold' };
export const CROWN_STEPS = [[10, 'bronze'], [25, 'bronze'], [45, 'silver'], [70, 'silver'], [100, 'gold']];
/** stacks: how many different pieces; n: cards of each. */
export const CHESTS = {
  bronze: { name: 'Bronze Chest', icon: '📦', stacks: 4, n: 4 },
  silver: { name: 'Silver Chest', icon: '🎁', stacks: 5, n: 7 },
  gold: { name: 'Gold Chest', icon: '🏆', stacks: 7, n: 10 },
  king: { name: 'King\'s Chest', icon: '👑', stacks: 5, n: 7 },
};
/** Cards needed for research level 1..5, by rarity: commons need more cards because they drop more often. */
const COSTS = [[4, 8, 14, 22, 32], [3, 6, 10, 16, 24], [2, 4, 7, 11, 16], [2, 3, 5, 8, 12]];
export const RESEARCH_MAX = 5;
const RARITY_WEIGHT = [10, 6, 3, 1.5, 0.7, 0.4];

export const freshProfile = () => ({ v: 1, kings: {}, cards: {}, levels: {}, chests: [], crowns: 0, step: 0, opened: 0 });
/** Accepts anything read back from storage. */
export function loadProfile(raw) { const p = freshProfile(); if (raw && raw.v === 1) for (const k in p) if (raw[k] != null) p[k] = raw[k]; return p; }
export const kingProgress = (profile, id) => profile.kings[id] || (profile.kings[id] = { xp: 0, level: 1 });

/** Pay out everything earned by clearing `round` with `king`. Returns what was gained, for the banner. */
export function awardRound(profile, king, round) {
  const got = { xp: 0, levels: 0, chests: [], crowns: 1 };
  const add = (type, k) => { profile.chests.push(k ? { type, king: k } : { type }); got.chests.push(type); };
  if (ROUND_CHESTS[round]) add(ROUND_CHESTS[round]);
  profile.crowns += 1;
  while (profile.step < CROWN_STEPS.length && profile.crowns >= CROWN_STEPS[profile.step][0]) add(CROWN_STEPS[profile.step++][1]);
  if (profile.step >= CROWN_STEPS.length) { profile.crowns -= CROWN_STEPS[CROWN_STEPS.length - 1][0]; profile.step = 0; }
  if (king) {
    const k = kingProgress(profile, king);
    got.xp = XP_PER_ROUND + (XP_BONUS[round] || 0);
    if (k.level < KING_MAX_LEVEL) k.xp += got.xp;
    while (k.level < KING_MAX_LEVEL && k.xp >= xpToNext(k.level)) { k.xp -= xpToNext(k.level); k.level++; got.levels++; add('king', king); }
    if (k.level >= KING_MAX_LEVEL) k.xp = 0;
  }
  return got;
}

/** Pieces that can be researched: everything the shop sells, except food. */
export const researchable = (d) => !!d && d.shop && !d.food && !d.relic;
export const researchCost = (d, level) => (level >= RESEARCH_MAX ? null : COSTS[Math.min(3, d.rarity || 0)][level]);

/** Open chest number i: returns [{id, n}] and adds the cards. A king's chest leans heavily on that king's own pieces. */
export function openChest(profile, i, data) {
  const chest = profile.chests[i]; if (!chest) return null;
  const spec = CHESTS[chest.type] || CHESTS.bronze, rng = makeRng(((++profile.opened) * 2654435761) >>> 0);
  const king = chest.king ? data.kings?.[chest.king] : null;
  const pool = Object.values(data.pieces).filter((d) => researchable(d) && (profile.levels[d.id] || 0) < RESEARCH_MAX && !(king && d.kingOnly && d.kingOnly !== chest.king)).map((d) => {
    let w = RARITY_WEIGHT[d.rarity || 0] ?? 1;
    if (d.kingOnly) w *= king ? 8 : 0.4;
    if (king?.favors && d.tags?.some((t) => king.favors.includes(t))) w *= 3;
    return { id: d.id, w };
  });
  const out = [];
  for (let s = 0; s < spec.stacks && pool.length; s++) {
    let x = rng() * pool.reduce((a, c) => a + c.w, 0), k = 0; for (; k < pool.length - 1; k++) { x -= pool[k].w; if (x < 0) break; }
    const { id } = pool.splice(k, 1)[0];
    const n = Math.max(1, Math.round(spec.n * (0.7 + rng() * 0.6) * ((data.pieces[id].rarity || 0) >= 2 ? 0.6 : 1)));
    profile.cards[id] = (profile.cards[id] || 0) + n; out.push({ id, n });
  }
  profile.chests.splice(i, 1);
  return out;
}

export function research(profile, id, data) {
  const d = data.pieces[id], level = profile.levels[id] || 0; if (!researchable(d)) return false;
  const cost = researchCost(d, level); if (cost == null || (profile.cards[id] || 0) < cost) return false;
  profile.cards[id] -= cost; profile.levels[id] = level + 1; return true;
}

/** A fused piece carries the average research of what went into it. */
export function researchLevel(profile, id, recipeFor, depth = 0) {
  const ins = recipeFor.get(id);
  if (!ins || depth > 6) return profile.levels[id] || 0;
  return Math.round(ins.reduce((a, x) => a + researchLevel(profile, x, recipeFor, depth + 1), 0) / ins.length);
}

/** The boost a piece gets at a research level: {dmg, rate, hp, effect (fractions; effect = what it gives neighbours or the king), armor (flat)}. */
export function researchBoost(d, level) {
  const b = {}; if (!level) return b;
  const odd = Math.ceil(level / 2), even = Math.floor(level / 2);
  if (d.kind === 'wall') { b.hp = 0.06 * odd; if (even) b.armor = even; }
  else if ((d.stats?.dmg || 0) > 0) { b.dmg = 0.05 * odd; if (even) b.rate = 0.03 * even; }
  else if (d.adj || d.kingBuff) { b.effect = 0.08 * odd; if (even) b.hp = 0.1 * even; }
  else { b.hp = 0.08 * odd; if (even) b.rate = 0.03 * even; }
  return b;
}
