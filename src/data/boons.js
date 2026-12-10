// Time of Kings v2: boons (maxLvl 3). desc(lvl) shows that level's numbers. mods/tagMods may be functions of lvl.
const every = (o, dt, period) => { const m = o.mem; m.t = (m.t || 0) + dt; if (m.t < period) return false; m.t -= period; return true; };
const guarded = (o, fn) => { const m = o.mem; if (m.busy) return; m.busy = true; try { fn(); } finally { m.busy = false; } };
const L = (a, lvl) => a[Math.min(a.length, Math.max(1, lvl)) - 1];
const pc = (x) => Math.round(x * 100);
const B = (id, name, icon, tags, desc, rest = {}) => [id, { id, name, icon, maxLvl: 3, tags, desc, ...rest }];
const study = (id, name, icon, tag, mods, tagMods) => B(id, name, icon, [tag], (l) => `${tag} pieces +${pc(L(tagMods, l).dmg)}% damage${L(tagMods, l).hp ? `, +${pc(L(tagMods, l).hp)}% hp` : ''}. ${mods.text(l)}`,
  { mods: (l) => mods.fn(l), tagMods: (l) => ({ [tag]: { dmg: L(tagMods, l).dmg, hp: L(tagMods, l).hp } }) });

export const boons = Object.fromEntries([
  // ---- raw power ----
  B('keen_edges', 'Keen Edges', '🗡️', [], (l) => `All pieces +${pc(L([0.06, 0.1, 0.15], l))}% damage.`, { mods: (l) => ({ dmg: L([0.06, 0.1, 0.15], l) }) }),
  B('swift_hands', 'Swift Hands', '💨', [], (l) => `All pieces +${pc(L([0.05, 0.09, 0.13], l))}% speed.`, { mods: (l) => ({ rate: L([0.05, 0.09, 0.13], l) }) }),
  B('tough_hide', 'Tough Hide', '🛡️', [], (l) => `All pieces +${pc(L([0.1, 0.18, 0.28], l))}% hp.`, { mods: (l) => ({ hp: L([0.1, 0.18, 0.28], l) }) }),
  B('far_sight', 'Far Sight', '🦅', ['ranged'], (l) => `Ranged and caster pieces +${pc(L([0.15, 0.25, 0.35], l))}% range.`, { tagMods: (l) => ({ ranged: { range: L([0.15, 0.25, 0.35], l) }, caster: { range: L([0.15, 0.25, 0.35], l) } }) }),
  B('king_might', "King's Might", '👑', [], (l) => `King damage +${pc(L([0.25, 0.5, 0.8], l))}%.`, { mods: (l) => ({ kingDmg: L([0.25, 0.5, 0.8], l) }) }),
  B('fortitude', 'Fortitude', '❤️', [], (l) => `King +${L([15, 30, 50], l)} hp and recovers ${Math.round(L([0.3, 0.6, 1], l) * 2 * 10) / 10} health at each rewind.`, { mods: (l) => ({ kingHp: L([15, 30, 50], l), kingRegen: L([0.3, 0.6, 1], l) }) }),
  B('seconds', 'Second Helpings', '🍲', ['beast'], (l) => `Hungry King: +${L([15, 30, 50], l)} king hp and +${pc(L([0.1, 0.2, 0.3], l))}% king damage.`, { only: 'hungry', mods: (l) => ({ kingHp: L([15, 30, 50], l), kingDmg: L([0.1, 0.2, 0.3], l) }) }),
  // ---- triggers / rule changes ----
  B('kill_command', 'Kill Command', '🎯', [], (l) => `Enemies under 50% hp take +${pc(L([0.2, 0.3, 0.4], l))}% damage from your pieces.`, {
    hooks: { hit(g, o, e, dmg, src) { if (e.hp > 0 && e.hp < e.maxHp * 0.5) guarded(o, () => g.damageEnemy(e, dmg * L([0.2, 0.3, 0.4], o.lvl), null, { pierceArmor: true })); } } }),
  B('flash_freeze', 'Flash Freeze', '🥶', ['frost'], (l) => `For the first ${L([8, 10, 12], l)} s of each fight every enemy is slowed ${pc(L([0.25, 0.35, 0.45], l))}%.`, {
    hooks: { fightStart(g, o) { o.mem.t = 0; o.mem.on = true; }, tick(g, o, dt) { const m = o.mem; if (!m.on) return; m.t = (m.t || 0) + dt; if (m.t > L([8, 10, 12], o.lvl)) { m.on = false; return; } m.c = (m.c || 0) + dt; if (m.c < 0.5) return; m.c = 0; for (const e of g.enemiesNear(0, 0, 60)) g.applyStatus(e, { slow: L([0.25, 0.35, 0.45], o.lvl), dur: 0.8 }); } } }),
  B('rimelock', 'Rimelock', '❄️', ['frost'], (l) => `The first hit on the king each fight stuns its attacker ${L([1, 1.5, 2], l)} s${l >= 3 ? ' and slows it 50%' : ''}.`, {
    hooks: { fightStart(g, o) { o.mem.used = false; }, kingHurt(g, o, dmg, src) { if (o.mem.used || !src || src.dead) return; o.mem.used = true; g.applyStatus(src, { stun: true, dur: L([1, 1.5, 2], o.lvl) }); if (o.lvl >= 3) g.applyStatus(src, { slow: 0.5, dur: 3 }); } } }),
  B('silent_knight', 'Silent Knight', '🤐', ['melee'], (l) => `Melee pieces +${pc(L([0.25, 0.35, 0.45], l))}% damage, but ranged pieces -20% damage.`, {
    tagMods: (l) => ({ melee: { dmg: L([0.25, 0.35, 0.45], l) }, ranged: { dmg: -0.2 } }) }),
  B('snowballer', 'Snowballer', '⛄', [], (l) => `Every ${L([6, 5, 4], l)}th kill in a fight pays 1 gold plus 1 per 40 kills so far.`, {
    hooks: { fightStart(g, o) { o.mem.k = 0; }, kill(g, o) { const k = o.mem.k = (o.mem.k || 0) + 1; if (k % L([6, 5, 4], o.lvl) === 0) g.addGold(1 + Math.floor(k / 40)); } } }),
  B('last_stand', 'Last Stand', '🩹', [], (l) => `Below 30% king hp, every second all foes within 4 take ${L([10, 16, 24], l)} damage.`, {
    hooks: { tick(g, o, dt) { const k = g.run.king; if (k.hp >= k.maxHp * 0.3) return; if (!every(o, dt, 1)) return; guarded(o, () => { for (const e of g.enemiesNear(0, 0, 4)) g.damageEnemy(e, L([10, 16, 24], o.lvl), null, { color: 0xff4444 }); }); } } }),
  B('siphon', 'Siphon', '🌀', ['caster'], (l) => `Every ${L([10, 8, 6], l)}th kill restores ${L([3, 4, 6], l)} mana.`, {
    hooks: { kill(g, o) { o.mem.k = (o.mem.k || 0) + 1; if (o.mem.k % L([10, 8, 6], o.lvl) === 0) g.addMana(L([3, 4, 6], o.lvl)); } } }),
  B('overcharge', 'Overcharge', '🔋', ['caster'], (l) => `Mana pool +${L([25, 40, 60], l)}, casters +${pc(L([0.1, 0.15, 0.2], l))}% damage, but mana regen -0.3/s.`, {
    mods: (l) => ({ manaPool: L([25, 40, 60], l), manaRegen: -0.3 }), tagMods: (l) => ({ caster: { dmg: L([0.1, 0.15, 0.2], l) } }) }),
  // ---- economy ----
  B('haggler', 'Haggler', '🤝', [], (l) => `Everything costs ${pc(L([0.06, 0.1, 0.15], l))}% less.`, { mods: (l) => ({ costMul: -L([0.06, 0.1, 0.15], l) }) }),
  B('deep_pockets', 'Deep Pockets', '💰', [], (l) => `Each round clear pays +${L([2, 4, 6], l)} gold.`, { mods: (l) => ({ goldBonus: L([2, 4, 6], l) }) }),
  B('bounty_hunter', 'Bounty Hunter', '📜', [], (l) => `Kills give +${pc(L([0.1, 0.2, 0.3], l))}% gold.`, { mods: (l) => ({ goldKill: L([0.1, 0.2, 0.3], l) }) }),
  B('reroll_rebate', 'Reroll Rebate', '🎰', [], (l) => `Shop rerolls cost ${L([1, 2, 3], l)} less.`, { mods: (l) => ({ rerollCost: -L([1, 2, 3], l) }) }),
  B('wide_shelves', 'Wide Shelves', '🛒', [], (l) => `Shop has +${L([1, 1, 2], l)} slot${l === 3 ? 's' : ''}${l === 1 ? ', rerolls cost 1 more' : ''}.`, { mods: (l) => ({ shopSlots: L([1, 1, 2], l), rerollCost: L([1, 0, 0], l) }) }),
  B('merchants_cut', "Merchant's Cut", '🏷️', [], (l) => `Selling returns +${pc(L([0.1, 0.2, 0.3], l))}% more of the price.`, { mods: (l) => ({ sellRate: L([0.1, 0.2, 0.3], l) }) }),
  B('greed_pact', 'Greed Pact', '😈', [], (l) => `Kills give +${pc(L([0.25, 0.5, 0.75], l))}% gold, but enemies have +${pc(L([0.08, 0.14, 0.2], l))}% hp.`, { mods: (l) => ({ goldKill: L([0.25, 0.5, 0.75], l), enemyHp: L([0.08, 0.14, 0.2], l) }) }),
  // ---- tag studies ----
  study('fire_study', 'Pyre Study', '🔥', 'fire', { text: (l) => `Burn +${pc(L([0.15, 0.3, 0.45], l))}% stronger.`, fn: (l) => ({ burn: L([0.15, 0.3, 0.45], l) }) }, [{ dmg: 0.1, hp: 0 }, { dmg: 0.16, hp: 0.05 }, { dmg: 0.24, hp: 0.1 }]),
  study('frost_study', 'Rime Study', '🧊', 'frost', { text: (l) => `Slows +${pc(L([0.15, 0.3, 0.45], l))}% stronger.`, fn: (l) => ({ slow: L([0.15, 0.3, 0.45], l) }) }, [{ dmg: 0.08, hp: 0.05 }, { dmg: 0.14, hp: 0.1 }, { dmg: 0.2, hp: 0.15 }]),
  B('storm_study', 'Tempest Study', '⚡', ['storm'], (l) => `Storm pieces +${pc(L([0.12, 0.2, 0.3], l))}% damage and +${pc(L([0.05, 0.1, 0.15], l))}% speed; mana regen +${L([0.3, 0.6, 1], l)}/s.`, {
    mods: (l) => ({ manaRegen: L([0.3, 0.6, 1], l) }), tagMods: (l) => ({ storm: { dmg: L([0.12, 0.2, 0.3], l), rate: L([0.05, 0.1, 0.15], l) } }) }),
  B('holy_study', 'Litany', '✨', ['holy'], (l) => `Holy pieces +${pc(L([0.15, 0.25, 0.35], l))}% hp and +${pc(L([0.05, 0.1, 0.15], l))}% damage; king recovers ${L([0.5, 1, 1.5], l) * 8} health at each rewind.`, {
    mods: (l) => ({ kingRegen: L([0.5, 1, 1.5], l) }), tagMods: (l) => ({ holy: { hp: L([0.15, 0.25, 0.35], l), dmg: L([0.05, 0.1, 0.15], l) } }) }),
  study('poison_study', 'Toxicology', '☠️', 'poison', { text: (l) => `Poison +${pc(L([0.15, 0.3, 0.45], l))}% stronger.`, fn: (l) => ({ poison: L([0.15, 0.3, 0.45], l) }) }, [{ dmg: 0.08, hp: 0 }, { dmg: 0.14, hp: 0.05 }, { dmg: 0.2, hp: 0.1 }]),
  B('shadow_study', 'Umbral Study', '🌑', ['shadow'], (l) => `Shadow pieces +${pc(L([0.12, 0.2, 0.3], l))}% damage; kills heal the king ${L([0.5, 1, 1.5], l)}.`, {
    tagMods: (l) => ({ shadow: { dmg: L([0.12, 0.2, 0.3], l) } }), hooks: { kill(g, o) { g.healKing(L([0.5, 1, 1.5], o.lvl)); } } }),
  B('plant_study', 'Verdant Study', '🌱', ['plant'], (l) => `Plant pieces +${pc(L([0.15, 0.25, 0.35], l))}% hp and +${pc(L([0.05, 0.1, 0.15], l))}% damage; thorns +${L([1, 2, 3], l)}.`, {
    mods: (l) => ({ thorns: L([1, 2, 3], l) }), tagMods: (l) => ({ plant: { hp: L([0.15, 0.25, 0.35], l), dmg: L([0.05, 0.1, 0.15], l) } }) }),
  B('machine_study', 'Clockwork Study', '🔧', ['machine', 'trap'], (l) => `Machine pieces +${pc(L([0.08, 0.14, 0.2], l))}% speed; trap pieces +${pc(L([0.1, 0.18, 0.28], l))}% damage.`, {
    tagMods: (l) => ({ machine: { rate: L([0.08, 0.14, 0.2], l) }, trap: { dmg: L([0.1, 0.18, 0.28], l) } }) }),
  B('gem_study', 'Gemcutting', '💎', ['gem'], (l) => `Gem pieces +${pc(L([0.1, 0.18, 0.26], l))}% damage; each fusion pays ${L([3, 5, 8], l)} gold.`, {
    tagMods: (l) => ({ gem: { dmg: L([0.1, 0.18, 0.26], l) } }), hooks: { fuse(g, o) { g.addGold(L([3, 5, 8], o.lvl)); } } }),
  B('beast_study', 'Pack Tactics', '🐺', ['beast'], (l) => `Beast pieces +${pc(L([0.1, 0.18, 0.26], l))}% damage and +${pc(L([0.1, 0.18, 0.26], l))}% hp.`, {
    tagMods: (l) => ({ beast: { dmg: L([0.1, 0.18, 0.26], l), hp: L([0.1, 0.18, 0.26], l) } }) }),
  B('blood_study', 'Bloodletting', '🩸', ['blood'], (l) => `Blood pieces +${pc(L([0.1, 0.18, 0.26], l))}% damage; their hits ${pc(L([0.15, 0.25, 0.4], l))}% bleed; lifesteal +${pc(L([0.01, 0.02, 0.03], l))}%.`, {
    mods: (l) => ({ lifesteal: L([0.01, 0.02, 0.03], l) }), tagMods: (l) => ({ blood: { dmg: L([0.1, 0.18, 0.26], l) } }),
    hooks: { hit(g, o, e, dmg, src) { if (!src || e.dead || !src.def || !src.def.tags || !src.def.tags.includes('blood')) return; if (g.rand() < L([0.15, 0.25, 0.4], o.lvl)) g.applyStatus(e, { bleed: 1, dur: 5 }); } } }),
  B('trapwright', 'Trapwright', '🪤', ['trap'], (l) => `Trap pieces +${pc(L([0.15, 0.25, 0.4], l))}% damage and +${pc(L([0.1, 0.2, 0.3], l))}% range.`, {
    tagMods: (l) => ({ trap: { dmg: L([0.15, 0.25, 0.4], l), range: L([0.1, 0.2, 0.3], l) } }) }),
  B('masonry', 'Masonry', '🧱', ['wall'], (l) => `Wall pieces +${pc(L([0.2, 0.35, 0.5], l))}% hp; king armor +${pc(L([0.03, 0.06, 0.09], l))}%.`, {
    mods: (l) => ({ kingArmor: L([0.03, 0.06, 0.09], l) }), tagMods: (l) => ({ wall: { hp: L([0.2, 0.35, 0.5], l) } }) }),
]);
