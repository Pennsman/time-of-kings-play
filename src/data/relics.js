// Time of Kings v2: relics (permanent, no levels). rarity 0 common .. 5 mythic. Hooks are deterministic and cheap.
const every = (o, dt, period) => { const m = o.mem; m.t = (m.t || 0) + dt; if (m.t < period) return false; m.t -= period; return true; };
const guarded = (o, fn) => { const m = o.mem; if (m.busy) return; m.busy = true; try { fn(); } finally { m.busy = false; } };
const R = (id, name, icon, rarity, tags, desc, rest = {}) => [id, { id, name, icon, rarity, tags, desc, ...rest }];

export const relics = Object.fromEntries([
  // ---- tag engines ----
  R('ember_charm', 'Ember Charm', '🔥', 0, ['fire'], 'Fire pieces +15% damage; burn +20% stronger.', { tagMods: { fire: { dmg: 0.15 } }, mods: { burn: 0.2 } }),
  R('frost_locket', 'Frost Locket', '🧊', 0, ['frost'], 'Frost pieces +12% speed; slows +20% stronger.', { tagMods: { frost: { rate: 0.12 } }, mods: { slow: 0.2 } }),
  R('storm_jar', 'Storm in a Jar', '🫙', 2, ['storm'], 'Storm pieces +15% damage; every 5 s a bolt hits the nearest foe within 8 for 20.', {
    tagMods: { storm: { dmg: 0.15 } },
    hooks: { tick(g, o, dt) { if (!every(o, dt, 5)) return; const t = g.nearestEnemy(0, 0, 8); if (!t) { o.mem.t = 4; return; } g.emit({ type: 'zap', x: t.x, z: t.z, color: 0xfff27a }); guarded(o, () => g.damageEnemy(t, 20, null, { color: 0xfff27a, pierceArmor: true })); } } }),
  R('holy_grail', 'Holy Grail', '🏆', 2, ['holy'], 'Every 6 s the king heals 5 per holy piece (max 25). Holy pieces +15% hp.', {
    tagMods: { holy: { hp: 0.15 } },
    hooks: { tick(g, o, dt) { if (!every(o, dt, 6)) return; let n = 0; for (const p of g.run.pieces) if (!p.dead && p.def.tags && p.def.tags.includes('holy')) n++; if (n) g.healKing(Math.min(25, 5 * n)); } } }),
  R('venom_vial', 'Venom Vial', '🧪', 1, ['poison'], 'Poison +30% stronger; poison pieces +10% damage.', { mods: { poison: 0.3 }, tagMods: { poison: { dmg: 0.1 } } }),
  R('shadow_cloak', 'Shadow Cloak', '🕶️', 2, ['shadow'], 'Shadow pieces +15% damage; kills have a 10% chance to heal the king 2.', {
    tagMods: { shadow: { dmg: 0.15 } }, hooks: { kill(g) { if (g.rand() < 0.1) g.healKing(2); } } }),
  R('briar_crown', 'Briar Crown', '🌿', 2, ['plant', 'wall'], 'Plant and wall pieces +20% hp; thorns +3.', { tagMods: { plant: { hp: 0.2 }, wall: { hp: 0.2 } }, mods: { thorns: 3 } }),
  R('gear_box', 'Gear Box', '⚙️', 1, ['machine', 'trap'], 'All machines gain +10% speed for each trap touching the Gear Box. All traps gain +10% damage for each machine touching it.'),
  R('cut_gem', 'Flawless Gem', '💎', 2, ['gem'], 'Gem pieces +12% damage; each fusion pays 6 gold.', { tagMods: { gem: { dmg: 0.12 } }, hooks: { fuse(g) { g.addGold(6); } } }),
  R('beast_horn', 'Beast Horn', '📯', 1, ['beast'], 'Beast pieces +15% damage and +15% hp.', { tagMods: { beast: { dmg: 0.15, hp: 0.15 } } }),
  R('blood_chalice', 'Blood Chalice', '🍷', 2, ['blood'], 'Blood pieces +15% damage; 5% lifesteal for the king.', { tagMods: { blood: { dmg: 0.15 } }, mods: { lifesteal: 0.05 } }),
  R('war_drum', 'War Drum', '🥁', 1, ['melee'], 'Melee pieces +12% speed and +8% damage.', { tagMods: { melee: { rate: 0.12, dmg: 0.08 } } }),
  R('eagle_scope', 'Eagle Scope', '🔭', 1, ['ranged'], 'Ranged pieces +20% range and +8% damage.', { tagMods: { ranged: { range: 0.2, dmg: 0.08 } } }),
  R('apprentice_tome', 'Apprentice Tome', '📖', 1, ['caster'], 'Casters +12% damage; +15 mana pool.', { tagMods: { caster: { dmg: 0.12 } }, mods: { manaPool: 15 } }),
  R('trapper_gloves', "Trapper's Gloves", '🧤', 2, ['trap'], 'Traps +25% damage and +20% range.', { tagMods: { trap: { dmg: 0.25, range: 0.2 } } }),
  R('mason_trowel', "Mason's Trowel", '🧱', 1, ['wall'], 'Walls +30% hp; king takes 4% less damage.', { tagMods: { wall: { hp: 0.3 } }, mods: { kingArmor: 0.04 } }),
  R('kings_rampart', "King's Rampart", '🏰', 2, ['wall'], 'A great curved wall that hugs three hexes. King takes 5% less damage.', { mods: { kingArmor: 0.05 } }),
  // ---- economy / utility ----
  R('lucky_coin', 'Lucky Coin', '🪙', 1, [], 'Every kill drops +1 gold.', { hooks: { kill(g) { g.addGold(1); } } }),
  R('hourglass_sand', 'Hourglass Sand', '⏳', 2, [], 'Each round clear pays +5 gold.', { mods: { goldBonus: 3 }, hooks: { roundWon(g) { g.addGold(2); } } }),
  R('mana_spring', 'Mana Spring', '🔋', 1, ['caster'], 'Each fight starts with +10 mana; mana regen +0.5/s.', { mods: { manaRegen: 0.5 }, hooks: { fightStart(g) { g.addMana(10); } } }),
  R('reapers_scythe', "Reaper's Scythe", '💀', 3, ['shadow'], 'Every 8th kill pays 3 gold and heals the king 3.', {
    hooks: { kill(g, o) { o.mem.k = (o.mem.k || 0) + 1; if (o.mem.k % 8 === 0) { g.addGold(3); g.healKing(3); } } } }),
  R('phoenix_feather', 'Phoenix Feather', '🪶', 3, ['holy'], 'The first hit on the king each fight is nullified.', {
    hooks: { fightStart(g, o) { o.mem.used = false; }, kingHit(g, o) { if (o.mem.used) return; o.mem.used = true; return 0; } } }),
  R('royal_signet', 'Royal Signet', '👑', 3, [], 'King +40% damage and +30 hp.', { mods: { kingDmg: 0.4, kingHp: 30 } }),
  R('iron_ring', 'Iron Ring', '💍', 0, [], 'King +20 hp and takes 8% less damage.', { mods: { kingHp: 20, kingArmor: 0.08 } }),
  // ---- trade-offs ----
  R('glass_cannon', 'Glass Cannon', '🔮', 3, [], 'All pieces +25% damage, but -20% hp and the king -20 hp.', { mods: { dmg: 0.25, hp: -0.2, kingHp: -20 } }),
  R('miser_purse', "Miser's Purse", '👛', 2, [], 'Each round clear pays +4 gold, but everything costs 10% more.', { mods: { goldBonus: 4, costMul: 0.1 } }),
  R('berserker_axe', "Berserker's Axe", '🪓', 3, ['melee'], 'All pieces +20% speed, but the king takes 10% more damage.', { mods: { rate: 0.2, kingArmor: -0.1 } }),
  R('cursed_idol', 'Cursed Idol', '🗿', 4, ['shadow'], 'All pieces +30% damage; enemies have +15% hp.', { mods: { dmg: 0.3, enemyHp: 0.15 } }),
  // ---- king restricted ----
  R('blood_banner', 'Blood Banner', '🩸', 2, ['melee', 'blood'], 'Warlord: melee +15% damage, lifesteal +4%, kills heal the king 1 more.', { only: 'warlord', tagMods: { melee: { dmg: 0.15 } }, mods: { lifesteal: 0.04 }, hooks: { kill(g) { g.healKing(1); } } }),
  R('briar_heart', 'Briar Heart', '🥀', 3, ['plant', 'wall'], 'Thorn King: thorns +4; an enemy that hurts the king is stunned 0.8 s.', { only: 'thorn', mods: { thorns: 4 }, hooks: { kingHurt(g, o, dmg, src) { if (src && !src.dead) g.applyStatus(src, { stun: true, dur: 0.8 }); } } }),
  R('leyline_spike', 'Leyline Spike', '🗼', 3, ['storm'], 'Storm King: +15 mana at fight start, mana regen +1.5/s, storm pieces +10% speed.', { only: 'storm', mods: { manaRegen: 1.5 }, tagMods: { storm: { rate: 0.1 } }, hooks: { fightStart(g) { g.addMana(15); } } }),
  R('rot_censer', 'Rot Censer', '⚱️', 3, ['poison'], 'Plague King: every 3 s the nearest foe within 7 gains 1 poison stack; poison +25% stronger.', { only: 'plague', mods: { poison: 0.25 }, hooks: { tick(g, o, dt) { if (!every(o, dt, 3)) return; const t = g.nearestEnemy(0, 0, 7); if (t) g.applyStatus(t, { poison: 1, dur: 5 }); else o.mem.t = 2; } } }),
  R('loaded_dice', 'Loaded Dice', '🎲', 3, ['gem'], 'Gambler King: rerolls 1 cheaper; each round win 25% for +8 gold.', { only: 'gambler', mods: { rerollCost: -1 }, hooks: { roundWon(g) { if (g.rand() < 0.25) g.addGold(8); } } }),
  R('soul_lantern', 'Soul Lantern', '🏮', 3, ['shadow'], 'Necromancer: kills have 15% chance to give 2 mana and heal the king 2; king +20 hp.', { only: 'necro', mods: { kingHp: 20 }, hooks: { kill(g) { if (g.rand() < 0.15) { g.addMana(2); g.healKing(2); } } } }),
  R('golden_fork', 'Golden Fork', '🍴', 3, ['beast'], 'Hungry King: pieces he eats give him all of their health instead of half; king +15 hp.', { only: 'hungry', mods: { kingHp: 15 } }),
  R('bottomless_plate', 'Bottomless Plate', '🥘', 3, ['beast'], 'Hungry King: after each won fight a snack appears on an empty hex beside him.', { only: 'hungry', hooks: { roundWon(g) { g.spawnByKing(g.rand() < 0.5 ? 'almond' : 'banana'); } } }),
]);
