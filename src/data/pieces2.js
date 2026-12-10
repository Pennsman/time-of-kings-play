// Time of Kings v2: new bases, fusions and king-only uniques. Merged into the pieces export by pieces.js.
// Themes: poison, shadow/souls, plant, machine, gem, beast, blood, storm, holy, fire, frost. Hook vocabulary: see docs/V2-CONTRACT.md.
import { rate, mines, aura, strike, thorns, merge, pulseHeal, V, def, base, growBuff, nbrBuff, addGold, healKing, rand, addSouls, distP, lv, guard, soulKill, soulPower, pulse } from './pieceKit.js?v=45ef186';

export const pieces2 = {};
const add = (d) => { pieces2[d.id] = d; };
const t = (id, name, icon, tier, kind, desc, vis, rest) => add(def(id, name, icon, tier, kind, desc, vis, rest));
const LINE2 = [[0, 0], [1, 0]], TRI = [[0, 0], [1, 0], [0, 1]], RHOMB = [[0, 0], [1, 0], [0, 1], [1, 1]];

// =====================================================================================================
// NEW SHOP BASES (tier 1)
// =====================================================================================================
t('venom_vial', 'Venom Vial', '🧪', 1, 'aura', 'Bubbling pool: adds 1 stack of poison (1.2 dmg/s each, up to 12) to ground enemies within 1.7 every 0.8 s.',
  V('cylinder', 0x55aa33, 0xccff66, 0.4, 0.45), { ...base(12), stats: { hp: 40, range: 1.7 }, act: aura({ every: 0.8, status: { poison: 1 }, color: 0x88dd33, flyers: false }), tags: ['trap', 'poison'] });
t('poison_darter', 'Blowgunner', '🪶', 1, 'hero', 'Fast tiny darts, each adds 1 stack of poison. Weak alone, deadly in a poison build.',
  V('cylinder', 0x4a8a3a, 0xccee55, 0.95, 0.38), { ...base(26), arc: 150, stats: { hp: 50, dmg: 6, range: 5.5, rate: 1.8 }, attack: { type: 'shot', speed: 15, status: { poison: 1 } }, tags: ['ranged', 'poison'] });
t('hex_totem', 'Hex Totem', '🕯️', 1, 'aura', 'Hexes enemies within 2.8 every 2.5 s: cursed foes take +20% damage and cannot heal.',
  V('prism', 0x553377, 0xbb66ff, 1.1, 0.35), { ...base(14), rarity: 1, stats: { hp: 45, range: 2.8 }, act: aura({ every: 2.5, status: { curse: 1, dur: 3 }, color: 0xaa55ff }), tags: ['support', 'shadow'] });
t('briar_patch', 'Briar Patch', '🌿', 1, 'trap', 'Thorny ground: 3 damage, 30% slow and 1 stack of bleed to ground enemies within 1.5 every 0.6 s.',
  V('cone', 0x2f7a2f, 0x66cc55, 0.35, 0.55), { ...base(10), stats: { hp: 45, dmg: 3, range: 1.5 }, act: aura({ every: 0.6, dmg: true, status: { bleed: 1, slow: 0.3, dur: 2 }, color: 0x55aa44, flyers: false }), tags: ['trap', 'plant'] });
t('healing_herb', 'Healing Herb', '🌱', 1, 'buff', 'Every 3 s heals every adjacent piece (heroes, walls, anything) for 5.',
  V('orb', 0x55bb55, 0xddffaa, 0.5, 0.35), { ...base(10), stats: { hp: 40 }, act: pulseHeal({ every: 3, amt: 5 }), tags: ['support', 'plant'] });
t('crossbow_turret', 'Crossbow Turret', '🔫', 1, 'turret', 'Bolted-down crossbow: 8 damage bolts at 1.2/s in a 110 degree arc, range 6. Sturdy for its price.',
  V('box', 0x887755, 0xccbb99, 0.7, 0.5), { ...base(16), arc: 110, stats: { hp: 70, dmg: 8, range: 6, rate: 1.2 }, attack: { type: 'shot', speed: 16 }, tags: ['ranged', 'machine'] });
t('gear_cog', 'Gear Cog', '⚙️', 1, 'buff', 'Neighbouring heroes and turrets work 12% faster.',
  V('cylinder', 0x778899, 0xffcc66, 0.45, 0.45), { ...base(12), stats: { hp: 45 }, adj: { to: 'all', stats: { rate: 0.12 }, kinds: ['hero', 'turret'] }, tags: ['buff', 'machine'] });
t('ruby', 'Ruby', '♦️', 1, 'buff', 'A fiery gem: neighbouring heroes and turrets deal +15% damage.',
  V('prism', 0xdd2244, 0xff8899, 0.55, 0.35), { ...base(12), stats: { hp: 40 }, adj: { to: 'all', stats: { dmg: 0.15 }, kinds: ['hero', 'turret'] }, tags: ['buff', 'gem'] });
t('sapphire', 'Sapphire', '💎', 1, 'buff', 'A cool gem: neighbouring heroes and turrets +15% range and spend 15% less mana. +8 mana pool.',
  V('prism', 0x3377dd, 0xaaddff, 0.55, 0.35), { ...base(14), rarity: 1, stats: { hp: 40 }, pool: 8, adj: { to: 'all', stats: { range: 0.15, manaCost: -0.15 }, kinds: ['hero', 'turret'] }, tags: ['buff', 'gem'] });
t('wolf_pup', 'Wolf Pup', '🐺', 1, 'hero', 'Quick biter: every bite adds a stack of bleed. Gains +12% damage per adjacent beast (max 3).',
  V('cone', 0x777788, 0xddddee, 0.7, 0.36), { ...base(25), arc: 120, stats: { hp: 60, dmg: 7, range: 1.5, rate: 2.0 }, attack: { type: 'melee', cleave: 1, status: { bleed: 1 } }, perAdj: { tag: 'beast', stats: { dmg: 0.12 }, max: 3 }, tags: ['melee', 'beast', 'blood'] });
t('blood_chalice', 'Blood Chalice', '🍷', 1, 'buff', 'Every enemy dying within 5 heals the king for 1.5. Neighbours +10% hp.',
  V('cylinder', 0x881122, 0xff4455, 0.6, 0.35), { ...base(14), rarity: 1, stats: { hp: 45 }, adj: { to: 'all', stats: { hp: 0.1 } },
    hooks: { kill: (g, o, e) => { if (distP(o, e) <= 5) healKing(g, lv(o, 1.5)); } }, tags: ['buff', 'blood'] });
t('bone_pile', 'Bone Pile', '🦴', 1, 'turret', 'Rattling bones throw splinters (6 dmg, 1.3/s, all around). Each nearby death adds a soul: +2% damage per soul (max 30%).',
  V('pyramid', 0xddd8c0, 0x667766, 0.5, 0.45), { ...base(14), stats: { hp: 50, dmg: 6, range: 5, rate: 1.3 }, attack: { type: 'shot', speed: 13 },
    hooks: { kill: soulKill(6), tick: soulPower({ per: 0.02, max: 0.3 }) }, tags: ['summon', 'shadow'] });

// =====================================================================================================
// POISON
// =====================================================================================================
t('toxic_archer', 'Toxic Archer', '☣️', 2, 'hero', 'Piercing arrows that add 2 stacks of poison per hit.', V('cylinder', 0x66aa33, 0xeeff77, 1.0, 0.42),
  { arc: 150, stats: { hp: 65, dmg: 10, range: 6.3, rate: 1.5 }, attack: { type: 'shot', speed: 14, pierce: 1, status: { poison: 2 } }, tags: ['ranged', 'poison'] });
t('viper_nest', 'Viper Nest', '🐍', 2, 'trap', 'Serpent mines: 11 damage and 2 poison stacks to ground enemies in range 1.2, every 0.6 s. 2 hexes.', V('cylinder', 0x336622, 0xaaff55, 0.35, 0.55),
  { shape: LINE2, stats: { hp: 60, dmg: 11, range: 1.2 }, act: mines({ trigger: 1.0, boom: 1.3, every: 0.6, status: { poison: 2 }, color: 0x88dd33 }), tags: ['trap', 'poison'] });
t('plague_doctor', 'Plague Doctor', '⚕️', 2, 'hero', 'Heals neighbours 8 per pulse, and a cloud around it adds 1 poison stack to enemies within 2.4 every 1.2 s.', V('prism', 0x887766, 0xbbdd66, 1.15, 0.44),
  { stats: { hp: 85, heal: 8, range: 2.4, rate: 0.9 }, attack: { type: 'heal' }, act: aura({ every: 1.2, status: { poison: 1 }, color: 0x99cc44, flyers: false }), tags: ['support', 'poison', 'holy'] });
t('viper_sniper', 'Viper Sniper', '🎯', 2, 'hero', 'Narrow 70 degree arc, range 9: 16-damage darts pierce 2 and add 3 poison stacks.', V('cylinder', 0x2f6633, 0xccff77, 1.25, 0.36),
  { arc: 70, stats: { hp: 60, dmg: 16, range: 9, rate: 1.0 }, attack: { type: 'shot', speed: 20, pierce: 2, status: { poison: 3 } }, tags: ['ranged', 'poison'] });
t('plaguebringer', 'Plaguebringer', '🦠', 3, 'hero', 'Three cursed, poisoned bolts per volley (poison 2, curse 3 s). +10% damage per adjacent poison piece (max 4).', V('cylinder', 0x446622, 0xbb88ff, 1.3, 0.46),
  { arc: 130, stats: { hp: 90, dmg: 12, range: 7, rate: 1.6 }, attack: { type: 'shot', shots: 3, speed: 16, pierce: 1, status: { poison: 2, curse: 1, dur: 3 } }, perAdj: { tag: 'poison', stats: { dmg: 0.1 }, max: 4 }, tags: ['ranged', 'poison', 'shadow'] });
t('pandemic', 'Pandemic', '🧫', 4, 'aura', 'A toxic fog (radius 3): 10 damage and 3 poison stacks every 0.6 s. Poisoned enemies that die spread 3 stacks to everything within 2.5. 3 hexes.', V('cylinder', 0x335511, 0xaaff44, 0.5, 0.7),
  { shape: TRI, stats: { hp: 130, dmg: 10, range: 3 }, act: aura({ every: 0.6, dmg: true, status: { poison: 3 }, color: 0x99dd33, flyers: false }),
    hooks: { kill: (g, o, e) => { if (!(e.poison > 0) || distP(o, e) > 9) return; for (const n of g.enemiesNear(e.x, e.z, 2.5)) if (n !== e && !n.dead) g.applyStatus?.(n, { poison: 3 }); } }, tags: ['trap', 'poison'] });

// =====================================================================================================
// SHADOW / SOULS
// =====================================================================================================
t('skeleton_knight', 'Skeleton Knight', '💀', 2, 'hero', 'Undead blocker: 13-damage swings cleaving 2. Each nearby death is a soul: +2.5% damage per soul (max 50%).', V('cylinder', 0xcfcbb5, 0x44ccaa, 1.1, 0.5),
  { solid: true, arc: 120, stats: { hp: 150, dmg: 13, range: 1.7, rate: 1.2 }, attack: { type: 'melee', cleave: 2 }, hooks: { kill: soulKill(7), tick: soulPower({ per: 0.025, max: 0.5 }) }, tags: ['summon', 'shadow'] });
t('bone_mage', 'Bone Mage', '🧙', 2, 'hero', 'Lobs 16-damage skull bolts (radius 1.6) that weaken enemies 25% for 3 s. +1.5% damage per soul (max 30%).', V('cone', 0x998899, 0x66ffcc, 1.2, 0.45),
  { arc: 220, stats: { hp: 60, dmg: 16, range: 6.2, rate: 0.9 }, attack: { type: 'lob', splash: 1.6, speed: 8, status: { weak: 0.25, dur: 3 } }, hooks: { kill: soulKill(8), tick: soulPower({ per: 0.015, max: 0.3 }) }, tags: ['caster', 'shadow'] });
t('shadowstalker', 'Shadowstalker', '🌘', 3, 'hero', 'Shadow knives (26 dmg, 1.8/s) at the foe nearest the king: they mark and curse. +10% damage per adjacent shadow piece (max 3).', V('cone', 0x1a1030, 0xaa66ff, 1.05, 0.4),
  { stats: { hp: 70, dmg: 26, range: 4.4, rate: 1.8 }, attack: { type: 'shot', speed: 22, target: 'king', status: { mark: true, curse: 1, dur: 3 } }, perAdj: { tag: 'shadow', stats: { dmg: 0.1 }, max: 3 }, tags: ['ranged', 'shadow'] });
t('soul_reaper', 'Soul Reaper', '⚰️', 3, 'hero', 'Tall scythe cleaving 4 for 20. Every death within 8 is a soul: +2.5% damage per soul (max 75%). 2 hexes.', V('box', 0x221133, 0x66ffcc, 1.7, 0.55),
  { shape: LINE2, solid: true, arc: 160, stats: { hp: 260, dmg: 20, range: 2.2, rate: 1.1 }, attack: { type: 'melee', cleave: 4 }, hooks: { kill: soulKill(8), tick: soulPower({ per: 0.025, max: 0.75 }) }, tags: ['summon', 'shadow'] });
t('lich_king', 'Lich King', '👑', 4, 'hero', 'Chain lightning of death (26 damage, 5 jumps, curses) plus a hex every 4 s that curses everything within 5.5. +2% damage per soul and +0.4% per soul harvested by the run (max 80%).', V('cone', 0x2a1a44, 0x66ffcc, 1.9, 0.55),
  { arc: 360, stats: { hp: 170, dmg: 26, range: 5.5, rate: 1.0 }, attack: { type: 'chain', jumps: 5, status: { curse: 1, dur: 3 } }, act: aura({ every: 4, status: { curse: 1, weak: 0.25, dur: 4 }, color: 0x66ffcc }),
    perAdj: { tag: 'shadow', stats: { dmg: 0.1 }, max: 3 }, hooks: { kill: soulKill(9), tick: soulPower({ per: 0.02, gper: 0.004, max: 0.8 }) }, tags: ['caster', 'shadow'] });

// =====================================================================================================
// PLANT
// =====================================================================================================
t('druid', 'Druid', '🍃', 2, 'hero', 'Heals neighbours 9 per pulse and roots (50% slow) enemies within 2.2 every 3 s.', V('prism', 0x77aa55, 0xeeffbb, 1.2, 0.44),
  { stats: { hp: 85, heal: 9, range: 2.2, rate: 0.9 }, attack: { type: 'heal' }, act: aura({ every: 3, status: { slow: 0.5, dur: 1.5 }, color: 0x66cc55, flyers: false }), tags: ['support', 'plant', 'holy'] });
t('bramble_wall', 'Bramble Wall', '🥀', 2, 'wall', 'Living 2-hex wall: 190 hp, stabs attackers back, and its thorns cut adjacent ground enemies (5 damage, bleed) every 0.7 s.', V('wall', 0x2f6a2f, 0x99dd55, 0.9, 0.6),
  { shape: LINE2, solid: true, stats: { hp: 190, dmg: 5, range: 1.4 }, onDamaged: thorns({ mulDmg: 0.8, flat: 3 }), act: aura({ every: 0.7, dmg: true, status: { bleed: 1, dur: 3 }, color: 0x66aa44, flyers: false }), tags: ['wall', 'plant', 'thorns'] });
t('bramble_archer', 'Bramble Archer', '🏹', 2, 'hero', 'Thorn arrows (10 dmg) that add a stack of bleed (bleeding foes take +3% damage per stack).', V('cylinder', 0x4a8844, 0xdd6644, 1.0, 0.42),
  { arc: 150, stats: { hp: 65, dmg: 10, range: 6.2, rate: 1.5 }, attack: { type: 'shot', speed: 14, pierce: 1, status: { bleed: 1 } }, tags: ['ranged', 'plant', 'blood'] });
t('ancient_treant', 'Ancient Treant', '🌲', 4, 'hero', 'A walking forest: 900 hp, 35% less damage, retaliates 100%+7, heals neighbours 10 every 2 s, neighbours +25% hp. +10% damage per adjacent plant (max 3). 2 hexes.', V('box', 0x3a5a22, 0x88dd44, 1.7, 0.62),
  { shape: LINE2, solid: true, arc: 180, stats: { hp: 900, dmg: 22, range: 2.1, rate: 1.0 }, attack: { type: 'melee', cleave: 4 }, onDamaged: thorns({ reduce: 0.35, mulDmg: 1, flat: 7 }), act: pulseHeal({ every: 2, amt: 10 }),
    adj: { to: 'all', stats: { hp: 0.25 } }, perAdj: { tag: 'plant', stats: { dmg: 0.1 }, max: 3 }, tags: ['melee', 'plant', 'tank', 'thorns'] });
t('world_tree', 'World Tree', '🌳', 5, 'hero', 'The mythic grove: 1500 hp, 40% less damage, 100%+10 thorns, heals all neighbours 14 per 1.5 s; king touching: +32 king health at each rewind, +100 shield, 20% reduction. Neighbours +40% hp and +15% damage. 3 hexes.', V('box', 0x2a5a2a, 0xaaff66, 2.2, 0.72),
  { shape: TRI, solid: true, arc: 200, stats: { hp: 1500, dmg: 30, range: 2.4, rate: 1.1 }, attack: { type: 'melee', cleave: 5 }, onDamaged: thorns({ reduce: 0.4, mulDmg: 1, flat: 10 }), act: pulseHeal({ every: 1.5, amt: 14 }),
    kingBuff: { regen: 4, shield: 100, shieldRegen: 6, armor: 0.2 }, adj: { to: 'all', stats: { hp: 0.4, dmg: 0.15 } }, pool: 20, tags: ['melee', 'plant', 'holy', 'tank', 'thorns', 'life', 'mythic'] });

// =====================================================================================================
// MACHINE
// =====================================================================================================
t('repeater', 'Repeater', '🔧', 2, 'turret', 'Cog-driven crossbow: 9 damage at 2.6 bolts per second.', V('box', 0x667788, 0xffcc66, 0.8, 0.5),
  { arc: 120, stats: { hp: 80, dmg: 9, range: 6.2, rate: 2.6 }, attack: { type: 'shot', speed: 17 }, tags: ['ranged', 'machine'] });
t('flame_turret', 'Flame Turret', '🔥', 2, 'turret', 'Spits burning bolts: 9 damage and 6/s burn for 3 s.', V('box', 0x884422, 0xff8833, 0.8, 0.5),
  { arc: 120, stats: { hp: 80, dmg: 9, range: 6, rate: 1.5 }, attack: { type: 'shot', speed: 15, status: { burn: 6, dur: 3 } }, tags: ['ranged', 'machine', 'fire'] });
t('tesla_coil', 'Tesla Coil', '🗼', 2, 'turret', 'Arcs a bolt every 1.6 s (30 damage, ignores armor) forking to 1 more foe. +12% damage per adjacent machine (max 3).', V('cone', 0x667799, 0xfff27a, 1.5, 0.3),
  { stats: { hp: 60, dmg: 30, range: 6.5 }, act: strike({ every: 1.6, forks: 1 }), pool: 6, perAdj: { tag: 'machine', stats: { dmg: 0.12 }, max: 3 }, tags: ['caster', 'storm', 'machine', 'lightning'] });
t('clockwork_knight', 'Clockwork Knight', '🤖', 2, 'hero', 'Wind-up soldier: 12 damage at 1.6/s cleaving 2. +12% speed per adjacent machine (max 3).', V('cylinder', 0x8899aa, 0xffcc66, 1.15, 0.5),
  { solid: true, arc: 130, stats: { hp: 170, dmg: 12, range: 1.7, rate: 1.6 }, attack: { type: 'melee', cleave: 2 }, perAdj: { tag: 'machine', stats: { rate: 0.12 }, max: 3 }, tags: ['melee', 'machine'] });
t('siege_engine', 'Siege Engine', '🛞', 3, 'turret', 'Heavy 3-hex engine: two 28-damage bolts per volley, each piercing 4. +10% speed per adjacent machine (max 3).', V('box', 0x775533, 0xccaa77, 1.0, 0.7),
  { shape: TRI, solid: true, arc: 100, stats: { hp: 300, dmg: 28, range: 8, rate: 1.0 }, attack: { type: 'shot', shots: 2, speed: 18, pierce: 4 }, perAdj: { tag: 'machine', stats: { rate: 0.1 }, max: 3 }, tags: ['ranged', 'machine', 'siege'] });
t('war_machine', 'War Machine', '🚂', 4, 'turret', 'Four-hex colossus: three piercing 34-damage bolts per volley and a 0.8x lightning arc every 2 s (2 forks). Neighbouring heroes and turrets +10% speed.', V('box', 0x555566, 0xff7733, 1.4, 0.9),
  { shape: RHOMB, solid: true, arc: 110, stats: { hp: 520, dmg: 34, range: 8.5, rate: 1.1 }, attack: { type: 'shot', shots: 3, speed: 19, pierce: 5 },
    act: strike({ every: 2, forks: 2, mul: 0.8 }), adj: { to: 'all', stats: { rate: 0.1 }, kinds: ['hero', 'turret'] }, tags: ['ranged', 'machine', 'storm', 'siege', 'lightning'] });

// =====================================================================================================
// GEM
// =====================================================================================================
t('ruby_staff', 'Ruby Staff', '🔴', 2, 'hero', 'Lobs ruby fire: 18 area damage (radius 1.7) with 5/s burn. +10% damage per adjacent gem (max 3).', V('cone', 0xcc2244, 0xff99aa, 1.25, 0.46),
  { arc: 220, stats: { hp: 55, dmg: 18, range: 6.2, rate: 0.8 }, attack: { type: 'lob', splash: 1.7, speed: 8, status: { burn: 5, dur: 3 } }, perAdj: { tag: 'gem', stats: { dmg: 0.1 }, max: 3 }, tags: ['caster', 'gem', 'fire'] });
t('sapphire_sage', 'Sapphire Sage', '🔵', 2, 'hero', 'Frost lobs: 16 damage (radius 1.9) and 35% slow. +14 mana pool; neighbours spend 15% less mana.', V('cone', 0x2255cc, 0xbbeeff, 1.25, 0.46),
  { arc: 220, stats: { hp: 55, dmg: 16, range: 6.2, rate: 0.85 }, attack: { type: 'lob', splash: 1.9, speed: 8, status: { slow: 0.35, dur: 2 } }, pool: 14, adj: { to: 'all', stats: { manaCost: -0.15 } }, tags: ['caster', 'gem', 'frost'] });
t('gem_cluster', 'Gem Cluster', '💠', 2, 'buff', 'A glittering knot: neighbouring heroes and turrets +20% damage and +15% range. +10 mana pool.', V('prism', 0x9966ee, 0xffeeff, 0.8, 0.45),
  { stats: { hp: 60 }, pool: 10, adj: { to: 'all', stats: { dmg: 0.2, range: 0.15 }, kinds: ['hero', 'turret'] }, tags: ['buff', 'gem'] });
t('crown_jewel', 'Crown Jewel', '👑', 3, 'buff', 'Touching the king: +60 shield (4/s), 12% reduction, +8 king health at each rewind, +20% king damage. Neighbours +15% damage and +20% hp. +10% hp per adjacent gem (max 3).', V('orb', 0xffcc33, 0xff4466, 1.0, 0.5),
  { stats: { hp: 100 }, kingBuff: { shield: 60, shieldRegen: 4, armor: 0.12, regen: 1, dmg: 0.2 }, adj: { to: 'all', stats: { dmg: 0.15, hp: 0.2 } }, perAdj: { tag: 'gem', stats: { hp: 0.1 }, max: 3 }, tags: ['ward', 'gem', 'life'] });

// =====================================================================================================
// BEAST / BLOOD
// =====================================================================================================
t('dire_wolf', 'Dire Wolf', '🐕', 2, 'hero', 'Big biter: 11 damage 2 times a second, cleaves 2, adds bleed. +15% damage per adjacent beast (max 3).', V('cone', 0x555566, 0xffcc66, 0.9, 0.46),
  { arc: 130, stats: { hp: 90, dmg: 11, range: 1.6, rate: 2.0 }, attack: { type: 'melee', cleave: 2, status: { bleed: 1 } }, perAdj: { tag: 'beast', stats: { dmg: 0.15 }, max: 3 }, tags: ['melee', 'beast', 'blood'] });
t('pack_leader', 'Pack Leader', '🐺', 2, 'hero', 'Howls the pack on: neighbouring beasts +20% damage and +15% speed.', V('cone', 0x444455, 0xffee88, 1.0, 0.48),
  { arc: 130, stats: { hp: 110, dmg: 9, range: 1.6, rate: 1.8 }, attack: { type: 'melee', cleave: 2 }, adj: { to: 'all', stats: { dmg: 0.2, rate: 0.15 }, tags: ['beast'] }, tags: ['melee', 'beast', 'leader'] });
t('werewolf', 'Werewolf', '🌕', 3, 'hero', 'Savage claws: 16 damage 2.2 times a second cleaving 3, 2 bleed stacks per hit. Heals itself 12% of damage dealt.', V('cone', 0x443344, 0xff4455, 1.3, 0.5),
  { solid: true, arc: 140, stats: { hp: 160, dmg: 16, range: 1.8, rate: 2.2 }, attack: { type: 'melee', cleave: 3, status: { bleed: 2 } }, perAdj: { tag: 'beast', stats: { dmg: 0.1 }, max: 3 },
    hooks: { hit: (g, o, e, dmg, src) => { if (src === o) { g.healPiece(o, dmg * 0.12); } } }, tags: ['melee', 'beast', 'blood'] });
t('fenrir', 'Fenrir', '🐺', 4, 'hero', 'The great wolf: 30 damage 2 times a second cleaving 4, 3 bleed stacks per hit; heals itself and the king from its bites. Neighbouring beasts +25% damage and +20% speed. 2 hexes.', V('cone', 0x222233, 0xff3344, 1.7, 0.62),
  { shape: LINE2, solid: true, arc: 160, stats: { hp: 600, dmg: 30, range: 2.2, rate: 2.0 }, attack: { type: 'melee', cleave: 4, status: { bleed: 3 } }, adj: { to: 'all', stats: { dmg: 0.25, rate: 0.2 }, tags: ['beast'] },
    hooks: { hit: (g, o, e, dmg, src) => { if (src === o) { g.healPiece(o, dmg * 0.15); healKing(g, dmg * 0.03); } } }, tags: ['melee', 'beast', 'blood', 'tank'] });
t('cinder_hound', 'Cinder Hound', '🔥', 2, 'hero', 'Burning pup: 9 damage 2 times a second cleaving 2, with burn 6/s and a stack of bleed.', V('cone', 0x663322, 0xff8833, 0.85, 0.44),
  { arc: 130, stats: { hp: 85, dmg: 9, range: 1.6, rate: 2.0 }, attack: { type: 'melee', cleave: 2, status: { burn: 6, bleed: 1, dur: 3 } }, tags: ['melee', 'beast', 'fire'] });
t('blood_knight', 'Blood Knight', '🩸', 2, 'hero', 'Crimson blade: 14 damage cleaving 2 with a bleed stack; heals itself 15% of damage dealt.', V('cylinder', 0x771122, 0xffaa99, 1.15, 0.5),
  { solid: true, arc: 130, stats: { hp: 190, dmg: 14, range: 1.7, rate: 1.3 }, attack: { type: 'melee', cleave: 2, status: { bleed: 1 } }, hooks: { hit: (g, o, e, dmg, src) => { if (src === o) g.healPiece(o, dmg * 0.15); } }, tags: ['melee', 'blood'] });
t('crimson_altar', 'Crimson Altar', '🩸', 2, 'buff', 'Touching the king: +12 king health at each rewind and +30 shield. Every death within 6 heals the king 2. Neighbours +20% hp.', V('box', 0x661122, 0xff4455, 0.7, 0.55),
  { stats: { hp: 80 }, kingBuff: { regen: 1.5, shield: 30, shieldRegen: 3 }, adj: { to: 'all', stats: { hp: 0.2 } }, hooks: { kill: (g, o, e) => { if (distP(o, e) <= 6) healKing(g, lv(o, 2)); } }, tags: ['ward', 'blood', 'life'] });

// =====================================================================================================
// STORM / HOLY / FROST
// =====================================================================================================
t('thunder_knight', 'Thunder Knight', '🌩️', 3, 'hero', 'Armoured storm knight: 16 damage cleaving 2; every 3rd hit calls a 0.8x bolt on another foe. Neighbouring heroes +20% damage and +10% speed.', V('cylinder', 0x556699, 0xfff27a, 1.3, 0.52),
  { solid: true, arc: 130, stats: { hp: 230, dmg: 16, range: 1.8, rate: 1.3 }, attack: { type: 'melee', cleave: 2 }, adj: { to: 'all', stats: { dmg: 0.2, rate: 0.1 }, kinds: ['hero'] },
    hooks: { hit: (g, o, e, dmg, src) => { if (src !== o) return; o.mem.n = (o.mem.n || 0) + 1; if (o.mem.n % 3) return; guard(o, () => { const n = g.nearestEnemy(e.x, e.z, 4, (x) => x !== e); if (n) { g.emit({ type: 'zap', x: n.x, z: n.z, color: 0xfff27a }); g.damageEnemy(n, dmg * 0.8, o, { pierceArmor: true, noHook: true, color: 0xfff27a }); } }); } }, tags: ['melee', 'storm', 'lightning', 'leader'] });
t('crusader', 'Crusader', '⚜️', 2, 'hero', 'Holy knight: 13 damage cleaving 2; each hit heals the most hurt neighbour for 30% of its damage.', V('cylinder', 0xddddee, 0xffdd66, 1.15, 0.5),
  { solid: true, arc: 130, stats: { hp: 170, dmg: 13, range: 1.7, rate: 1.2 }, attack: { type: 'melee', cleave: 2 },
    hooks: { hit: (g, o, e, dmg, src) => { if (src !== o) return; let w = null; for (const n of g.neighbors(o)) if (n.hp < n.maxHp && (!w || n.hp / n.maxHp < w.hp / w.maxHp)) w = n; if (w) g.healPiece(w, dmg * 0.3); } }, tags: ['melee', 'holy'] });
t('paladin', 'Paladin', '🏇', 3, 'hero', 'Blessed bulwark: 320 hp, 18 damage cleaving 3, every hit heals ALL neighbours for 25% of damage. King touching: +12 king health at each rewind, +30 shield. Neighbours +20% hp.', V('box', 0xeeeeff, 0xffcc44, 1.4, 0.58),
  { solid: true, arc: 150, stats: { hp: 320, dmg: 18, range: 1.9, rate: 1.2 }, attack: { type: 'melee', cleave: 3 }, kingBuff: { regen: 1.5, shield: 30, shieldRegen: 3 }, adj: { to: 'all', stats: { hp: 0.2 } },
    hooks: { hit: (g, o, e, dmg, src) => { if (src === o) for (const n of g.neighbors(o)) if (n.hp < n.maxHp) g.healPiece(n, dmg * 0.25); } }, tags: ['melee', 'holy', 'life'] });
t('glacier_wall', 'Glacier Wall', '🧊', 2, 'wall', 'Solid 2-hex ice wall: 220 hp, 15% less damage, attackers are slowed 50%, and an aura chills everything within 2 by 40%.', V('wall', 0x88ccee, 0xeaffff, 1.0, 0.6),
  { shape: LINE2, solid: true, stats: { hp: 220, range: 2 }, onDamaged: (g, p, src, d) => { if (src && src.maxHp !== undefined) g.applyStatus?.(src, { slow: 0.5, dur: 2 }); return d * 0.85; },
    act: aura({ every: 0.4, status: { slow: 0.4, dur: 0.8 }, color: 0xaaddff }), tags: ['wall', 'frost'] });

// =====================================================================================================
// KING-ONLY UNIQUES (shop bases offered only to that king; not craftable)
// =====================================================================================================
const KO = (king) => ({ shop: true, kingOnly: king });
// ---- Warlord: melee, lifesteal, hits harder when hurt
t('warlord_cleaver', "Warlord's Cleaver", '🪓', 1, 'hero', 'Huge axe: 16 damage cleaving 3; each hit heals the king 5% of its damage. Frenzy: +40% damage while the king is below half hp.', V('box', 0x774433, 0xff6644, 1.3, 0.54),
  { ...KO('warlord'), cost: 45, rarity: 1, solid: true, arc: 150, stats: { hp: 150, dmg: 16, range: 1.9, rate: 1.0 }, attack: { type: 'melee', cleave: 3 }, tags: ['melee', 'blood'],
    hooks: { hit: (g, o, e, dmg, src) => { if (src === o) healKing(g, dmg * 0.05); }, tick: (g, o) => { const k = g.run.king; growBuff(o, 'dmg', k.hp < k.maxHp * 0.5 ? 0.4 : 0, 'rage'); } } });
t('war_drum', 'War Drum', '🥁', 1, 'buff', 'Neighbouring heroes +10% speed; whenever the king is hurt they gain +25% more speed for 3 s.', V('cylinder', 0x884422, 0xffcc66, 0.6, 0.45),
  { ...KO('warlord'), cost: 21, stats: { hp: 55 }, adj: { to: 'all', stats: { rate: 0.1 }, kinds: ['hero'] }, tags: ['buff', 'blood'],
    hooks: { kingHurt: (g, o) => { o.mem.rage = 3; }, tick: (g, o, dt) => { o.mem.rage = Math.max(0, (o.mem.rage || 0) - dt); nbrBuff(g, o, 'rate', o.mem.rage > 0 ? 0.25 : 0, 'drum'); } } });
t('trophy_rack', 'Trophy Rack', '🏆', 1, 'buff', 'Lasts for one fight only. Each kill adds a trophy: neighbours +1% damage per trophy (max 40%), and every 8 kills pays 1 gold. Trophies reset when time rewinds.', V('box', 0x665544, 0xffdd66, 0.9, 0.45),
  { ...KO('warlord'), cost: 18, stats: { hp: 55 }, tags: ['buff', 'gold'],
    hooks: { kill: (g, o) => { o.mem.k = (o.mem.k || 0) + 1; if (o.mem.k % 8 === 0) addGold(g, 1); }, tick: (g, o) => nbrBuff(g, o, 'dmg', Math.min(0.4, 0.01 * (o.mem.k || 0)), 'trophy') } });
// ---- Thorn: walls, thorns, retaliation
t('thorn_bulwark', 'Thorn Bulwark', '🌵', 1, 'wall', 'Cheap 2-hex wall: 260 hp, 20% less damage, retaliates 100%+5. +12% hp per adjacent wall (max 4).', V('wall', 0x3a7a3a, 0xcc5544, 1.0, 0.6),
  { ...KO('thorn'), cost: 18, shape: LINE2, solid: true, stats: { hp: 260 }, onDamaged: thorns({ reduce: 0.2, mulDmg: 1, flat: 5 }), perAdj: { tag: 'wall', stats: { hp: 0.12 }, max: 4 }, tags: ['wall', 'thorns', 'plant'] });
t('vengeance_idol', 'Vengeance Idol', '🗿', 1, 'buff', 'Touching the king: 8% reduction. When the king is hurt, the attacker takes double that damage plus 10, and is stunned briefly (1 s cooldown).', V('prism', 0x445544, 0xff5544, 1.0, 0.4),
  { ...KO('thorn'), cost: 21, stats: { hp: 70 }, kingBuff: { armor: 0.08 }, tags: ['ward', 'thorns'],
    hooks: { kingHurt: (g, o, dmg, src) => { if (!src || src.dead || src.maxHp === undefined || (o.mem.cd || 0) > 0) return; o.mem.cd = 1; guard(o, () => { g.damageEnemy(src, dmg * 2 + lv(o, 10), o, { pierceArmor: true, noHook: true, color: 0x66cc44 }); g.applyStatus?.(src, { stun: 0.5 }); }); }, tick: (g, o, dt) => { o.mem.cd = Math.max(0, (o.mem.cd || 0) - dt); } } });
t('martyr_shrine', 'Martyr Shrine', '⛩️', 1, 'buff', 'When a piece within 4 dies, a holy blast hits enemies within 2.8 of it for 50. Neighbours +15% hp.', V('prism', 0xeeddcc, 0xffbb44, 1.1, 0.42),
  { ...KO('thorn'), cost: 24, stats: { hp: 80 }, adj: { to: 'all', stats: { hp: 0.15 } }, tags: ['buff', 'holy', 'thorns'],
    hooks: { pieceLost: (g, o, piece) => { if (piece === o || distP(o, piece) > 4) return; g.emit({ type: 'boom', x: piece.x, z: piece.z, r: 2.8, color: 0xffdd66 }); guard(o, () => { for (const e of g.enemiesNear(piece.x, piece.z, 2.8)) g.damageEnemy(e, lv(o, 50), o, { noHook: true, color: 0xffdd66 }); }); } } });
// ---- Storm: lightning, mana, haste
t('storm_beacon', 'Storm Beacon', '🌐', 1, 'buff', 'Starts every fight with +25 mana. Neighbouring heroes and turrets +10% speed. +8 mana pool.', V('cone', 0x4466cc, 0xfff27a, 1.5, 0.3),
  { ...KO('storm'), cost: 24, stats: { hp: 55 }, pool: 8, adj: { to: 'all', stats: { rate: 0.1 }, kinds: ['hero', 'turret'] }, tags: ['buff', 'storm'], hooks: { fightStart: (g) => { g.addMana?.(25); } } });
t('thunder_herald', 'Thunder Herald', '🌪️', 1, 'hero', 'Chain lightning: 12 damage jumping 3 times (range 6.5). Casts cost 3 mana and every kill refunds 1.5.', V('cone', 0x6655cc, 0xfff27a, 1.35, 0.46),
  { ...KO('storm'), cost: 42, rarity: 1, mana: 3, stats: { hp: 65, dmg: 12, range: 6.5, rate: 0.9 }, attack: { type: 'chain', jumps: 3 }, tags: ['caster', 'storm', 'lightning'], hooks: { kill: (g, o, e, src) => { if (src === o) g.addMana?.(1.5); } } });
t('capacitor', 'Capacitor', '🔋', 1, 'turret', 'Forking bolt every 2.2 s (14 damage, 1 fork, ignores armor). +15% damage per adjacent storm piece (max 4). +6 mana pool.', V('cylinder', 0x445577, 0x66ffff, 0.9, 0.4),
  { ...KO('storm'), cost: 24, stats: { hp: 55, dmg: 14, range: 6.5 }, pool: 6, act: strike({ every: 2.2, forks: 1 }), perAdj: { tag: 'storm', stats: { dmg: 0.15 }, max: 4 }, tags: ['caster', 'storm', 'machine', 'lightning'] });
// ---- Plague: poison, bleed, curse
t('plague_censer', 'Plague Censer', '⚗️', 1, 'aura', 'Swinging censer: 2 poison stacks to ground enemies within 3.2 every 0.7 s. Poisoned enemies that die within 6 spread 2 stacks within 2.2.', V('cylinder', 0x556633, 0xccff55, 0.8, 0.45),
  { ...KO('plague'), cost: 24, stats: { hp: 55, range: 3.2 }, act: aura({ every: 0.7, status: { poison: 2 }, color: 0x99cc44, flyers: false }), tags: ['trap', 'poison'],
    hooks: { kill: (g, o, e) => { if (!(e.poison > 0) || distP(o, e) > 6) return; for (const n of g.enemiesNear(e.x, e.z, 2.2)) if (n !== e && !n.dead) g.applyStatus?.(n, { poison: 2 }); } } });
t('bleeding_altar', 'Bleeding Altar', '🩸', 1, 'aura', 'Opens wounds: 2 bleed stacks to enemies within 2.6 every 0.8 s. Bleeding enemies that die within 6 heal the king 1.', V('box', 0x551122, 0xff3344, 0.6, 0.5),
  { ...KO('plague'), cost: 21, stats: { hp: 60, range: 2.6 }, act: aura({ every: 0.8, status: { bleed: 2 }, color: 0xcc2233 }), tags: ['support', 'blood'], hooks: { kill: (g, o, e) => { if (e.bleed > 0 && distP(o, e) <= 6) healKing(g, 1); } } });
t('cursed_effigy', 'Cursed Effigy', '🪆', 1, 'aura', 'Every 2 s curses and weakens (-30% damage) every enemy within 3 for 3 s. Cursed enemies take +20% damage and cannot heal.', V('prism', 0x442255, 0xcc66ff, 1.0, 0.36),
  { ...KO('plague'), cost: 24, stats: { hp: 55, range: 3 }, act: aura({ every: 2, status: { curse: 1, weak: 0.3, dur: 3 }, color: 0xaa55ff }), tags: ['support', 'shadow'] });
// ---- Gambler: swings
t('loaded_dice', 'Loaded Dice', '🎲', 1, 'item', 'When a round is won, rolls 0 to 15 gold (more with upgrades). Neighbouring heroes +5% damage.', V('box', 0xeeeeee, 0xcc2222, 0.4, 0.38),
  { ...KO('gambler'), cost: 18, stats: { hp: 45 }, adj: { to: 'all', stats: { dmg: 0.05 }, kinds: ['hero'] }, tags: ['buff', 'gold'], hooks: { roundWon: (g, o) => { addGold(g, Math.floor(rand(g) * 16 * (1 + 0.5 * (o.lvl - 1)))); } } });
t('lucky_pot', 'Lucky Pot', '🍀', 1, 'item', 'Every 4 s rolls: 3% jackpot of 15 gold, 35% pays 1 gold, otherwise nothing.', V('cylinder', 0x228844, 0xffee55, 0.6, 0.42),
  { ...KO('gambler'), cost: 18, stats: { hp: 45 }, tags: ['buff', 'gold'], act: (g, p, dt) => { const m = p.mem; m.t = (m.t ?? 0) + dt; if (m.t < 4) return; m.t -= 4; const r = rand(g); if (r < 0.03) { addGold(g, 15); g.run.loot += 15; g.emit?.({ type: 'nova', x: p.x, z: p.z, r: 1.4, color: 0xffee55 }); } else if (r < 0.38) { addGold(g, 1); g.run.loot += 1; } } });
t('wager_gun', 'Wager Gun', '🎰', 1, 'hero', 'Every shot is a bet (12 base damage): 15% fizzles for a quarter, 12% hits for four times and pays 2 gold. Ranged.', V('cylinder', 0x993344, 0xffdd44, 1.0, 0.42),
  { ...KO('gambler'), cost: 42, rarity: 1, stats: { hp: 55, dmg: 12, range: 6.5, rate: 1.2 }, tags: ['ranged', 'gold'],
    act: (g, p, dt) => { const m = p.mem; m.cd = (m.cd ?? 0.5) - dt; if (m.cd > 0) return; const e = g.nearestEnemy(p.x, p.z, g.stat(p, 'range')); if (!e) { m.cd = 0.15; return; } m.cd = 1 / Math.max(0.1, g.stat(p, 'rate'));
      const r = rand(g), mul = r < 0.15 ? 0.25 : r > 0.88 ? 4 : 1; const col = mul > 1 ? 0xffdd44 : 0xcc4455; g.emit({ type: 'zap', x: e.x, z: e.z, color: col }); g.damageEnemy(e, g.stat(p, 'dmg') * mul, p, { color: col }); if (mul > 1) addGold(g, 2); } });
// ---- Necromancer: souls and shadow summons
t('soul_lantern', 'Soul Lantern', '🏮', 1, 'buff', 'Each enemy dying within 7 gives 1 extra soul. Neighbours +8% damage, and +0.4% per soul gathered (max +30%).', V('prism', 0x225544, 0x66ffcc, 0.9, 0.36),
  { ...KO('necro'), cost: 21, stats: { hp: 50 }, adj: { to: 'all', stats: { dmg: 0.08 }, kinds: ['hero', 'turret'] }, tags: ['buff', 'shadow'],
    hooks: { kill: (g, o, e) => { if (distP(o, e) <= 7) addSouls(g, 1); }, tick: (g, o) => nbrBuff(g, o, 'dmg', Math.min(0.3, 0.004 * (g.souls || 0)), 'lantern') } });
t('bone_colossus', 'Bone Colossus', '🦴', 1, 'hero', 'A heap of bones that fights: 14 damage cleaving 3. Gains +1.5% damage per soul of its own and +0.3% per soul gathered by the run (max 80%). 2 hexes.', V('box', 0xd8d2b8, 0x44ddaa, 1.5, 0.6),
  { ...KO('necro'), cost: 45, rarity: 1, shape: LINE2, solid: true, arc: 150, stats: { hp: 240, dmg: 14, range: 1.9, rate: 1.0 }, attack: { type: 'melee', cleave: 3 }, tags: ['summon', 'shadow'], hooks: { kill: soulKill(7), tick: soulPower({ per: 0.015, gper: 0.003, max: 0.8 }) } });
t('grave_caller', 'Grave Caller', '⚰️', 1, 'aura', 'Every 6 s the dead claw out of the ground: 22 damage and -25% enemy damage to everything within 3. Damage +2% per soul gathered (max +100%).', V('cone', 0x332244, 0x66ffcc, 1.2, 0.4),
  { ...KO('necro'), cost: 24, stats: { hp: 60, dmg: 22, range: 3 }, act: pulse({ every: 6, status: { weak: 0.25, dur: 3 }, color: 0x66ffcc, first: 3 }), tags: ['summon', 'shadow'], hooks: { tick: (g, o) => growBuff(o, 'dmg', Math.min(1, 0.02 * (g.souls || 0)), 'souls') } });

void merge; void rate; void mines;
