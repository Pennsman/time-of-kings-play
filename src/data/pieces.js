// Time of Kings: piece definitions (6 hero bases, 15 item/feature bases, combined pieces made only by recipes).
// Deterministic, no DOM/three. Behaviour lives in small factories (trap / aura / mines / strike / reflect).

const rate = (p, base) => base / (1 + (p.buffs.rate || 0));
const rng = (p) => 1 + (p.buffs.range || 0);

/** Proximity trap / minefield: when a ground enemy is within `trigger`, burst `boom` radius for stat dmg. */
function mines({ mul = 1, trigger = 0.9, boom = 1.6, every = 0.5, charges = Infinity, recharge = 5, status = null, color = 0xffaa33 }) {
  return (g, p, dt) => {
    const m = p.mem;
    if (m.ch == null) { m.ch = charges; m.cd = 0; m.rt = 0; }
    m.cd -= dt;
    if (m.ch < charges) { m.rt += dt; if (m.rt >= recharge) { m.rt = 0; m.ch++; } }
    if (m.cd > 0 || m.ch <= 0) return;
    const tr = trigger * rng(p);
    let hit = false;
    for (const e of g.run.enemies) { if (e.dead || e.fly) continue; if (Math.hypot(e.x - p.x, e.z - p.z) - e.radius <= tr) { hit = true; break; } }
    if (!hit) return;
    m.cd = rate(p, every); m.ch -= 1;
    const R = boom * rng(p), d = g.stat(p, 'dmg') * mul;
    g.emit({ type: 'boom', x: p.x, z: p.z, r: R, color });
    for (const e of g.enemiesNear(p.x, p.z, R)) { if (e.fly) continue; g.damageEnemy(e, d, p, { color }); if (status && !e.dead) g.applyStatus(e, status); }
  };
}

/** Pulsing area: every `every` s hits (optional dmg) and applies a status to enemies within stats.range. */
function aura({ every = 0.5, status = null, dmg = false, color = 0x88ccff, pulse = true, flyers = true }) {
  return (g, p, dt) => {
    const m = p.mem; m.cd = (m.cd ?? 0) - dt; if (m.cd > 0) return;
    const R = g.stat(p, 'range'), list = g.enemiesNear(p.x, p.z, R).filter(e => flyers || !e.fly);
    if (!list.length) { m.cd = 0.1; return; }
    m.cd = rate(p, every);
    const d = dmg ? g.stat(p, 'dmg') : 0;
    if (pulse) g.emit({ type: 'nova', x: p.x, z: p.z, r: R, color });
    for (const e of list) { if (d) g.damageEnemy(e, d, p, { color }); if (!e.dead && status) g.applyStatus(e, status); }
  };
}

/** Lightning: every `every` s strike the nearest enemy in stats.range, forking to `forks` neighbours at 60% dmg. */
function strike({ every = 3, forks = 0, color = 0xfff27a, mul = 1 }) {
  return (g, p, dt) => {
    const m = p.mem; m.cd = (m.cd ?? 1) - dt; if (m.cd > 0) return;
    const t = g.nearestEnemy(p.x, p.z, g.stat(p, 'range')); if (!t) { m.cd = 0.15; return; }
    m.cd = rate(p, every);
    if (!p.def.attack && !g.spendMana(p)) return;
    const d = g.stat(p, 'dmg') * mul, seen = new Set([t]);
    g.emit({ type: 'zap', x: t.x, z: t.z, color }); g.damageEnemy(t, d, p, { color, pierceArmor: true });
    let cur = t;
    for (let i = 0; i < forks; i++) {
      let nx = null, nd = 3; for (const e of g.run.enemies) { if (e.dead || seen.has(e)) continue; const dd = Math.hypot(e.x - cur.x, e.z - cur.z); if (dd < nd) { nd = dd; nx = e; } }
      if (!nx) break; seen.add(nx); cur = nx; g.emit({ type: 'zap', x: nx.x, z: nx.z, color }); g.damageEnemy(nx, d * 0.6, p, { color, pierceArmor: true });
    }
  };
}

/** Retaliate + damage reduction when this piece is hit. */
function thorns({ reduce = 0, mulDmg = 0.8, flat = 3 }) {
  return (g, p, src, dmg) => {
    if (src && src.def && src.maxHp !== undefined && !src.dead && !src.def.noThorns) g.damageEnemy(src, dmg * mulDmg + flat * (1 + 0.5 * (p.lvl - 1)), p, { color: 0x66cc44 });
    return dmg * (1 - reduce);
  };
}

const merge = (...fs) => (g, p, dt) => { for (const f of fs) f(g, p, dt); };
const pulseHeal = ({ every = 2, amt = 6 }) => (g, p, dt) => {
  const m = p.mem; m.cd = (m.cd ?? 0) - dt; if (m.cd > 0) return; m.cd = rate(p, every); const a = amt * (1 + 0.5 * (p.lvl - 1));
  for (const n of g.neighbors(p)) if (n.hp < n.maxHp) { g.healPiece(n, a); g.emit({ type: 'heal', x: n.x, z: n.z }); }
};

const V = (shape, color, accent, h = 1, r = 0.45) => ({ shape, color, accent, h, r });
const def = (id, name, icon, tier, kind, desc, vis, rest) => ({ id, name, icon, tier, kind, desc, vis, ...rest });
const base = (cost) => ({ shop: true, cost: Math.round(cost * 1.5) }); // costs are 1.5x the original tuning

export const pieces = {};
const add = (d) => { pieces[d.id] = d; };

// =====================================================================================================
// HERO BASES (tier 1, shop)
// =====================================================================================================
add(def('knight', 'Knight', '🛡️', 1, 'hero', 'Solid melee tank. Blocks the path and cleaves 2 foes in a front arc. Face it at the enemy.',
  V('cylinder', 0x8899aa, 0xddddee, 1.1, 0.5), { ...base(30), solid: true, arc: 120, stats: { hp: 150, dmg: 11, range: 1.7, rate: 1.2 }, attack: { type: 'melee', cleave: 2 }, tags: ['melee', 'tank'] }));
add(def('archer', 'Archer', '🏹', 1, 'hero', 'Fires arrows in a 150 degree forward arc. Cheap, reliable damage; fragile.',
  V('cylinder', 0x44aa77, 0xffcc33, 1.0, 0.4), { ...base(28), arc: 150, stats: { hp: 55, dmg: 9, range: 6, rate: 1.4 }, attack: { type: 'shot', speed: 14 }, tags: ['ranged'] }));
add(def('mage', 'Mage', '🔮', 1, 'hero', 'Lobs arcane orbs that burst for area damage. Slow but great against crowds.',
  V('cone', 0x7a55cc, 0xcc99ff, 1.2, 0.45), { ...base(36), arc: 220, stats: { hp: 50, dmg: 14, range: 6, rate: 0.7 }, attack: { type: 'lob', splash: 1.5, speed: 8 }, tags: ['ranged', 'magic'] }));
add(def('cleric', 'Cleric', '✚', 1, 'hero', 'Heals every neighbour (and the king when touching him) each pulse. Surround with fighters.',
  V('prism', 0xeeeeff, 0xffdd66, 1.1, 0.42), { ...base(32), stats: { hp: 70, heal: 7, range: 0, rate: 0.8 }, attack: { type: 'heal' }, tags: ['support', 'holy'] }));
add(def('lancer', 'Lancer', '🔱', 1, 'hero', 'Long thrust in a narrow lane: pierces up to 4 enemies in line. Point it down the enemy road.',
  V('pyramid', 0xcc8844, 0xffeeaa, 1.3, 0.4), { ...base(34), arc: 50, stats: { hp: 80, dmg: 12, range: 3.0, rate: 1.0 }, attack: { type: 'melee', cleave: 4 }, tags: ['melee', 'reach'] }));
add(def('rogue', 'Rogue', '🗡️', 1, 'hero', 'Throws knives very fast at short range, always picking the enemy closest to the king.',
  V('cone', 0x445566, 0xff5566, 0.95, 0.38), { ...base(26), stats: { hp: 45, dmg: 6, range: 3.6, rate: 2.4 }, attack: { type: 'shot', speed: 16, target: 'king' }, tags: ['ranged', 'fast'] }));

// =====================================================================================================
// ITEM / FEATURE BASES (tier 1, shop)
// =====================================================================================================
add(def('barricade', 'Barricade', '🧱', 1, 'wall', 'Cheap solid wall. Enemies must chew through it or walk around.',
  V('wall', 0x9a7a4a, 0x6a4a2a, 0.8, 0.6), { ...base(8), solid: true, stats: { hp: 100 }, tags: ['wall'] }));
add(def('thorn_bush', 'Thorn Bush', '🌵', 1, 'wall', 'Solid bush that stabs whatever hits it for 80% of the damage plus 3.',
  V('cone', 0x3a8a3a, 0x88dd55, 0.8, 0.55), { ...base(8), solid: true, stats: { hp: 55 }, onDamaged: thorns({}), tags: ['wall', 'thorns'] }));
add(def('spike_trap', 'Spike Trap', '🪤', 1, 'trap', 'Hidden spikes: 14 damage in a small area every 0.6 s to ground enemies walking over it. Great at once.',
  V('pyramid', 0x999999, 0xdd4444, 0.25, 0.55), { ...base(10), stats: { hp: 40, dmg: 14, range: 1 }, act: mines({ trigger: 0.9, boom: 1.0, every: 0.6, color: 0xcccccc }), tags: ['trap'] }));
add(def('mine', 'Land Mine', '💣', 1, 'trap', 'One big blast (55 area damage) when a ground enemy steps near; re-arms after 5 s.',
  V('sphere', 0x333333, 0xff4422, 0.3, 0.35), { ...base(10), stats: { hp: 30, dmg: 55, range: 1 }, act: mines({ trigger: 0.9, boom: 1.6, every: 0.5, charges: 1, recharge: 5, color: 0xff7733 }), tags: ['trap', 'explosive'] }));
add(def('whetstone', 'Whetstone', '🪨', 1, 'buff', 'Sharpens all neighbouring heroes: +25% damage.',
  V('prism', 0x888899, 0xddddee, 0.5, 0.4), { ...base(10), stats: { hp: 35 }, adj: { to: 'all', stats: { dmg: 0.25 }, kinds: ['hero'] }, tags: ['buff'] }));
add(def('banner', 'War Banner', '🚩', 1, 'buff', 'Rallies the four side neighbours (not the front or back): +20% attack speed for heroes. Rotate it!',
  V('prism', 0xcc3333, 0xffdd44, 1.4, 0.3), { ...base(14), stats: { hp: 45 }, adj: { to: 'sides', stats: { rate: 0.2 }, kinds: ['hero'] }, tags: ['buff', 'banner'] }));
add(def('lens', 'Focus Lens', '🔍', 1, 'buff', 'Gives heroes in front of it +30% range and +10% damage. Rotate it toward the shooter.',
  V('orb', 0x88ddee, 0xffffff, 0.7, 0.4), { ...base(14), stats: { hp: 35 }, adj: { to: 'front', stats: { range: 0.3, dmg: 0.1 }, kinds: ['hero'] }, tags: ['buff', 'lens'] }));
add(def('fire_oil', 'Fire Oil', '🛢️', 1, 'trap', 'Burning pool: sets enemies within 1.4 on fire (6/s for 3 s). Also a fire ingredient.',
  V('cylinder', 0xcc5511, 0xffaa22, 0.4, 0.5), { ...base(12), stats: { hp: 40, range: 1.4 }, act: aura({ every: 0.5, status: { burn: 6, dur: 3 }, color: 0xff7a1a, flyers: false }), tags: ['fire'] }));
add(def('frost_rune', 'Frost Rune', '❄️', 1, 'aura', 'Chills everything within 2.3: 35% slow. Slowed enemies die to everything else.',
  V('prism', 0x66bbee, 0xddf6ff, 0.3, 0.55), { ...base(12), stats: { hp: 40, range: 2.3 }, act: aura({ every: 0.3, status: { slow: 0.35, dur: 0.6 }, color: 0x99ddff }), tags: ['frost'] }));
add(def('magic_orb', 'Ward Orb', '🔵', 1, 'buff', 'Touching the king: +30 shield (regen 3/s) for the king. Useless elsewhere.',
  V('orb', 0x4488ff, 0xaaccff, 0.8, 0.4), { ...base(12), stats: { hp: 45 }, kingBuff: { shield: 30, shieldRegen: 3 }, tags: ['ward', 'magic'] }));
add(def('iron_charm', 'Iron Charm', '🧿', 1, 'buff', 'Touching the king: 12% damage reduction and +10 shield.',
  V('cylinder', 0x556677, 0xbbccdd, 0.5, 0.4), { ...base(12), stats: { hp: 60 }, kingBuff: { armor: 0.12, shield: 10 }, tags: ['ward'] }));
add(def('heart_crystal', 'Heart Crystal', '❤️', 1, 'buff', 'Touching the king: +1 hp/s regen. Neighbours get +25% hp wherever it stands.',
  V('prism', 0xdd3366, 0xff99bb, 0.8, 0.4), { ...base(14), stats: { hp: 50 }, kingBuff: { regen: 1 }, adj: { to: 'all', stats: { hp: 0.25 } }, tags: ['life'] }));
add(def('lightning_rod', 'Lightning Rod', '⚡', 1, 'turret', 'Every 3 s a bolt hits the nearest enemy within 7 for 38 (ignores armor).',
  V('cone', 0xccaa33, 0xfff27a, 1.6, 0.25), { ...base(16), stats: { hp: 45, dmg: 38, range: 7 }, act: strike({ every: 3 }), tags: ['lightning'] }));
add(def('bell', 'Alarm Bell', '🔔', 1, 'aura', 'Tolls every 4 s: enemies within 4.5 are slowed 40% for 1.5 s. Neighbouring heroes gain +10% speed.',
  V('cone', 0xddaa33, 0xfff0aa, 0.7, 0.4), { ...base(10), stats: { hp: 40, range: 4.5 }, adj: { to: 'all', stats: { rate: 0.1 }, kinds: ['hero'] }, act: aura({ every: 4, status: { slow: 0.4, dur: 1.5 }, color: 0xffdd66 }), tags: ['bell'] }));
add(def('coin_pot', 'Coin Pot', '🪙', 1, 'item', 'Pays 1 gold every 4 s while the loop runs. Pure economy.',
  V('cylinder', 0xddaa22, 0xffee77, 0.6, 0.4), { ...base(12), stats: { hp: 40 }, act: (g, p, dt) => { const m = p.mem; m.t = (m.t ?? 0) + dt; if (m.t >= 4) { m.t -= 4; g.meta.gold += 1; g.run.loot += 1; } }, tags: ['gold'] }));

// =====================================================================================================
// TIER 2 (base + base)
// =====================================================================================================
const t = (id, name, icon, tier, kind, desc, vis, rest) => add(def(id, name, icon, tier, kind, desc, vis, rest));
// archer line
t('fire_archer', 'Fire Archer', '🔥', 2, 'hero', 'Flaming arrows: 11 damage plus 6/s burn for 3 s.', V('cylinder', 0xcc5533, 0xffaa22, 1.0, 0.42),
  { arc: 150, stats: { hp: 65, dmg: 11, range: 6.2, rate: 1.4 }, attack: { type: 'shot', speed: 14, status: { burn: 6, dur: 3 } }, tags: ['ranged', 'fire'] });
t('frost_archer', 'Frost Archer', '🧊', 2, 'hero', 'Icy piercing arrows (pierce 1) that slow by 40%.', V('cylinder', 0x66aacc, 0xddf6ff, 1.0, 0.42),
  { arc: 150, stats: { hp: 65, dmg: 10, range: 6.4, rate: 1.6 }, attack: { type: 'shot', speed: 14, pierce: 1, status: { slow: 0.4, dur: 2 } }, tags: ['ranged', 'frost'] });
t('longbow', 'Longbow', '🎯', 2, 'hero', 'Narrow 70 degree arc, range 9.5, 22 damage piercing 2 and marking targets (+30% damage taken).', V('cylinder', 0x336644, 0xffee88, 1.2, 0.36),
  { arc: 70, stats: { hp: 55, dmg: 22, range: 9.5, rate: 0.9 }, attack: { type: 'shot', speed: 20, pierce: 2, status: { mark: true, dur: 2 } }, tags: ['ranged', 'sniper'] });
t('ballista', 'Ballista', '🏹', 2, 'turret', 'Solid siege engine. 30-damage bolt that pierces 4 enemies in a 100 degree arc.', V('box', 0x886644, 0xcccccc, 0.8, 0.55),
  { solid: true, arc: 100, stats: { hp: 200, dmg: 30, range: 7.5, rate: 0.6 }, attack: { type: 'shot', speed: 18, pierce: 4 }, tags: ['ranged', 'siege'] });
// mage line
t('pyromancer', 'Pyromancer', '☄️', 2, 'hero', 'Fire orbs: 15 area damage plus burn 6/s.', V('cone', 0xcc4422, 0xffbb44, 1.2, 0.46),
  { arc: 220, stats: { hp: 55, dmg: 15, range: 6.2, rate: 0.8 }, attack: { type: 'lob', splash: 1.7, speed: 8, status: { burn: 6, dur: 3 } }, tags: ['ranged', 'magic', 'fire'] });
t('frost_mage', 'Frost Mage', '🌨️', 2, 'hero', 'Wide frozen blasts (radius 2): 14 damage and 50% slow for 2.5 s.', V('cone', 0x4488cc, 0xeaffff, 1.2, 0.46),
  { arc: 220, stats: { hp: 55, dmg: 14, range: 6, rate: 0.85 }, attack: { type: 'lob', splash: 2.0, speed: 8, status: { slow: 0.5, dur: 2.5 } }, tags: ['ranged', 'magic', 'frost'] });
t('stormcaller', 'Stormcaller', '🌩️', 2, 'hero', 'Chain lightning: 16 damage jumping to 4 more foes (80% each jump). Hits flyers.', V('cone', 0x8866dd, 0xfff27a, 1.25, 0.44),
  { stats: { hp: 55, dmg: 16, range: 6, rate: 0.9 }, attack: { type: 'chain', jumps: 4 }, tags: ['ranged', 'magic', 'lightning'] });
// knight line
t('duelist', 'Duelist', '⚔️', 2, 'hero', 'Quick, hard-hitting blade: 18 damage 1.5 times a second, cleaves 2 in a wide arc.', V('cylinder', 0xbbbbcc, 0xff6655, 1.1, 0.5),
  { solid: true, arc: 140, stats: { hp: 160, dmg: 18, range: 1.8, rate: 1.5 }, attack: { type: 'melee', cleave: 2 }, tags: ['melee'] });
t('bulwark', 'Bulwark', '🏰', 2, 'hero', 'Immovable shield knight: 380 hp, takes 25% less damage, gives neighbours +20% hp.', V('box', 0x667788, 0xaabbcc, 1.2, 0.58),
  { solid: true, arc: 140, stats: { hp: 380, dmg: 10, range: 1.8, rate: 1.0 }, attack: { type: 'melee', cleave: 2 }, onDamaged: (g, p, s, d) => d * 0.75, adj: { to: 'all', stats: { hp: 0.2 } }, tags: ['melee', 'tank'] });
t('captain', 'Captain', '🎖️', 2, 'hero', 'Leads from the front: neighbouring heroes gain +20% damage and +10% speed.', V('cylinder', 0x4466aa, 0xffdd44, 1.2, 0.5),
  { solid: true, arc: 120, stats: { hp: 170, dmg: 12, range: 1.8, rate: 1.2 }, attack: { type: 'melee', cleave: 2 }, adj: { to: 'all', stats: { dmg: 0.2, rate: 0.1 }, kinds: ['hero'] }, tags: ['melee', 'leader'] });
// cleric line
t('lifebloom', 'Lifebloom', '🌸', 2, 'hero', 'Stronger heals (10, faster) and +1 hp/s king regen while touching him.', V('prism', 0xffaabb, 0xaaffcc, 1.1, 0.44),
  { stats: { hp: 90, heal: 10, range: 0, rate: 1.0 }, attack: { type: 'heal' }, kingBuff: { regen: 1 }, tags: ['support', 'holy', 'life'] });
// lancer line
t('halberdier', 'Halberdier', '🪓', 2, 'hero', 'Wide-reaching polearm: range 3.4, hits 5 in line for 16. Boosts the hero it points at by +30% damage.', V('pyramid', 0xaa7733, 0xeeeecc, 1.4, 0.42),
  { arc: 60, stats: { hp: 100, dmg: 16, range: 3.4, rate: 1.0 }, attack: { type: 'melee', cleave: 5 }, adj: { to: 'tip', stats: { dmg: 0.3 }, kinds: ['hero'] }, tags: ['melee', 'reach'] });
t('flame_lance', 'Flame Lance', '🔥', 2, 'hero', 'Burning lance thrust: 14 damage plus 8/s burn, hits 4 at range 3.4.', V('pyramid', 0xdd5522, 0xffcc44, 1.4, 0.42),
  { arc: 50, stats: { hp: 85, dmg: 14, range: 3.4, rate: 1.0 }, attack: { type: 'melee', cleave: 4, status: { burn: 8, dur: 3 } }, tags: ['melee', 'reach', 'fire'] });
// rogue line
t('trapper', 'Trapper', '🪤', 2, 'hero', 'Throws two knives per volley AND keeps a spike trap under its feet (12 damage every 0.6 s).', V('cone', 0x556644, 0xcccc66, 0.95, 0.4),
  { stats: { hp: 55, dmg: 6, range: 4, rate: 2.4 }, attack: { type: 'shot', shots: 2, speed: 16, target: 'king', status: { slow: 0.3, dur: 1 } }, act: mines({ mul: 2, trigger: 0.9, boom: 1.1, every: 0.6, color: 0xcccc66 }), tags: ['ranged', 'trap'] });
t('assassin', 'Assassin', '🥷', 2, 'hero', 'Poisoned throwing blades: 20 damage at 1.6/s that mark the king-nearest enemy (+30% damage from all sources).', V('cone', 0x222233, 0xcc2255, 1.0, 0.38),
  { stats: { hp: 55, dmg: 20, range: 4, rate: 1.6 }, attack: { type: 'shot', speed: 20, target: 'king', status: { mark: true, dur: 2.5 } }, tags: ['ranged', 'fast'] });
t('cutpurse', 'Cutpurse', '💰', 2, 'hero', 'Quick double knives; every kill it makes pays +2 gold.', V('cone', 0x887733, 0xffee66, 0.95, 0.4),
  { stats: { hp: 55, dmg: 8, range: 4, rate: 2.4 }, attack: { type: 'shot', shots: 2, speed: 16, target: 'king' }, onKill: (g, p, e) => { g.meta.gold += 2; g.run.loot += 2; }, tags: ['ranged', 'gold'] });
// features
t('spike_wall', 'Spike Wall', '🌹', 2, 'wall', 'Solid 170 hp wall bristling with spikes: stabs attackers back (80%+3) AND hurts everything adjacent (20 per 0.5 s).', V('wall', 0x888888, 0xdd4444, 0.9, 0.6),
  { solid: true, stats: { hp: 170, dmg: 20, range: 1.4 }, onDamaged: thorns({}), act: mines({ trigger: 1.2, boom: 1.4, every: 0.5, color: 0xdd4444 }), tags: ['wall', 'trap', 'thorns'] });
t('flame_trap', 'Flame Trap', '🌋', 2, 'trap', 'Fire jets: 18 damage plus heavy burn (10/s, 3 s) every 0.7 s within 1.2.', V('pyramid', 0xcc4411, 0xffaa22, 0.35, 0.58),
  { stats: { hp: 50, dmg: 18, range: 1.2 }, act: mines({ trigger: 1.0, boom: 1.4, every: 0.7, status: { burn: 10, dur: 3 }, color: 0xff6a1a }), tags: ['trap', 'fire'] });
t('minefield', 'Minefield', '☠️', 2, 'trap', 'Holds 3 mines: each blast 55 area damage; one mine re-arms every 4 s.', V('cylinder', 0x333333, 0xff3322, 0.3, 0.6),
  { stats: { hp: 50, dmg: 55, range: 1 }, act: mines({ trigger: 0.9, boom: 1.7, every: 0.4, charges: 3, recharge: 4, color: 0xff7733 }), tags: ['trap', 'explosive'] });
t('tesla_orb', 'Tesla Orb', '🌐', 2, 'turret', 'Zaps nearest enemy within 6 for 30 every 2.5 s. Touching the king: +25 shield and +15% king damage.', V('orb', 0x4477ee, 0xfff27a, 0.9, 0.42),
  { stats: { hp: 60, dmg: 30, range: 6 }, act: strike({ every: 2.5, forks: 1 }), kingBuff: { shield: 25, shieldRegen: 2, dmg: 0.15 }, tags: ['lightning', 'ward'] });
t('life_orb', 'Life Orb', '💗', 2, 'buff', 'Touching the king: +40 shield (4/s) and +1.5 hp/s regen. Neighbours +20% hp.', V('orb', 0xff4488, 0xbbddff, 0.85, 0.42),
  { stats: { hp: 70 }, kingBuff: { shield: 40, shieldRegen: 4, regen: 1.5 }, adj: { to: 'all', stats: { hp: 0.2 } }, tags: ['ward', 'life'] });
t('iron_gate', 'Iron Gate', '⛩️', 2, 'wall', 'Massive gate: 450 hp, takes 20% less damage, touching the king: 15% reduction.', V('wall', 0x445566, 0xaabbcc, 1.0, 0.65),
  { solid: true, stats: { hp: 450 }, onDamaged: (g, p, s, d) => d * 0.8, kingBuff: { armor: 0.15 }, tags: ['wall', 'ward'] });
t('forge', 'Forge', '⚒️', 2, 'buff', 'Glowing forge: all neighbouring heroes get +40% damage and +10% speed.', V('box', 0x553322, 0xff7722, 0.8, 0.5),
  { stats: { hp: 60 }, adj: { to: 'all', stats: { dmg: 0.4, rate: 0.1 }, kinds: ['hero'] }, tags: ['buff', 'fire'] });

// =====================================================================================================
// TIER 3
// =====================================================================================================
t('dragonbow', 'Dragonbow', '🐉', 3, 'hero', 'Three flaming piercing arrows per volley, range 7.5, burn 8/s.', V('cylinder', 0xcc3322, 0xffcc33, 1.3, 0.45),
  { arc: 120, stats: { hp: 85, dmg: 13, range: 7.5, rate: 1.5 }, attack: { type: 'shot', shots: 3, speed: 16, pierce: 1, status: { burn: 8, dur: 3 } }, tags: ['ranged', 'fire'] });
t('tempest', 'Tempest', '🌀', 3, 'hero', 'Freezing chain lightning: 22 damage jumping 5 times, each target slowed 50%.', V('cone', 0x5566dd, 0xbbf0ff, 1.3, 0.48),
  { stats: { hp: 70, dmg: 22, range: 6.5, rate: 1.1 }, attack: { type: 'chain', jumps: 5, status: { slow: 0.5, dur: 2 } }, tags: ['ranged', 'magic', 'lightning', 'frost'] });
t('thornwall', 'Thornwall', '🌳', 3, 'hero', 'Living wall: 600 hp, takes 30% less damage, retaliates with 100%+6 to every attacker and strikes cleaving 3.', V('box', 0x336633, 0x99ee55, 1.2, 0.6),
  { solid: true, arc: 160, stats: { hp: 600, dmg: 14, range: 1.9, rate: 1.0 }, attack: { type: 'melee', cleave: 3 }, onDamaged: thorns({ reduce: 0.3, mulDmg: 1, flat: 6 }), adj: { to: 'all', stats: { hp: 0.2 } }, tags: ['melee', 'tank', 'thorns'] });
t('saint', 'Saint', '😇', 3, 'hero', 'Heals 14 per 0.9 s; touching the king: +1.5 hp/s, +30 shield. Neighbours +20% hp.', V('prism', 0xffffee, 0x66aaff, 1.3, 0.46),
  { stats: { hp: 110, heal: 14, range: 0, rate: 1.1 }, attack: { type: 'heal' }, kingBuff: { regen: 1.5, shield: 30, shieldRegen: 3 }, adj: { to: 'all', stats: { hp: 0.2 } }, tags: ['support', 'holy'] });
t('sarissa', 'Sarissa Guard', '🔱', 3, 'hero', 'Very long spear: range 4.6, narrow lane, hits 8 for 20. Hero in its tip gets +40% damage.', V('pyramid', 0xbb8833, 0xffffee, 1.7, 0.42),
  { arc: 40, stats: { hp: 110, dmg: 20, range: 4.6, rate: 1.0 }, attack: { type: 'melee', cleave: 8 }, adj: { to: 'tip', stats: { dmg: 0.4 }, kinds: ['hero'] }, tags: ['melee', 'reach'] });
t('bombardier', 'Bombardier', '🧨', 3, 'hero', 'Lobs 38-damage bombs (radius 1.8) and keeps a spike trap under its feet.', V('cylinder', 0x663322, 0xff8833, 1.0, 0.46),
  { stats: { hp: 75, dmg: 38, range: 5, rate: 1.0 }, attack: { type: 'lob', splash: 1.8, speed: 9 }, act: mines({ mul: 0.4, trigger: 0.9, boom: 1.2, every: 0.6, color: 0xff8833 }), tags: ['ranged', 'explosive', 'trap'] });
t('steam_vent', 'Steam Vent', '♨️', 3, 'aura', 'Scalding mist in radius 2.2: 7 damage, 50% slow and 4/s burn every 0.5 s.', V('cylinder', 0xaabbcc, 0xff9966, 0.4, 0.6),
  { stats: { hp: 60, dmg: 7, range: 2.2 }, act: aura({ every: 0.5, dmg: true, status: { slow: 0.5, burn: 4, dur: 1.2 }, color: 0xddddee, flyers: false }), tags: ['aura', 'fire', 'frost'] });
t('aegis', 'Aegis', '🛡️', 3, 'buff', 'Touching the king: +70 shield (5/s), 20% damage reduction, +1.5 hp/s. Neighbours +30% hp.', V('orb', 0x3366dd, 0xffffff, 1.0, 0.46),
  { stats: { hp: 90 }, kingBuff: { shield: 70, shieldRegen: 5, armor: 0.2, regen: 1.5 }, adj: { to: 'all', stats: { hp: 0.3 } }, tags: ['ward', 'life'] });
t('meteor_mage', 'Meteor Mage', '🌠', 3, 'hero', 'Heavy meteors: 34 damage, radius 2.4, burn 8/s, range 7.5.', V('cone', 0xdd3311, 0xffdd66, 1.4, 0.5),
  { arc: 220, stats: { hp: 65, dmg: 34, range: 7.5, rate: 0.6 }, attack: { type: 'lob', splash: 2.4, speed: 8, status: { burn: 8, dur: 3 } }, tags: ['ranged', 'magic', 'fire'] });
t('nightblade', 'Nightblade', '🌑', 3, 'hero', 'Freezing shadow knives: 30 damage 2 per second, slow 40% and mark (+30% damage).', V('cone', 0x111122, 0x66ccff, 1.05, 0.4),
  { stats: { hp: 65, dmg: 30, range: 4.2, rate: 2.0 }, attack: { type: 'shot', speed: 22, target: 'king', status: { mark: true, slow: 0.4, dur: 2.5 } }, tags: ['ranged', 'fast', 'frost'] });
t('razor_gate', 'Razor Gate', '🗝️', 3, 'wall', 'Spiked gate: 700 hp, 30% less damage, retaliates 80%+6, touching the king: 15% reduction.', V('wall', 0x555566, 0xdd3344, 1.1, 0.65),
  { solid: true, stats: { hp: 700 }, onDamaged: thorns({ reduce: 0.3, mulDmg: 0.8, flat: 6 }), kingBuff: { armor: 0.15 }, tags: ['wall', 'thorns'] });
t('inferno_field', 'Inferno Field', '🌋', 3, 'trap', 'Five fire mines: each blast 60 damage, radius 1.9, burn 10/s; recharges every 3 s.', V('cylinder', 0x441100, 0xff5511, 0.3, 0.62),
  { stats: { hp: 60, dmg: 60, range: 1 }, act: mines({ trigger: 0.9, boom: 1.9, every: 0.3, charges: 5, recharge: 3, status: { burn: 10, dur: 3 }, color: 0xff5511 }), tags: ['trap', 'explosive', 'fire'] });

// =====================================================================================================
// TIER 4
// =====================================================================================================
t('phoenix_bow', 'Phoenix Bow', '🦅', 4, 'hero', 'Four blazing piercing arrows (14 each), range 8.5. Every kill heals the king for 2.', V('cylinder', 0xff6622, 0xffee88, 1.5, 0.5),
  { arc: 130, stats: { hp: 110, dmg: 14, range: 8.5, rate: 1.5 }, attack: { type: 'shot', shots: 4, speed: 18, pierce: 2, status: { burn: 10, dur: 3 } }, onKill: (g) => { const k = g.run.king; k.hp = Math.min(k.maxHp, k.hp + 2); }, tags: ['ranged', 'fire', 'holy'] });
t('chrono_mage', 'Chrono Mage', '⏳', 4, 'hero', 'Lightning that jumps 6 times and nearly freezes (70%) its targets, plus a time pulse every 5 s slowing everything within 7 by 60%.', V('cone', 0x8855ee, 0x99ffee, 1.6, 0.52),
  { stats: { hp: 90, dmg: 26, range: 7, rate: 1.2 }, attack: { type: 'chain', jumps: 6, status: { slow: 0.7, stun: 0.15, dur: 2 } }, act: aura({ every: 5, status: { slow: 0.6, dur: 2 }, color: 0x99ffee }), tags: ['ranged', 'magic', 'lightning', 'frost'] });
t('juggernaut', 'Juggernaut', '🗿', 4, 'hero', 'Unstoppable: 1100 hp, takes 40% less damage, 28-damage swings cleaving 3, retaliates fully; neighbours +30% hp and +15% damage; king -20% damage when touching.', V('box', 0x444455, 0xffaa33, 1.6, 0.68),
  { solid: true, arc: 180, stats: { hp: 1100, dmg: 28, range: 2.1, rate: 1.1 }, attack: { type: 'melee', cleave: 3 }, onDamaged: thorns({ reduce: 0.4, mulDmg: 1, flat: 8 }), kingBuff: { armor: 0.2 }, adj: { to: 'all', stats: { hp: 0.3, dmg: 0.15 } }, tags: ['melee', 'tank', 'thorns'] });
t('archangel', 'Archangel', '👼', 4, 'hero', 'Heals 22 at 1.3/s, smites the nearest foe for 40 every 2.5 s; king touching: +2.5 hp/s +60 shield; neighbouring heroes +20% damage, +15% speed, +25% hp.', V('prism', 0xfff8cc, 0x77bbff, 1.7, 0.5),
  { stats: { hp: 140, heal: 22, dmg: 40, range: 6, rate: 1.3 }, attack: { type: 'heal' }, act: strike({ every: 2.5, color: 0xfff8aa }), kingBuff: { regen: 2.5, shield: 60, shieldRegen: 5 }, adj: { to: 'all', stats: { dmg: 0.2, rate: 0.15, hp: 0.25 }, kinds: ['hero'] }, tags: ['support', 'holy'] });
t('dragoon_lance', 'Dragoon Lance', '🐲', 4, 'hero', 'Colossal burning lance: range 5.5, hits 12 in a lane for 34 + burn; hero in its tip gets +50% damage.', V('pyramid', 0xdd4411, 0xffee88, 2.0, 0.46),
  { arc: 36, stats: { hp: 130, dmg: 34, range: 5.5, rate: 1.1 }, attack: { type: 'melee', cleave: 12, status: { burn: 10, dur: 3 } }, adj: { to: 'tip', stats: { dmg: 0.5 }, kinds: ['hero'] }, tags: ['melee', 'reach', 'fire'] });
t('powder_master', 'Powder Master', '💥', 4, 'hero', '50-damage bombs (radius 2.4) and four mines at its feet (60 damage each, 3 s recharge).', V('cylinder', 0x553311, 0xff6622, 1.2, 0.52),
  { stats: { hp: 100, dmg: 50, range: 6.5, rate: 1.0 }, attack: { type: 'lob', splash: 2.4, speed: 9 }, act: mines({ mul: 1.0, trigger: 1.0, boom: 1.8, every: 0.5, charges: 4, recharge: 3, color: 0xff6622 }), tags: ['ranged', 'explosive', 'trap'] });
t('storm_pit', 'Storm Pit', '🌪️', 4, 'aura', 'A vortex (radius 2.6): 10 damage and 60% slow every 0.5 s, plus a 45-damage bolt on the nearest foe within 6 every 1.8 s (forks twice).', V('cylinder', 0x334466, 0xfff27a, 0.5, 0.7),
  { stats: { hp: 90, dmg: 10, range: 2.6 }, act: merge(aura({ every: 0.5, dmg: true, status: { slow: 0.6, dur: 1 }, color: 0x99aaff }),
      (g, p, dt) => { const m = p.mem; m.sc = (m.sc ?? 1) - dt; if (m.sc > 0) return; const tg = g.nearestEnemy(p.x, p.z, 6 * rng(p)); if (!tg) { m.sc = 0.15; return; } m.sc = rate(p, 1.8); if (!g.spendMana(p)) return; g.emit({ type: 'zap', x: tg.x, z: tg.z, color: 0xfff27a }); g.damageEnemy(tg, 45 * (1 + 0.5 * (p.lvl - 1)) * (1 + (p.buffs.dmg || 0)), p, { color: 0xfff27a, pierceArmor: true }); let cur = tg; const seen = new Set([tg]); for (let i = 0; i < 2; i++) { let nx = null, nd = 3; for (const e of g.run.enemies) { if (e.dead || seen.has(e)) continue; const dd = Math.hypot(e.x - cur.x, e.z - cur.z); if (dd < nd) { nd = dd; nx = e; } } if (!nx) break; seen.add(nx); cur = nx; g.emit({ type: 'zap', x: nx.x, z: nx.z, color: 0xfff27a }); g.damageEnemy(nx, 27 * (1 + 0.5 * (p.lvl - 1)), p, { color: 0xfff27a, pierceArmor: true }); } }), tags: ['aura', 'lightning', 'frost'] });
t('sanctuary', 'Sanctuary', '⛪', 4, 'buff', 'Touching the king: +120 shield (8/s), 25% damage reduction, +3 hp/s, +30% king damage. Neighbours +40% hp; pulses 6 heal to neighbours every 2 s.', V('prism', 0xeef4ff, 0xffdd66, 1.4, 0.56),
  { stats: { hp: 140 }, kingBuff: { shield: 120, shieldRegen: 8, armor: 0.25, regen: 3, dmg: 0.3 }, adj: { to: 'all', stats: { hp: 0.4 } }, act: pulseHeal({ every: 2, amt: 6 }), tags: ['ward', 'life', 'holy'] });
t('archmage', 'Archmage', '🧙', 4, 'hero', 'Colossal arcane blasts: 55 damage, radius 2.8, range 8. Touching the king: +40 shield. Front neighbours +30% damage.', V('cone', 0x6633bb, 0xffddff, 1.8, 0.55),
  { arc: 240, stats: { hp: 100, dmg: 55, range: 8, rate: 0.8 }, attack: { type: 'lob', splash: 2.8, speed: 9 }, kingBuff: { shield: 40, shieldRegen: 3 }, adj: { to: 'front', stats: { dmg: 0.3 }, kinds: ['hero'] }, tags: ['ranged', 'magic'] });

// =====================================================================================================
// MANA: one shared pool. Every piece adds a little to it (def.pool, default 2+tier); def.mana is what ONE activation costs.
// Pieces whose neighbours have `adj.stats.manaCost` (a % change, negative = cheaper) or `manaFlat` spend less.
// =====================================================================================================
add(def('mana_crystal', 'Mana Crystal', '💠', 1, 'item', 'Adds +22 to the shared mana pool and +1 mana/s regeneration. Mana-hungry mages need it.',
  V('prism', 0x33aaff, 0xccf0ff, 0.9, 0.38), { ...base(14), rarity: 1, stats: { hp: 40 }, pool: 22, manaRegen: 1, tags: ['mana'] }));
add(def('conduit', 'Arcane Conduit', '🪬', 1, 'buff', 'Every neighbour spends 30% less mana per activation. Also +6 to the mana pool.',
  V('orb', 0x6655cc, 0xddccff, 0.6, 0.4), { ...base(12), stats: { hp: 40 }, pool: 6, adj: { to: 'all', stats: { manaCost: -0.3 } }, tags: ['mana', 'buff'] }));
t('arcanist', 'Arcanist', '📚', 2, 'hero', 'A mage that hoards power: 21 damage orbs (radius 1.8), +16 mana pool, +0.6 mana/s. Casts cost 3 mana.', V('cone', 0x3377dd, 0xaaeeff, 1.3, 0.47),
  { arc: 220, stats: { hp: 60, dmg: 21, range: 6.4, rate: 0.8 }, attack: { type: 'lob', splash: 1.8, speed: 8 }, pool: 16, manaRegen: 0.6, tags: ['ranged', 'magic', 'mana'] });
t('runemage', 'Runemage', '🔣', 2, 'hero', 'Chain lightning (jumps 3) that costs only 2 mana; every neighbour spends 20% less mana.', V('cone', 0x7744cc, 0xffeeaa, 1.3, 0.47),
  { stats: { hp: 60, dmg: 15, range: 6.2, rate: 1.0 }, attack: { type: 'chain', jumps: 3 }, adj: { to: 'all', stats: { manaCost: -0.2 } }, tags: ['ranged', 'magic', 'mana'] });
t('wellspring', 'Wellspring Cleric', '⛲', 2, 'hero', 'Heals 9 per pulse and heals are FREE (no mana). +14 mana pool, +0.8 mana/s.', V('prism', 0xaaddff, 0xffffff, 1.15, 0.44),
  { stats: { hp: 80, heal: 9, range: 0, rate: 0.9 }, attack: { type: 'heal' }, pool: 14, manaRegen: 0.8, tags: ['support', 'holy', 'mana'] });
t('mana_font', 'Mana Font', '🌊', 2, 'buff', 'A spring of power: +40 mana pool, +2.2 mana/s, neighbours spend 25% less mana.', V('cylinder', 0x2288ee, 0xbbf4ff, 0.7, 0.55),
  { stats: { hp: 50 }, pool: 40, manaRegen: 2.2, adj: { to: 'all', stats: { manaCost: -0.25 } }, tags: ['mana', 'buff'] });
t('arc_conductor', 'Arc Conductor', '🔌', 2, 'turret', 'Forking bolt every 2.2 s (40 damage, 2 forks) for 2 mana. +10 pool.', V('cone', 0x6677dd, 0xfff27a, 1.7, 0.28),
  { stats: { hp: 55, dmg: 40, range: 7.2 }, act: strike({ every: 2.2, forks: 2 }), pool: 10, tags: ['lightning', 'mana'] });
t('prism_mage', 'Prism Mage', '🌈', 3, 'hero', 'Refracts power into 36-damage blasts (radius 2.4, range 7.5) that mark enemies. Casts cost 5 mana. +20 pool.', V('cone', 0xaa66ee, 0xffffff, 1.5, 0.5),
  { arc: 240, stats: { hp: 80, dmg: 36, range: 7.5, rate: 0.8 }, attack: { type: 'lob', splash: 2.4, speed: 9, status: { mark: true, dur: 3 } }, pool: 20, manaRegen: 0.8, tags: ['ranged', 'magic', 'mana'] });
t('aether_core', 'Aether Core', '🔷', 3, 'buff', 'Touching the king: +90 shield (6/s) and +1 hp/s. +60 mana pool, +3 mana/s, neighbours spend 25% less mana.', V('orb', 0x2266ff, 0xe8f6ff, 1.0, 0.5),
  { stats: { hp: 90 }, pool: 60, manaRegen: 3, kingBuff: { shield: 90, shieldRegen: 6, regen: 1 }, adj: { to: 'all', stats: { manaCost: -0.25 } }, tags: ['mana', 'ward', 'magic'] });
t('aegis_nexus', 'Aegis Nexus', '🧬', 4, 'buff', 'Touching the king: +160 shield (9/s), 25% damage reduction, +2 hp/s. +100 mana pool, +5 mana/s; neighbours spend 35% less mana.', V('orb', 0x44aaff, 0xffffff, 1.3, 0.56),
  { stats: { hp: 140 }, pool: 100, manaRegen: 5, kingBuff: { shield: 160, shieldRegen: 9, armor: 0.25, regen: 2 }, adj: { to: 'all', stats: { manaCost: -0.35 } }, tags: ['mana', 'ward', 'magic'] });

// =====================================================================================================
// TIER 5: MYTHIC fusions of two legendary-class pieces
// =====================================================================================================
t('eternal_phoenix', 'Eternal Phoenix', '🔥', 5, 'hero', 'Five blazing piercing arrows per volley (range 9.5, burn 12/s, 50% slow); every kill heals the king 3 and pays +1 gold. Casts cost 6 mana. +30 pool.', V('cylinder', 0xff4400, 0xfff2aa, 1.9, 0.55),
  { arc: 150, stats: { hp: 180, dmg: 18, range: 9.5, rate: 1.7 }, attack: { type: 'shot', shots: 5, speed: 20, pierce: 3, status: { burn: 12, slow: 0.5, dur: 3 } }, pool: 30, onKill: (g) => { const k = g.run.king; k.hp = Math.min(k.maxHp, k.hp + 3); g.meta.gold += 1; g.run.loot += 1; }, tags: ['ranged', 'fire', 'holy', 'mythic'] });
t('seraph_bastion', 'Seraph Bastion', '🏛️', 5, 'hero', 'An angel in a fortress: 1800 hp, 40% less damage, 40-damage swings cleaving 5, heals all neighbours 14 every 1.5 s. King touching: +4 hp/s, +150 shield, 30% reduction. Neighbours +25% damage, +40% hp.', V('box', 0xfff2cc, 0xffaa22, 2.0, 0.72),
  { solid: true, arc: 200, stats: { hp: 1800, dmg: 40, range: 2.3, rate: 1.2 }, attack: { type: 'melee', cleave: 5 }, onDamaged: thorns({ reduce: 0.4, mulDmg: 1, flat: 10 }), act: pulseHeal({ every: 1.5, amt: 14 }), kingBuff: { regen: 4, shield: 150, shieldRegen: 8, armor: 0.3 }, adj: { to: 'all', stats: { hp: 0.4, dmg: 0.25 } }, pool: 20, tags: ['melee', 'tank', 'holy', 'mythic'] });
t('world_ender', 'World Ender', '🌍', 5, 'hero', 'Calls down colossal 95-damage meteors (radius 3.4, range 9.5, burn 14/s). Each cast costs 10 mana. +50 pool; front neighbours +40% damage.', V('cone', 0x551188, 0xff8844, 2.3, 0.62),
  { arc: 250, stats: { hp: 140, dmg: 95, range: 9.5, rate: 0.7 }, attack: { type: 'lob', splash: 3.4, speed: 10, status: { burn: 14, dur: 3 } }, pool: 50, manaRegen: 1.5, adj: { to: 'front', stats: { dmg: 0.4 }, kinds: ['hero'] }, tags: ['ranged', 'magic', 'fire', 'mythic'] });

// ---- post-processing: rarity of bases, mana users ----
const UNCOMMON = ['mage', 'cleric', 'lancer', 'lightning_rod', 'banner', 'lens', 'heart_crystal', 'mana_crystal'];
for (const id of UNCOMMON) pieces[id].rarity = 1;
// mana cost per activation (stat 'dmg' of users is boosted 25%: mana makes them powerful)
const MANA = { mage: 3, pyromancer: 4, frost_mage: 4, stormcaller: 4, tempest: 5, meteor_mage: 6, chrono_mage: 7, archmage: 8, arcanist: 3, runemage: 2, prism_mage: 5,
  cleric: 2, lifebloom: 2, saint: 3, archangel: 5, lightning_rod: 3, tesla_orb: 3, arc_conductor: 2, storm_pit: 4, eternal_phoenix: 6, world_ender: 10 };
for (const [id, c] of Object.entries(MANA)) { const d = pieces[id]; d.mana = c; if (d.stats?.dmg && id !== 'archangel') d.stats.dmg = Math.round(d.stats.dmg * 1.25 * 10) / 10; }
pieces.wellspring.mana = 0;

// ---- footprints: pieces can cover several hexes (offsets from the anchor, rotate with the piece) ----
const LINE2 = [[0, 0], [1, 0]], LINE3 = [[0, 0], [1, 0], [2, 0]], TRI = [[0, 0], [1, 0], [0, 1]], RHOMB = [[0, 0], [1, 0], [0, 1], [1, 1]];
const SHAPES = { barricade: LINE2, spike_wall: LINE2, iron_gate: LINE3, razor_gate: LINE3, ballista: LINE2, minefield: TRI, inferno_field: RHOMB, storm_pit: TRI,
  sarissa: LINE2, thornwall: LINE2, dragoon_lance: LINE2, juggernaut: LINE2, sanctuary: TRI, aegis_nexus: TRI, seraph_bastion: TRI, world_ender: TRI, steam_vent: LINE2 };
for (const [id, sh] of Object.entries(SHAPES)) pieces[id].shape = sh;
pieces.barricade.stats.hp = 150;
pieces.barricade.desc = 'Cheap solid wall that spans 2 hexes. Enemies must chew through it or walk around.';
