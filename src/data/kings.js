// Time of Kings v2: the six kings. Pure data, no special powers: a king is stats (hp, damage, mana, gold), starting pieces, favoured tags (they weight the shop and relic/boon offers) and unique shop pieces (kingOnly in pieces).
// Hook signature: (g, o, ...args); o = { id, def, lvl, mem }. Helpers used: g.healKing g.addGold g.addMana g.applyStatus g.damageEnemy g.enemiesNear g.nearestEnemy g.rand g.souls g.run

export const kings = {
  warlord: {
    id: 'warlord', name: 'The Warlord', title: 'Iron Conqueror', unlock: 0,
    desc: 'A brawler king. Melee heroes hit and endure more, blows feed him, and when wounded he swings his own blade.',
    color: 0xb02a2a, accent: 0xffc247, crown: 'horns',
    hp: 120, mana: 10, zap: 18, zapRate: 1.4, startGold: 55,
    start: [{ id: 'warlord_cleaver', q: 1, r: 0, rot: 0 }, { id: 'war_drum', q: 1, r: -1, rot: 5 }],
    favors: ['melee', 'blood'],
    mods: { kingArmor: 0.12, kingRegen: 0.5, manaRegen: -0.3 },
    branches: [
      { name: '⚔️ Warband', desc: 'A melee army that charges out. Cleaver + Whetstone → Berserker; Squire + Barricade → Shield Sergeant; add Trophy Rack → War Champion.' },
      { name: '👑 Throne', desc: 'The king does the fighting. Squire + Iron Charm → Royal Blade; War Drum + War Banner → War Horn; add Heart Crystal → Iron Throne.' },
    ],
    throne: 'Hardy and hard-hitting, but short on mana. Brawls with melee heroes and blood.',
  },
  thorn: {
    id: 'thorn', name: 'The Thorn King', title: 'Lord of the Briar', unlock: 0,
    desc: 'A patient king behind walls. Walls and plants are sturdier, and anything that wounds him bleeds for it.',
    color: 0x2f7a3a, accent: 0xb8f060, crown: 'spikes',
    hp: 100, mana: 12, zap: 10, zapRate: 1.1, startGold: 30,
    start: [{ id: 'thorn_bush', q: 1, r: 0, rot: 0 }, { id: 'vengeance_idol', q: 0, r: 1, rot: 1 }],
    favors: ['wall', 'plant'],
    mods: { kingArmor: 0.2 },
    branches: [
      { name: '🌳 Overgrowth', desc: 'So many plants they must hack through. Seedling + Thorn Bulwark → Thicket; Seedling + Healing Herb → Seed Mother; add a Seedling → Endless Forest.' },
      { name: '🌹 Retribution', desc: 'Hurting you hurts. Vengeance Idol + Thorn Bush → Iron Rose; Martyr Shrine + Briar Patch → Thorn Martyr; add Iron Charm → Crown of Thorns.' },
    ],
    throne: 'The toughest king with the gentlest strike. Holds the line with walls and plants.',
  },
  storm: {
    id: 'storm', name: 'The Storm King', title: 'Thunder Sovereign', unlock: 0,
    desc: 'A king of crackling mana. Storm pieces are faster and stronger, and the sky answers him on a timer.',
    color: 0x4a5fd0, accent: 0xfff27a, crown: 'halo',
    hp: 75, mana: 12, zap: 10, zapRate: 1.4, startGold: 30,
    start: [{ id: 'mage', q: 0, r: -1, rot: 4 }, { id: 'storm_beacon', q: 1, r: -1, rot: 5 }],
    favors: ['storm', 'caster'],
    mods: { manaRegen: 1.5 },
    branches: [
      { name: '⛈️ Tempest', desc: 'Lightning everywhere. Thunder Herald + Lightning Rod → Stormbinder; Spark Acolyte + Ward Orb → Ball Lightning; add an Acolyte → Tempest Avatar.' },
      { name: '🔋 Dynamo', desc: 'An endless mana engine. Storm Beacon + Mana Crystal → Mana Dynamo; Capacitor + Conduit → Overcharger; add Sapphire → Storm Heart.' },
    ],
    throne: 'Fragile, quick and brimming with mana. Casters and storm pieces thrive.',
  },
  plague: {
    id: 'plague', name: 'The Plague King', title: 'Rot Sovereign', unlock: 4,
    desc: 'A king of slow death. Poison stacks, curses spread from the fallen, and the dying infect their neighbours.',
    color: 0x6a8a2a, accent: 0xc6ff4a, crown: 'skull',
    hp: 80, mana: 14, zap: 8, zapRate: 1.0, startGold: 30,
    start: [{ id: 'archer', q: 0, r: -1, rot: 4 }, { id: 'plague_censer', q: 1, r: 0, rot: 0 }],
    favors: ['poison', 'shadow'],
    mods: { manaRegen: 0.5, kingRegen: 0.5 },
    branches: [
      { name: '☠️ Contagion', desc: 'Poison that spreads. Plague Censer + Venom Vial → Miasma; Rat Swarm + Blowgunner → Rat King; add Venom Vial → Black Death.' },
      { name: '🩸 Hexblood', desc: 'Bleed and curse. Bleeding Altar + Cursed Effigy → Blood Hex; Rat Swarm + Whetstone → Flayer; add Hex Totem → Crimson Plague.' },
    ],
    throne: 'Steady and patient: regenerates, and favours poison and shadow pieces.',
  },
  gambler: {
    id: 'gambler', name: 'The Gambler King', title: 'Fortune\'s Favourite', unlock: 6,
    desc: 'A king who bets on everything. Bigger shop, cheap rerolls, richer kills, and wild gold swings every round.',
    color: 0xc9a227, accent: 0x7a1fa0, crown: 'coins',
    hp: 70, mana: 12, zap: 8, zapRate: 1.0, startGold: 55,
    start: [{ id: 'rogue', q: 1, r: 0, rot: 0 }, { id: 'wager_gun', q: 0, r: 1, rot: 1 }],
    favors: ['gem', 'machine'],
    mods: { goldKill: 0.1 },
    branches: [
      { name: '🏦 The House', desc: 'Hoard gold and let it fight. Loaded Dice + Coin Pot → Golden Dice; Lucky Pot + Gear Cog → Slot Machine; add Coin Pot → The House.' },
      { name: '♠️ High Roller', desc: 'Enormous critical hits. Wager Gun + Focus Lens → Ace Gunner; Card Shark + Loaded Dice → Double Down; add a Card Shark → Royal Flush.' },
    ],
    throne: 'Starts rich and earns more per kill. Gems and machines are his trade.',
  },
  necro: {
    id: 'necro', name: 'The Necromancer', title: 'Keeper of Souls', unlock: 8,
    desc: 'A king who feeds on the fallen. Every kill is a soul: they mend him and fuel ever-stronger soul bolts.',
    color: 0x5a3a8a, accent: 0x7fffd4, crown: 'skull',
    hp: 70, mana: 16, zap: 9, zapRate: 1.0, startGold: 30,
    start: [{ id: 'knight', q: 0, r: -1, rot: 4 }, { id: 'soul_lantern', q: 1, r: 0, rot: 0 }],
    favors: ['shadow', 'blood'],
    mods: { manaRegen: 1.0, kingRegen: 0.4 },
    branches: [
      { name: '💀 Legion', desc: 'A wall of undead. Ghoul + Barricade → Crypt Guard; Bone Colossus + Ghoul → Abomination; add Bone Pile → Bone Titan.' },
      { name: '👻 Soulfire', desc: 'Spend souls as magic. Soul Lantern + Fire Oil → Soul Pyre; Grave Caller + Hex Totem → Banshee; add a Lantern → Soul Sovereign.' },
    ],
    throne: 'Deep mana and slow regeneration. Shadow and blood pieces feed on the fallen.',
  },
};
