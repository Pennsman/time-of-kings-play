// Food: consumables that an adjacent hero eats when a fight starts, keeping the buff for good.
// The sapling (Thorn King) fuses with a food instead and grows into that food's tree.
import { V, def, base } from './pieceKit.js?v=4d5cba4';

/** stat: what one portion gives. `fits(def)` says whether a piece can use it; a buff that does not fit is kept but dormant and hidden. */
const melee = (d) => d.attack?.type === 'melee' && (d.stats?.range ?? 9) <= 2.6;
const body = (d) => d.kind === 'hero' || d.kind === 'turret' || d.kind === 'wall';
export const FOODS = {
  almond: { name: 'Almonds', icon: '🌰', rarity: 0, cost: 8, per: 8, text: (n) => `+${8 * n} health`, fits: body },
  banana: { name: 'Banana', icon: '🍌', rarity: 0, cost: 8, per: 0.1, text: (n) => `+${10 * n}% move speed`, fits: melee },
  jaboticaba: { name: 'Jaboticabas', icon: '🍇', rarity: 1, cost: 12, per: 0.2, text: (n) => `+${20 * n}% damage`, fits: (d) => (d.stats?.dmg || 0) > 0 },
  coconut: { name: 'Coconut', icon: '🥥', rarity: 2, cost: 14, per: 1, minRound: 4, text: (n) => `+${n} armor`, fits: body },
  avocado: { name: 'Avocado', icon: '🥑', rarity: 3, cost: 18, per: 0.02, minRound: 6, text: (n) => `regrows ${2 * n}% health per second`, fits: body },
  coffee: { name: 'Coffee Bean', icon: '☕', rarity: 4, cost: 20, per: 0.15, minRound: 8, text: (n) => `+${15 * n}% rate`, fits: (d) => !!d.attack || (d.stats?.rate || 0) > 0 },
};
/** The portions in `stacks` that this piece can actually use: [[key, count]]. */
export const usableFood = (d, stacks) => Object.entries(stacks || {}).filter(([k, n]) => n > 0 && FOODS[k]?.fits(d));

const TREES = {
  almond: ['almond_tree', 'Almond Tree', 0xf2c6d8, 0x8a5a3a],
  banana: ['banana_tree', 'Banana Plant', 0x5aaa3a, 0xffdd44],
  jaboticaba: ['jaboticaba_tree', 'Jaboticaba Tree', 0x3a7a30, 0x4a1a52],
  coconut: ['coconut_palm', 'Coconut Palm', 0x3a9a4a, 0x7a5230],
  avocado: ['avocado_tree', 'Avocado Tree', 0x2f6a2a, 0x9ac84a],
  coffee: ['coffee_tree', 'Coffee Tree', 0x1f5a30, 0xd0332a],
};
export const TREE_IDS = Object.values(TREES).map((t) => t[0]);

export const foodPieces = {};
export const foodRecipes = [];
for (const [key, f] of Object.entries(FOODS)) {
  foodPieces[key] = def(key, f.name, f.icon, 1, 'food', `A hero touching it eats it when the fight starts and keeps ${f.text(1)} for good. If several heroes touch it, one is picked at random.`, V('orb', 0xc9a45a, 0xffffff, 0.5, 0.3),
    { ...base(f.cost), rarity: f.rarity, food: key, stats: { hp: 5 }, tags: ['buff'], ...(f.minRound ? { minRound: f.minRound } : {}) });
  const [id, name, leaf, fruit] = TREES[key];
  foodPieces[id] = def(id, name, '🌳', 2, 'wall', `A sturdy tree. Everything touching it enjoys two ${f.name} portions (${f.text(2)}) while it stands.`, V('cone', leaf, fruit, 1.6, 0.55),
    { solid: true, grants: { [key]: 2 }, stats: { hp: 150, armor: 1 }, tags: ['wall', 'plant'] });
  foodRecipes.push({ a: 'sapling', b: key, out: id });
}
foodPieces.sapling = def('sapling', 'Sapling', '🌱', 1, 'wall', 'A young tree that wants feeding. Place a food beside it and after the fight they grow into that food\'s tree. Heroes will not eat food that touches a sapling.', V('cone', 0x5a9a3a, 0xccee77, 0.7, 0.4),
  { ...base(10), kingOnly: 'thorn', solid: true, feedOn: true, stats: { hp: 30 }, tags: ['wall', 'plant'] });
