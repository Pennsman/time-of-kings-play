// Time of Kings v3: king lineages. Each king gets a fourth unique base and two build branches (two fusions each, then a capstone).
// `lineage` marks a fusion as belonging to a king (its recipe needs that king's uniques). Merged into the pieces export by pieces.js.
import { rate, mines, aura, strike, thorns, pulseHeal, V, def, growBuff, nbrBuff, addGold, healKing, rand, addSouls, distP, lv, guard, soulKill, soulPower, pulse } from './pieceKit.js?v=14f59f9';

export const pieces3 = {};
const t = (id, name, icon, tier, kind, desc, vis, rest) => { pieces3[id] = def(id, name, icon, tier, kind, desc, vis, rest); };
const KO = (king, cost) => ({ shop: true, kingOnly: king, cost });
const L = (king) => ({ lineage: king });
const LINE2 = [[0, 0], [1, 0]], TRI = [[0, 0], [1, 0], [0, 1]];

/** Heal itself every `every` s. */
const regrow = ({ every = 1, amt = 10 }) => (g, p, dt) => { const m = p.mem; m.rg = (m.rg ?? every) - dt; if (m.rg > 0) return; m.rg = every; if (p.hp < p.maxHp) g.healPiece(p, lv(p, amt)); };
/** Both of two behaviours. */
const both = (a, b) => (g, p, dt) => { a(g, p, dt); b(g, p, dt); };
/** The king himself swings: every `every` s all enemies within `r` of the throne take `dmg`. */
const kingSwing = ({ every = 1.5, r = 3.4, dmg = 20, color = 0xffc247 }) => (g, p, dt) => {
  const m = p.mem; m.ks = (m.ks ?? every) - dt; if (m.ks > 0) return;
  const list = g.enemiesNear(0, 0, r); if (!list.length) { m.ks = 0.15; return; }
  m.ks = rate(p, every); g.emit({ type: 'nova', x: 0, z: 0, r, color });
  for (const e of list) g.damageEnemy(e, lv(p, dmg), p, { color });
};
/** Hook: grows damage with each kill this piece lands. */
const killGrow = (per, max) => ({ kill: (g, o, e, src) => { if (src === o) o.mem.kg = (o.mem.kg || 0) + 1; }, tick: (g, o) => growBuff(o, 'dmg', Math.min(max, per * (o.mem.kg || 0)), 'kg') });
/** Gambling shot multiplier. */
const bet = ({ miss = 0.1, crit = 0.2, mul = 4, pay = 0, shots = 1, splash = 0 }) => (g, p, dt) => {
  const m = p.mem; m.cd = (m.cd ?? 0.5) - dt; if (m.cd > 0) return;
  const R = g.stat(p, 'range'), first = g.nearestEnemy(p.x, p.z, R); if (!first) { m.cd = 0.15; return; }
  m.cd = 1 / Math.max(0.1, g.stat(p, 'rate'));
  const used = new Set();
  for (let i = 0; i < shots; i++) {
    const e = i === 0 ? first : g.nearestEnemy(p.x, p.z, R, (x) => !used.has(x)); if (!e || e.dead) continue; used.add(e);
    const r = rand(g), k = r < miss ? 0.25 : r > 1 - crit ? mul : 1, col = k > 1 ? 0xffdd44 : 0xcc4455;
    g.emit({ type: 'zap', x: e.x, z: e.z, color: col });
    if (k > 1 && splash) { g.emit({ type: 'boom', x: e.x, z: e.z, r: splash, color: col }); for (const n of g.enemiesNear(e.x, e.z, splash)) g.damageEnemy(n, g.stat(p, 'dmg') * k, p, { color: col }); }
    else g.damageEnemy(e, g.stat(p, 'dmg') * k, p, { color: col });
    if (k > 1 && pay) addGold(g, pay);
  }
};

// =====================================================================================================
// WARLORD: Warband (melee army) / Throne (the king fights)
// =====================================================================================================
t('squire', 'War Squire', '🔰', 1, 'hero', 'Eager young fighter who charges far from home. A Warlord ingredient for both the Warband and the Throne.', V('cylinder', 0xaa5544, 0xffc247, 0.9, 0.4),
  { ...KO('warlord', 39), solid: true, leash: 3.0, stats: { hp: 100, dmg: 9, range: 1.6, rate: 1.4 }, attack: { type: 'melee', cleave: 1 }, tags: ['melee', 'blood'] });
t('berserker', 'Berserker', '😤', 2, 'hero', 'Warband. Charges very far: 18 damage twice a second, cleaving 3. Up to +80% damage as it gets hurt, and heals from kills.', V('cylinder', 0x993322, 0xffaa55, 1.2, 0.48),
  { ...L('warlord'), solid: true, leash: 3.6, stats: { hp: 190, dmg: 18, range: 1.8, rate: 1.9 }, attack: { type: 'melee', cleave: 3 }, tags: ['melee', 'blood'],
    hooks: { tick: (g, o) => growBuff(o, 'dmg', 0.8 * (1 - o.hp / o.maxHp), 'rage'), kill: (g, o, e, src) => { if (src === o) g.healPiece(o, 12); } } });
t('shield_sergeant', 'Shield Sergeant', '🛡️', 2, 'hero', 'Warband. A guard who holds a small circle: tough, takes 30% less damage, neighbouring heroes +20% hp.', V('box', 0x776655, 0xffc247, 1.2, 0.52),
  { ...L('warlord'), solid: true, leash: 1.1, stats: { hp: 380, dmg: 14, range: 1.7, rate: 1.2 }, attack: { type: 'melee', cleave: 2 }, onDamaged: (g, p, s, d) => d * 0.7, adj: { to: 'all', stats: { hp: 0.2 }, kinds: ['hero'] }, tags: ['melee'] });
t('war_champion', 'War Champion', '⚔️', 3, 'hero', 'Warband capstone. Rides far: 34 damage cleaving 5. Every kill of its own: +3% damage (max +150%). Neighbouring heroes +25% damage and speed.', V('box', 0xaa2222, 0xffdd66, 1.7, 0.6),
  { ...L('warlord'), solid: true, leash: 3.8, stats: { hp: 650, dmg: 34, range: 2.1, rate: 1.7 }, attack: { type: 'melee', cleave: 5 }, adj: { to: 'all', stats: { dmg: 0.25, rate: 0.25 }, kinds: ['hero'] }, tags: ['melee', 'blood'], hooks: killGrow(0.03, 1.5) });
t('royal_blade', 'Royal Blade', '🗡️', 2, 'buff', 'Throne. The king takes up a sword: touching him, +80% king damage, 10% reduction. He also cleaves everything within 3 for 12 every 1.5 s.', V('prism', 0xccccdd, 0xffc247, 1.2, 0.34),
  { ...L('warlord'), stats: { hp: 80 }, kingBuff: { dmg: 0.8, armor: 0.1 }, act: kingSwing({ every: 1.5, r: 3, dmg: 12 }), tags: ['ward'] });
t('war_horn', 'War Horn', '📯', 2, 'buff', 'Throne. Neighbouring heroes +25% speed. Touching the king: +40% king damage and +1.5 hp/s. Every kill within 6 mends the king 0.6.', V('cone', 0xddaa44, 0xfff0bb, 0.9, 0.45),
  { ...L('warlord'), stats: { hp: 75 }, adj: { to: 'all', stats: { rate: 0.25 }, kinds: ['hero'] }, kingBuff: { dmg: 0.4, regen: 1.5 }, hooks: { kill: (g, o, e) => { if (distP(o, e) <= 6) healKing(g, 0.6); } }, tags: ['buff', 'blood'] });
t('iron_throne', 'Iron Throne', '👑', 3, 'buff', 'Throne capstone. The king becomes the weapon: +200% king damage, +80 shield, 25% reduction, +3 hp/s, and a 40-damage whirlwind (radius 4) every 1.2 s.', V('box', 0x444455, 0xffc247, 1.5, 0.6),
  { ...L('warlord'), stats: { hp: 150 }, kingBuff: { dmg: 2, shield: 80, shieldRegen: 6, armor: 0.25, regen: 3 }, act: kingSwing({ every: 1.2, r: 4, dmg: 40 }), tags: ['ward'] });

// =====================================================================================================
// THORN: Overgrowth (a mass of plants to hack through) / Retribution (thorns synergy)
// =====================================================================================================
t('seedling', 'Briar Seedling', '🌱', 1, 'wall', 'Very cheap living wall that regrows. Gains +15% hp per adjacent plant (max 5). Plant lots of them.', V('cone', 0x4f9a3a, 0xbbee66, 0.6, 0.48),
  { ...KO('thorn', 12), solid: true, stats: { hp: 55 }, act: regrow({ every: 2, amt: 6 }), perAdj: { tag: 'plant', stats: { hp: 0.15 }, max: 5 }, tags: ['wall', 'plant'] });
t('thicket', 'Thicket', '🌿', 2, 'wall', 'Overgrowth. 2-hex tangle that regrows fast, slows attackers, and gains +15% hp per adjacent plant (max 5).', V('wall', 0x2f7a2a, 0x88cc44, 0.9, 0.62),
  { ...L('thorn'), shape: LINE2, solid: true, stats: { hp: 300 }, act: regrow({ every: 1, amt: 14 }), perAdj: { tag: 'plant', stats: { hp: 0.15 }, max: 5 }, onDamaged: (g, p, src, d) => { if (src && src.maxHp !== undefined) g.applyStatus(src, { slow: 0.4, dur: 1.5 }); return d; }, tags: ['wall', 'plant'] });
t('seed_mother', 'Seed Mother', '🌻', 2, 'buff', 'Overgrowth. Neighbouring plants and walls +40% hp, and every 2 s she heals each neighbour for 14.', V('orb', 0xddbb33, 0x66aa33, 0.9, 0.45),
  { ...L('thorn'), stats: { hp: 90 }, act: pulseHeal({ every: 2, amt: 14 }), adj: { to: 'all', stats: { hp: 0.4 }, tags: ['plant', 'wall'] }, tags: ['buff', 'plant'] });
t('endless_forest', 'Endless Forest', '🌳', 3, 'wall', 'Overgrowth capstone. A 3-hex forest that regrows 40 per second, takes 30% less damage, heals neighbours and roots enemies around it. Neighbours +30% hp.', V('box', 0x1f5a22, 0xaaee55, 1.6, 0.72),
  { ...L('thorn'), shape: TRI, solid: true, stats: { hp: 1100, range: 2.4 }, act: both(regrow({ every: 0.5, amt: 20 }), both(pulseHeal({ every: 2, amt: 12 }), aura({ every: 0.8, status: { slow: 0.45, dur: 1 }, color: 0x66cc44, flyers: false }))), onDamaged: (g, p, s, d) => d * 0.7, adj: { to: 'all', stats: { hp: 0.3 } }, tags: ['wall', 'plant'] });
t('iron_rose', 'Iron Rose', '🌹', 2, 'wall', 'Retribution. Returns 200% of every blow plus 10 and takes 25% less. +20% hp per adjacent thorn plant.', V('cone', 0xaa2244, 0x445544, 1.1, 0.5),
  { ...L('thorn'), solid: true, stats: { hp: 260 }, onDamaged: thorns({ reduce: 0.25, mulDmg: 2, flat: 10 }), perAdj: { tag: 'plant', stats: { hp: 0.2 }, max: 4 }, tags: ['wall', 'plant', 'thorns'] });
t('thorn_martyr', 'Thorn Martyr', '🥀', 2, 'aura', 'Retribution. Lashes everything within 2.6 for 7 with 2 bleed every 0.8 s. When a piece within 4 falls, it bursts for 60.', V('prism', 0x663344, 0x99dd55, 1.1, 0.42),
  { ...L('thorn'), stats: { hp: 100, dmg: 7, range: 2.6 }, act: aura({ every: 0.8, dmg: true, status: { bleed: 2 }, color: 0x99cc44 }), tags: ['support', 'plant', 'thorns'],
    hooks: { pieceLost: (g, o, piece) => { if (piece === o || distP(o, piece) > 4) return; g.emit({ type: 'boom', x: piece.x, z: piece.z, r: 2.8, color: 0x99dd55 }); guard(o, () => { for (const e of g.enemiesNear(piece.x, piece.z, 2.8)) g.damageEnemy(e, lv(o, 60), o, { noHook: true }); }); } } });
t('crown_of_thorns', 'Crown of Thorns', '👑', 3, 'buff', 'Retribution capstone. Touching the king: 30% reduction. Each time the king is hurt, thorns erupt for 70 plus triple the blow on everything within 6 (0.8 s cooldown). Neighbours +30% hp.', V('orb', 0x335533, 0xff4455, 1.4, 0.55),
  { ...L('thorn'), stats: { hp: 150 }, kingBuff: { armor: 0.3, regen: 1.5 }, adj: { to: 'all', stats: { hp: 0.3 } }, tags: ['ward', 'plant', 'thorns'],
    hooks: { kingHurt: (g, o, dmg) => { if ((o.mem.cd || 0) > 0) return; o.mem.cd = 0.8; guard(o, () => { g.emit({ type: 'nova', x: 0, z: 0, r: 6, color: 0x99dd55 }); for (const e of g.enemiesNear(0, 0, 6)) g.damageEnemy(e, lv(o, 70) + dmg * 3, o, { pierceArmor: true, noHook: true }); }); }, tick: (g, o, dt) => { o.mem.cd = Math.max(0, (o.mem.cd || 0) - dt); } } });

// =====================================================================================================
// STORM: Tempest (chain lightning) / Dynamo (mana engine)
// =====================================================================================================
t('spark_acolyte', 'Spark Acolyte', '✨', 1, 'hero', 'Apprentice of the storm: cheap little chain bolts, no mana needed. +20% damage per adjacent storm piece (max 3).', V('cone', 0x5577dd, 0xfff27a, 0.9, 0.38),
  { ...KO('storm', 38), mana: 0, stats: { hp: 50, dmg: 7, range: 5.5, rate: 1.1 }, attack: { type: 'chain', jumps: 2 }, perAdj: { tag: 'storm', stats: { dmg: 0.2 }, max: 3 }, tags: ['caster', 'storm'] });
t('stormbinder', 'Stormbinder', '🌩️', 2, 'hero', 'Tempest. Lightning that jumps 6 times and briefly stuns. Casts cost 3 mana.', V('cone', 0x4455bb, 0xffffaa, 1.4, 0.46),
  { ...L('storm'), mana: 3, stats: { hp: 85, dmg: 21, range: 6.8, rate: 1.0 }, attack: { type: 'chain', jumps: 6, status: { stun: 0.2 } }, tags: ['caster', 'storm', 'lightning'] });
t('ball_lightning', 'Ball Lightning', '🔮', 2, 'hero', 'Tempest. Hurls crackling orbs: 30 area damage (radius 2) that stun for 0.4 s. Casts cost 3 mana.', V('orb', 0x88aaff, 0xfff27a, 1.1, 0.45),
  { ...L('storm'), mana: 3, arc: 360, stats: { hp: 75, dmg: 30, range: 6, rate: 0.9 }, attack: { type: 'lob', splash: 2, speed: 7, status: { stun: 0.4 } }, tags: ['caster', 'storm', 'lightning'] });
t('tempest_avatar', 'Tempest Avatar', '⛈️', 3, 'hero', 'Tempest capstone. The sky walks: 8-jump lightning plus a forking sky bolt every 1.5 s, in all directions. Casts cost 5 mana. +10 mana pool.', V('cone', 0x333399, 0xffffcc, 2.0, 0.58),
  { ...L('storm'), mana: 5, pool: 10, stats: { hp: 160, dmg: 34, range: 7.5, rate: 1.0 }, attack: { type: 'chain', jumps: 8, status: { stun: 0.2 } }, act: strike({ every: 1.5, forks: 3, mul: 0.8 }), tags: ['caster', 'storm', 'lightning'] });
t('mana_dynamo', 'Mana Dynamo', '🔋', 2, 'buff', 'Dynamo. +24 mana pool and +2.5 mana per second. Kills within 6 restore 1 mana.', V('cylinder', 0x2266aa, 0x66ffff, 0.9, 0.45),
  { ...L('storm'), stats: { hp: 75 }, pool: 24, manaRegen: 2.5, hooks: { kill: (g, o, e) => { if (distP(o, e) <= 6) g.addMana(1); } }, tags: ['buff', 'storm'] });
t('overcharger', 'Overcharger', '🔌', 2, 'buff', 'Dynamo. Neighbouring heroes and turrets +30% speed and +15% damage, and spend 20% less mana.', V('prism', 0xffee55, 0x4466cc, 0.9, 0.4),
  { ...L('storm'), stats: { hp: 70 }, pool: 6, adj: { to: 'all', stats: { rate: 0.3, dmg: 0.15, manaCost: -0.2 }, kinds: ['hero', 'turret'] }, tags: ['buff', 'storm'] });
t('storm_heart', 'Storm Heart', '💙', 3, 'buff', 'Dynamo capstone. +50 mana pool, +5 mana per second, neighbours +35% damage. Whenever mana is nearly full it unleashes it all: a storm hitting EVERY enemy for 2 damage per mana (6 s cooldown).', V('orb', 0x33ccff, 0xffffff, 1.4, 0.56),
  { ...L('storm'), stats: { hp: 140 }, pool: 50, manaRegen: 5, adj: { to: 'all', stats: { dmg: 0.35, manaCost: -0.2 } }, tags: ['buff', 'storm'],
    act: (g, p, dt) => { const m = p.mem; m.cd = (m.cd ?? 4) - dt; const r = g.run; if (m.cd > 0 || r.mana < r.maxMana * 0.9) return; if (!r.enemies.some(e => !e.dead)) return; m.cd = 6; const d = lv(p, 2) * r.mana; g.addMana(-r.mana); g.emit({ type: 'nova', x: 0, z: 0, r: 9, color: 0xfff27a }); for (const e of r.enemies.slice()) if (!e.dead) { g.emit({ type: 'zap', x: e.x, z: e.z, color: 0xfff27a }); g.damageEnemy(e, d, p, { pierceArmor: true }); } } });

// =====================================================================================================
// PLAGUE: Contagion (poison swarm) / Hexblood (bleed + curse)
// =====================================================================================================
t('rat_swarm', 'Rat Swarm', '🐀', 1, 'hero', 'Scurries far to bite: very fast, weak, each bite poisons. A Plague ingredient.', V('cone', 0x665544, 0xaaff55, 0.5, 0.45),
  { ...KO('plague', 38), leash: 3.2, stats: { hp: 70, dmg: 4, range: 1.5, rate: 3 }, attack: { type: 'melee', cleave: 2, status: { poison: 1 } }, tags: ['melee', 'poison'] });
t('miasma', 'Miasma', '☁️', 2, 'aura', 'Contagion. A huge sick cloud: 3 poison stacks to ground enemies within 3.8 every 0.7 s.', V('orb', 0x778833, 0xccff66, 0.8, 0.55),
  { ...L('plague'), stats: { hp: 90, range: 3.8 }, act: aura({ every: 0.7, status: { poison: 3 }, color: 0x99cc33, flyers: false }), tags: ['trap', 'poison'] });
t('rat_king', 'Rat King', '👑', 2, 'hero', 'Contagion. A heap of rats roaming very far: bites 5 enemies at once, 2 poison each.', V('cone', 0x443322, 0xbbff55, 0.9, 0.55),
  { ...L('plague'), leash: 3.6, stats: { hp: 190, dmg: 8, range: 1.9, rate: 3 }, attack: { type: 'melee', cleave: 5, status: { poison: 2 } }, tags: ['melee', 'poison'] });
t('black_death', 'Black Death', '☠️', 3, 'aura', 'Contagion capstone. Everything within 5 gets 4 poison and 12 damage every 0.6 s, flyers too. The poisoned burst on death, spreading 6 stacks.', V('orb', 0x222211, 0xaaff33, 1.3, 0.65),
  { ...L('plague'), shape: TRI, stats: { hp: 160, dmg: 12, range: 5 }, act: aura({ every: 0.6, dmg: true, status: { poison: 4 }, color: 0x88bb22 }), tags: ['trap', 'poison'],
    hooks: { kill: (g, o, e) => { if (!(e.poison > 0) || distP(o, e) > 10) return; g.emit({ type: 'boom', x: e.x, z: e.z, r: 2.4, color: 0x99dd33 }); for (const n of g.enemiesNear(e.x, e.z, 2.4)) if (n !== e && !n.dead) g.applyStatus(n, { poison: 6 }); } } });
t('blood_hex', 'Blood Hex', '🔻', 2, 'aura', 'Hexblood. Everything within 3.2 bleeds (3 stacks) and is cursed every 1 s.', V('prism', 0x661133, 0xff4488, 1.1, 0.42),
  { ...L('plague'), stats: { hp: 90, range: 3.2 }, act: aura({ every: 1, status: { bleed: 3, curse: 1, dur: 3 }, color: 0xdd3366 }), tags: ['support', 'blood', 'shadow'] });
t('flayer', 'Flayer', '🔪', 2, 'hero', 'Hexblood. Hooked blades: 16 damage, 3 bleed per hit, and each hit mends the king a little.', V('cylinder', 0x772233, 0xffaa88, 1.15, 0.46),
  { ...L('plague'), solid: true, leash: 2.6, stats: { hp: 190, dmg: 16, range: 1.8, rate: 1.9 }, attack: { type: 'melee', cleave: 2, status: { bleed: 3 } }, hooks: { hit: (g, o, e, dmg, src) => { if (src === o) healKing(g, dmg * 0.04); } }, tags: ['melee', 'blood'] });
t('crimson_plague', 'Crimson Plague', '🩸', 3, 'aura', 'Hexblood capstone. Within 4.5: 6 bleed, curse and weaken every 0.8 s, plus 20 damage. Bleeding enemies that die heal the king 3.', V('orb', 0x550011, 0xff2244, 1.5, 0.6),
  { ...L('plague'), stats: { hp: 160, dmg: 20, range: 4.5 }, act: aura({ every: 0.8, dmg: true, status: { bleed: 6, curse: 1, weak: 0.35, dur: 3 }, color: 0xcc1133 }), hooks: { kill: (g, o, e) => { if (e.bleed > 0 && distP(o, e) <= 9) healKing(g, 3); } }, tags: ['support', 'blood', 'shadow'] });

// =====================================================================================================
// GAMBLER: House (gold engine) / High Roller (huge crits)
// =====================================================================================================
t('card_shark', 'Card Shark', '🃏', 1, 'hero', 'Flicks razor cards. 20% of throws crit for triple.', V('cylinder', 0x222233, 0xff4455, 1.0, 0.4),
  { ...KO('gambler', 39), stats: { hp: 50, dmg: 7, range: 5.5, rate: 1.8 }, act: bet({ miss: 0, crit: 0.2, mul: 3 }), tags: ['ranged'] });
t('golden_dice', 'Golden Dice', '🎲', 2, 'buff', 'House. Each won round pays 6 to 24 gold. Neighbouring heroes and turrets +20% damage.', V('box', 0xffcc33, 0xffffff, 0.6, 0.42),
  { ...L('gambler'), stats: { hp: 75 }, adj: { to: 'all', stats: { dmg: 0.2 }, kinds: ['hero', 'turret'] }, hooks: { roundWon: (g, o) => addGold(g, Math.round(lv(o, 6 + Math.floor(rand(g) * 19)))) }, tags: ['buff', 'gem'] });
t('slot_machine', 'Slot Machine', '🎰', 2, 'turret', 'House. Spins at two enemies at once: 25% jackpot hits for 5x and pays 1 gold.', V('box', 0xcc2255, 0xffee55, 1.1, 0.5),
  { ...L('gambler'), stats: { hp: 130, dmg: 14, range: 6.5, rate: 1.3 }, act: bet({ miss: 0.1, crit: 0.25, mul: 5, pay: 1, shots: 2 }), tags: ['ranged', 'machine'] });
t('the_house', 'The House', '🏦', 3, 'turret', 'House capstone. It always wins: 4 targets per volley, +1% damage per 2 gold you hold (max +200%). Each won round pays 10% interest (max 30).', V('box', 0x225533, 0xffdd44, 1.6, 0.65),
  { ...L('gambler'), shape: LINE2, stats: { hp: 280, dmg: 26, range: 7.5, rate: 1.4 }, act: bet({ miss: 0, crit: 0.2, mul: 4, pay: 1, shots: 4 }), tags: ['ranged', 'gem'],
    hooks: { tick: (g, o) => growBuff(o, 'dmg', Math.min(2, g.meta.gold * 0.005), 'bank'), roundWon: (g) => addGold(g, Math.min(30, Math.floor(g.meta.gold * 0.1))) } });
t('ace_gunner', 'Ace Gunner', '🂡', 2, 'hero', 'High Roller. Long shots: 30% crit for 5x, 15% miss.', V('cylinder', 0x882233, 0xffffff, 1.2, 0.42),
  { ...L('gambler'), stats: { hp: 95, dmg: 20, range: 7.5, rate: 1.4 }, act: bet({ miss: 0.15, crit: 0.3, mul: 5 }), tags: ['ranged'] });
t('double_down', 'Double Down', '♠️', 2, 'buff', 'High Roller. Neighbouring heroes +25% speed. Every 5 s, a coin flip: they gain +80% damage for 3 s, or nothing.', V('prism', 0x111122, 0xff3355, 0.8, 0.42),
  { ...L('gambler'), stats: { hp: 75 }, adj: { to: 'all', stats: { rate: 0.25 }, kinds: ['hero'] }, tags: ['buff'],
    hooks: { tick: (g, o, dt) => { const m = o.mem; m.t = (m.t ?? 5) - dt; m.on = Math.max(0, (m.on || 0) - dt); if (m.t <= 0) { m.t = 5; if (rand(g) < 0.5) { m.on = 3; g.emit({ type: 'nova', x: o.x, z: o.z, r: 1.6, color: 0xffdd44 }); } } nbrBuff(g, o, 'dmg', m.on > 0 ? 0.8 : 0, 'dd'); } } });
t('royal_flush', 'Royal Flush', '👑', 3, 'hero', 'High Roller capstone. Five cards, five targets: 35% crit for 8x, and crits explode.', V('cylinder', 0x551133, 0xffdd44, 1.8, 0.55),
  { ...L('gambler'), stats: { hp: 180, dmg: 30, range: 8, rate: 1.4 }, act: bet({ miss: 0.05, crit: 0.35, mul: 8, shots: 5, splash: 1.5 }), tags: ['ranged'] });

// =====================================================================================================
// NECRO: Legion (undead bodies) / Soulfire (soul magic)
// =====================================================================================================
t('ghoul', 'Ghoul', '🧟', 1, 'hero', 'Shambling body that hits slowly and regrows. +2% damage per death nearby (max 40%).', V('cylinder', 0x778866, 0x66ffcc, 1.0, 0.45),
  { ...KO('necro', 38), solid: true, stats: { hp: 140, dmg: 8, range: 1.6, rate: 1.0 }, attack: { type: 'melee', cleave: 1 }, act: regrow({ every: 2, amt: 12 }), hooks: { kill: soulKill(6), tick: soulPower({ per: 0.02, max: 0.4 }) }, tags: ['summon', 'shadow'] });
t('crypt_guard', 'Crypt Guard', '⚰️', 2, 'hero', 'Legion. Holds a tight circle, regrows, and takes 30% less damage. Neighbouring summons +25% hp.', V('box', 0x555a55, 0x66ffcc, 1.3, 0.54),
  { ...L('necro'), solid: true, leash: 1.2, stats: { hp: 420, dmg: 13, range: 1.7, rate: 1.1 }, attack: { type: 'melee', cleave: 3 }, act: regrow({ every: 1, amt: 12 }), onDamaged: (g, p, s, d) => d * 0.7, adj: { to: 'all', stats: { hp: 0.25 }, tags: ['summon'] }, tags: ['summon', 'shadow'] });
t('abomination', 'Abomination', '👹', 2, 'hero', 'Legion. Stitched brute: 28 damage cleaving 4, regrows. +2% damage per soul (max 80%).', V('box', 0x668855, 0xaa4466, 1.5, 0.6),
  { ...L('necro'), solid: true, leash: 2.8, stats: { hp: 380, dmg: 28, range: 1.9, rate: 1.0 }, attack: { type: 'melee', cleave: 4 }, act: regrow({ every: 1.5, amt: 14 }), hooks: { kill: soulKill(8), tick: soulPower({ per: 0.02, max: 0.8 }) }, tags: ['summon', 'shadow'] });
t('bone_titan', 'Bone Titan', '💀', 3, 'hero', 'Legion capstone. A 3-hex titan: 60 damage cleaving 7, regrows fast, +1% damage per soul gathered by the run (max 150%). Neighbouring summons +30% damage and hp.', V('box', 0xddd8c0, 0x33ffbb, 2.2, 0.75),
  { ...L('necro'), shape: TRI, solid: true, leash: 2.4, stats: { hp: 1300, dmg: 60, range: 2.4, rate: 1.0 }, attack: { type: 'melee', cleave: 7 }, act: regrow({ every: 0.5, amt: 18 }), adj: { to: 'all', stats: { dmg: 0.3, hp: 0.3 }, tags: ['summon'] }, hooks: { kill: soulKill(9), tick: soulPower({ per: 0.02, gper: 0.01, max: 1.5 }) }, tags: ['summon', 'shadow'] });
t('soul_pyre', 'Soul Pyre', '🕯️', 2, 'hero', 'Soulfire. Lobs ghost flame: 24 area damage with burn. Each nearby death gives an extra soul and +2% damage (max 60%).', V('cone', 0x114433, 0x66ffcc, 1.3, 0.45),
  { ...L('necro'), arc: 360, stats: { hp: 80, dmg: 24, range: 6, rate: 0.9 }, attack: { type: 'lob', splash: 1.8, speed: 8, status: { burn: 8, dur: 3 } }, hooks: { kill: (g, o, e) => { if (distP(o, e) <= 7) { addSouls(g, 1); o.mem.souls = (o.mem.souls || 0) + 1; } }, tick: soulPower({ per: 0.02, max: 0.6 }) }, tags: ['caster', 'shadow', 'fire'] });
t('banshee', 'Banshee', '👻', 2, 'aura', 'Soulfire. Wails every 2.5 s: 24 damage, weakens and slows everything within 3.6. +2% damage per soul gathered (max 100%).', V('cone', 0xaaffee, 0x225544, 1.4, 0.36),
  { ...L('necro'), stats: { hp: 90, dmg: 24, range: 3.6 }, act: pulse({ every: 2.5, status: { weak: 0.35, slow: 0.4, dur: 2 }, color: 0xaaffee, first: 1 }), hooks: { tick: (g, o) => growBuff(o, 'dmg', Math.min(1, 0.02 * (g.souls || 0)), 'souls') }, tags: ['support', 'shadow'] });
t('soul_sovereign', 'Soul Sovereign', '🔱', 3, 'hero', 'Soulfire capstone. Spends the dead: three homing soul bolts, +1.5% damage per soul gathered (max 250%), and each kill mends the king 1.', V('cone', 0x0a2a22, 0x88ffdd, 2.1, 0.55),
  { ...L('necro'), arc: 360, stats: { hp: 160, dmg: 34, range: 8, rate: 1.4 }, attack: { type: 'shot', shots: 3, speed: 18, pierce: 3, status: { curse: 1, dur: 3 } }, tags: ['caster', 'shadow'],
    hooks: { kill: (g, o, e, src) => { addSouls(g, 1); if (src === o) healKing(g, 1); }, tick: (g, o) => growBuff(o, 'dmg', Math.min(2.5, 0.015 * (g.souls || 0)), 'souls') } });

void mines; void pulseHeal;
