// Time of Kings v2: the six kings. Pure data + tiny deterministic hooks (no DOM/three, no Math.random).
// Hook signature: (g, o, ...args); o = { id, def, lvl, mem }. Helpers used: g.healKing g.addGold g.addMana g.applyStatus g.damageEnemy g.enemiesNear g.nearestEnemy g.rand g.souls g.run
const every = (o, dt, period) => { const m = o.mem; m.t = (m.t || 0) + dt; if (m.t < period) return false; m.t -= period; return true; };
const guarded = (o, fn) => { const m = o.mem; if (m.busy) return; m.busy = true; try { fn(); } finally { m.busy = false; } };

export const kings = {
  warlord: {
    id: 'warlord', name: 'The Warlord', title: 'Iron Conqueror', unlock: 0,
    desc: 'A brawler king. Melee heroes hit and endure more, blows feed him, and when wounded he swings his own blade.',
    color: 0xb02a2a, accent: 0xffc247, crown: 'horns',
    hp: 150, zap: 13, zapRate: 1.25, startGold: 30,
    start: [{ id: 'knight', q: 1, r: 0, rot: 0 }, { id: 'lancer', q: 0, r: -1, rot: 4 }, { id: 'whetstone', q: 1, r: -1, rot: 5 }],
    favors: ['melee', 'blood'],
    mods: { lifesteal: 0.06, kingDmg: 0.15, kingArmor: 0.08 },
    tagMods: { melee: { dmg: 0.2, hp: 0.2 } },
    throne: 'Bloodlust: kills heal the king 1; below 70% hp he cleaves every foe within 3 for 8 every 0.6 s. Melee +20% dmg/hp.',
    hooks: {
      kill(g) { g.healKing(1); },
      tick(g, o, dt) {
        const k = g.run.king; if (k.hp >= k.maxHp * 0.7) return;
        if (!every(o, dt, 0.6)) return;
        for (const e of g.enemiesNear(0, 0, 3)) g.damageEnemy(e, 8, null, { color: 0xff3322 });
      },
    },
  },
  thorn: {
    id: 'thorn', name: 'The Thorn King', title: 'Lord of the Briar', unlock: 0,
    desc: 'A patient king behind walls. Walls and plants are sturdier, and anything that wounds him bleeds for it.',
    color: 0x2f7a3a, accent: 0xb8f060, crown: 'spikes',
    hp: 130, zap: 8, zapRate: 1.0, startGold: 30,
    start: [{ id: 'barricade', q: 2, r: -1, rot: 0 }, { id: 'thorn_bush', q: 1, r: 0, rot: 0 }, { id: 'thorn_bush', q: 0, r: 1, rot: 1 }, { id: 'iron_charm', q: -1, r: 1, rot: 2 }],
    favors: ['wall', 'plant'],
    mods: { thorns: 3, kingArmor: 0.1 },
    tagMods: { wall: { hp: 0.25 }, plant: { dmg: 0.1, hp: 0.15 } },
    throne: 'Retaliation: any enemy that hurts the king takes 6 plus 100% of the damage back.',
    hooks: {
      kingHurt(g, o, dmg, src) { if (src && !src.dead) guarded(o, () => g.damageEnemy(src, 6 + dmg, null, { color: 0x66cc44 })); },
    },
  },
  storm: {
    id: 'storm', name: 'The Storm King', title: 'Thunder Sovereign', unlock: 0,
    desc: 'A king of crackling mana. Storm pieces are faster and stronger, and the sky answers him on a timer.',
    color: 0x4a5fd0, accent: 0xfff27a, crown: 'halo',
    hp: 90, zap: 10, zapRate: 1.2, startGold: 30,
    start: [{ id: 'lightning_rod', q: 1, r: 0, rot: 0 }, { id: 'mana_crystal', q: 0, r: 1, rot: 1 }, { id: 'mage', q: 0, r: -1, rot: 4 }, { id: 'conduit', q: 1, r: -1, rot: 5 }],
    favors: ['storm', 'caster'],
    mods: { manaPool: 30, manaRegen: 1.5, rate: 0.05 },
    tagMods: { storm: { dmg: 0.2, rate: 0.1 } },
    throne: 'Skycall: every 4 s a bolt hits the nearest foe within 8 for 25 (ignores armor) and refunds 2 mana.',
    hooks: {
      tick(g, o, dt) {
        if (!every(o, dt, 4)) return;
        const t = g.nearestEnemy(0, 0, 8); if (!t) { o.mem.t = 3.5; return; }
        g.emit({ type: 'zap', x: t.x, z: t.z, color: 0xfff27a });
        guarded(o, () => g.damageEnemy(t, 25, null, { color: 0xfff27a, pierceArmor: true }));
        g.addMana(2);
      },
    },
  },
  plague: {
    id: 'plague', name: 'The Plague King', title: 'Rot Sovereign', unlock: 4,
    desc: 'A king of slow death. Poison stacks, curses spread from the fallen, and the dying infect their neighbours.',
    color: 0x6a8a2a, accent: 0xc6ff4a, crown: 'skull',
    hp: 100, zap: 8, zapRate: 1.0, startGold: 30,
    start: [{ id: 'rogue', q: 1, r: 0, rot: 0 }, { id: 'archer', q: 0, r: -1, rot: 4 }, { id: 'spike_trap', q: 0, r: 1, rot: 1 }, { id: 'frost_rune', q: -1, r: 1, rot: 2 }],
    favors: ['poison', 'shadow'],
    mods: { poison: 0.25 },
    tagMods: { poison: { dmg: 0.15 } },
    throne: 'Contagion: hits 25% poison (1 stack); dying enemies spread 2 stacks within 2.5; every 6 s the nearest foe is cursed 4 s.',
    hooks: {
      hit(g, o, e, dmg, src) { if (src && !e.dead && g.rand() < 0.25) g.applyStatus(e, { poison: 1, dur: 5 }); },
      kill(g, o, e) { for (const n of g.enemiesNear(e.x, e.z, 2.5)) if (n !== e && !n.dead) g.applyStatus(n, { poison: 2, dur: 5 }); },
      tick(g, o, dt) {
        if (!every(o, dt, 6)) return;
        const t = g.nearestEnemy(0, 0, 9); if (t) g.applyStatus(t, { curse: true, dur: 4 }); else o.mem.t = 5;
      },
    },
  },
  gambler: {
    id: 'gambler', name: 'The Gambler King', title: 'Fortune\'s Favourite', unlock: 6,
    desc: 'A king who bets on everything. Bigger shop, cheap rerolls, richer kills, and wild gold swings every round.',
    color: 0xc9a227, accent: 0x7a1fa0, crown: 'coins',
    hp: 90, zap: 8, zapRate: 1.0, startGold: 45,
    start: [{ id: 'coin_pot', q: 1, r: 0, rot: 0 }, { id: 'coin_pot', q: 0, r: 1, rot: 1 }, { id: 'archer', q: 0, r: -1, rot: 4 }],
    favors: ['gem', 'machine'],
    mods: { shopSlots: 1, rerollCost: -1, goldKill: 0.1 },
    tagMods: { gem: { dmg: 0.1 } },
    throne: 'Loaded Dice: 6 shop slots, rerolls 1 cheaper; each win rolls 15% jackpot +15 gold, else +3; kills pay +2 gold 8% of the time.',
    hooks: {
      roundWon(g) { g.addGold(g.rand() < 0.15 ? 15 : 3); },
      kill(g) { if (g.rand() < 0.08) g.addGold(2); },
    },
  },
  necro: {
    id: 'necro', name: 'The Necromancer', title: 'Keeper of Souls', unlock: 8,
    desc: 'A king who feeds on the fallen. Every kill is a soul: they mend him and fuel ever-stronger soul bolts.',
    color: 0x5a3a8a, accent: 0x7fffd4, crown: 'skull',
    hp: 90, zap: 9, zapRate: 1.0, startGold: 30,
    start: [{ id: 'knight', q: 0, r: -1, rot: 4 }, { id: 'mage', q: 1, r: -1, rot: 5 }, { id: 'cleric', q: -1, r: 1, rot: 2 }, { id: 'heart_crystal', q: 1, r: 0, rot: 0 }],
    favors: ['shadow', 'blood'],
    mods: { kingDmg: 0.2 },
    tagMods: { shadow: { dmg: 0.15 } },
    throne: 'Soul Harvest: each kill heals the king 0.5; every 6th kill a soul bolt hits the nearest foe for 10 + 0.25 per soul owned.',
    hooks: {
      kill(g, o) {
        g.healKing(0.5);
        o.mem.k = (o.mem.k || 0) + 1; if (o.mem.k % 6) return;
        const t = g.nearestEnemy(0, 0, 9); if (!t) return;
        g.emit({ type: 'zap', x: t.x, z: t.z, color: 0x7fffd4 });
        guarded(o, () => g.damageEnemy(t, 10 + 0.25 * Math.min(200, g.souls || 0), null, { color: 0x7fffd4, pierceArmor: true }));
      },
    },
  },
};
