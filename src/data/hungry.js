// The Hungry King's uniques and fusions. Two builds: Feast (cooks make snacks for him and the army) and Gluttony (huge eaters).
// Merged into the pieces export by pieces.js.
import { V, def, aura, growBuff, lv } from './pieceKit.js?v=4d5cba4';

export const hungryPieces = {};
const t = (id, name, icon, tier, kind, desc, vis, rest) => { hungryPieces[id] = def(id, name, icon, tier, kind, desc, vis, rest); };
const KO = (cost) => ({ shop: true, kingOnly: 'hungry', cost });
const L = { lineage: 'hungry' };

const SNACKS = ['almond', 'banana'];
const FINE = ['almond', 'banana', 'jaboticaba', 'coconut'];
/** After a won fight, with chance `chance`, set a food on an empty hex beside this piece. */
const cooks = (chance, menu = SNACKS) => (g, o) => { if (g.rand() < chance) g.spawnBeside(o, menu[Math.floor(g.rand() * menu.length)]); };
/** Count this piece's own kills; after a won fight with `need` or more, it brings a snack home. */
const hunts = (need) => ({ kill: (g, o, e, src) => { if (src === o) o.mem.k = (o.mem.k || 0) + 1; }, roundWon: (g, o) => { if ((o.mem.k || 0) >= need) cooks(1)(g, o); } });

t('butcher', 'Royal Butcher', '🔪', 1, 'hero', 'Chops up the nearest foe. If it gets 5 or more kills in a fight, it brings home a snack afterwards.', V('cylinder', 0xb0605a, 0xf0e8e0, 1.0, 0.45),
  { ...KO(45), solid: true, stats: { hp: 130, dmg: 11, range: 1.6, rate: 1.1 }, attack: { type: 'melee', cleave: 1 }, hooks: hunts(5), tags: ['melee', 'blood'] });
t('royal_cook', 'Royal Cook', '🍳', 1, 'buff', 'Heroes next to the cook attack 10% faster. After each won fight, 35% chance to serve a snack onto an empty hex beside it.', V('cylinder', 0xf4f0e6, 0xe86a3a, 1.0, 0.4),
  { ...KO(24), stats: { hp: 60 }, adj: { to: 'all', stats: { rate: 0.1 }, kinds: ['hero'] }, hooks: { roundWon: cooks(0.35) }, tags: ['buff'] });
t('stew_pot', 'Bubbling Cauldron', '🍲', 1, 'trap', 'Boiling stew splashes every foe that comes close.', V('cylinder', 0x3a3a44, 0xe8903a, 0.7, 0.5),
  { ...KO(21), stats: { hp: 60, dmg: 4, range: 2 }, act: aura({ every: 1, dmg: true, color: 0xe8903a, flyers: false }), tags: ['trap', 'fire'] });
t('glutton', 'Glutton', '🍖', 1, 'hero', 'A very large, very slow brawler. Every kill of his own heals him.', V('sphere', 0xc88a60, 0x8a3a2a, 1.1, 0.55),
  { ...KO(54), solid: true, leash: 1.4, stats: { hp: 260, dmg: 9, range: 1.6, rate: 0.8 }, attack: { type: 'melee', cleave: 2 }, hooks: { kill: (g, o, e, src) => { if (src === o) g.healPiece(o, 14); } }, tags: ['melee', 'beast'] });

// ---- Feast
t('hellfire_cauldron', 'Hellfire Cauldron', '🔥', 2, 'trap', 'A roaring cauldron: wide splashes that set foes on fire.', V('cylinder', 0x2a2228, 0xff5a1a, 0.9, 0.58),
  { ...L, stats: { hp: 110, dmg: 9, range: 2.8 }, act: aura({ every: 0.8, dmg: true, status: { burn: 6, dur: 3 }, color: 0xff6a1a, flyers: false }), tags: ['trap', 'fire'] });
t('banquet_table', 'Banquet Table', '🍽️', 2, 'buff', 'A long table covering 2 hexes: neighbouring heroes +25% health and +15% damage. After each won fight, 60% chance of a snack.', V('box', 0x8a5a34, 0xffe0a0, 0.6, 0.55),
  { ...L, shape: [[0, 0], [1, 0]], stats: { hp: 90 }, adj: { to: 'all', stats: { hp: 0.25, dmg: 0.15 }, kinds: ['hero'] }, hooks: { roundWon: cooks(0.6) }, tags: ['buff'] });
t('grand_feast', 'The Grand Feast', '🍗', 3, 'buff', 'Everything touching the feast: +30% damage, +20% speed, +30% health. After every won fight it serves a fine food.', V('box', 0xb08030, 0xffd34d, 0.9, 0.7),
  { ...L, shape: [[0, 0], [1, 0], [0, 1]], stats: { hp: 160 }, adj: { to: 'all', stats: { dmg: 0.3, rate: 0.2, hp: 0.3 } }, hooks: { roundWon: cooks(1, FINE) }, tags: ['buff'] });

// ---- Gluttony
t('iron_belly', 'Iron Belly', '🛡️', 2, 'hero', 'A wall of a man. Takes 25% less damage; touching the king, the king takes 10% less.', V('sphere', 0x8a8a94, 0xc88a60, 1.3, 0.62),
  { ...L, solid: true, leash: 1.2, stats: { hp: 620, dmg: 13, range: 1.7, rate: 0.9 }, attack: { type: 'melee', cleave: 2 }, onDamaged: (g, p, s, d) => d * 0.75, kingBuff: { armor: 0.1 }, tags: ['melee', 'beast'] });
t('carver', 'Master Carver', '🗡️', 2, 'hero', 'Two cleavers, cutting three foes at once. 4 kills in a fight earns a snack.', V('cylinder', 0xa03a34, 0xe8e8f0, 1.3, 0.48),
  { ...L, solid: true, leash: 3.0, stats: { hp: 230, dmg: 21, range: 1.8, rate: 1.5 }, attack: { type: 'melee', cleave: 3 }, hooks: hunts(4), tags: ['melee', 'blood'] });
t('devourer', 'The Devourer', '👹', 3, 'hero', 'Eats the battlefield: cleaves 5, and every kill of its own heals it and adds 3% damage for the fight (up to +150%).', V('sphere', 0x7a2a3a, 0xffb05a, 1.9, 0.7),
  { ...L, solid: true, leash: 3.6, stats: { hp: 1100, dmg: 38, range: 2.1, rate: 1.3 }, attack: { type: 'melee', cleave: 5 },
    hooks: { kill: (g, o, e, src) => { if (src === o) { o.mem.kg = (o.mem.kg || 0) + 1; g.healPiece(o, lv(o, 20)); } }, tick: (g, o) => growBuff(o, 'dmg', Math.min(1.5, 0.03 * (o.mem.kg || 0)), 'kg') }, tags: ['melee', 'beast', 'blood'] });

export const hungryRecipes = [
  { a: 'stew_pot', b: 'fire_oil', out: 'hellfire_cauldron' },
  { a: 'royal_cook', b: 'coin_pot', out: 'banquet_table' },
  { ins: ['hellfire_cauldron', 'banquet_table', 'royal_cook'], out: 'grand_feast' },
  { a: 'glutton', b: 'iron_charm', out: 'iron_belly' },
  { a: 'butcher', b: 'whetstone', out: 'carver' },
  { ins: ['iron_belly', 'carver', 'glutton'], out: 'devourer' },
];
