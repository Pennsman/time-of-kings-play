// Time of Kings: merge recipes (unordered pairs). Pieces auto-merge when placed next to a partner.
// Tier 2 = base+base, tier 3 = T2+base (or T2+T2), tier 4 = T3+base. Every shop base appears at least once.
import { foodRecipes } from './food.js?v=f21b113';
import { hungryRecipes } from './hungry.js?v=f21b113';
export const recipes = [
  // ---- tier 2: heroes + items
  { a: 'archer', b: 'fire_oil', out: 'fire_archer' },
  { a: 'archer', b: 'frost_rune', out: 'frost_archer' },
  { a: 'archer', b: 'lens', out: 'longbow' },
  { a: 'archer', b: 'barricade', out: 'ballista' },
  { a: 'mage', b: 'fire_oil', out: 'pyromancer' },
  { a: 'mage', b: 'frost_rune', out: 'frost_mage' },
  { a: 'mage', b: 'lightning_rod', out: 'stormcaller' },
  { a: 'knight', b: 'whetstone', out: 'duelist' },
  { a: 'knight', b: 'barricade', out: 'bulwark' },
  { a: 'knight', b: 'banner', out: 'captain' },
  { a: 'cleric', b: 'heart_crystal', out: 'lifebloom' },
  { a: 'lancer', b: 'whetstone', out: 'halberdier' },
  { a: 'lancer', b: 'fire_oil', out: 'flame_lance' },
  { a: 'rogue', b: 'spike_trap', out: 'trapper' },
  { a: 'rogue', b: 'whetstone', out: 'assassin' },
  { a: 'rogue', b: 'coin_pot', out: 'cutpurse' },
  // ---- tier 2: features
  { a: 'spike_trap', b: 'barricade', out: 'spike_wall' },
  { a: 'spike_trap', b: 'fire_oil', out: 'flame_trap' },
  { a: 'spike_trap', b: 'mine', out: 'minefield' },
  { a: 'lightning_rod', b: 'magic_orb', out: 'tesla_orb' },
  { a: 'magic_orb', b: 'heart_crystal', out: 'life_orb' },
  { a: 'iron_charm', b: 'barricade', out: 'iron_gate' },
  { a: 'whetstone', b: 'fire_oil', out: 'forge' },
  // ---- tier 3
  { a: 'fire_archer', b: 'lens', out: 'dragonbow' },
  { a: 'frost_mage', b: 'lightning_rod', out: 'tempest' },
  { ins: ['bulwark', 'thorn_bush', 'barricade'], out: 'thornwall' },
  { a: 'lifebloom', b: 'magic_orb', out: 'saint' },
  { a: 'halberdier', b: 'lens', out: 'sarissa' },
  { a: 'trapper', b: 'mine', out: 'bombardier' },
  { a: 'flame_trap', b: 'frost_rune', out: 'steam_vent' },
  { a: 'life_orb', b: 'iron_charm', out: 'aegis' },
  { a: 'pyromancer', b: 'lens', out: 'meteor_mage' },
  { a: 'assassin', b: 'frost_rune', out: 'nightblade' },
  { a: 'iron_gate', b: 'thorn_bush', out: 'razor_gate' },
  { a: 'minefield', b: 'fire_oil', out: 'inferno_field' },
  // ---- tier 4
  { ins: ['dragonbow', 'heart_crystal', 'fire_oil'], out: 'phoenix_bow' },
  { ins: ['tempest', 'bell', 'mana_crystal'], out: 'chrono_mage' },
  { ins: ['thornwall', 'iron_charm', 'whetstone'], out: 'juggernaut' },
  { ins: ['saint', 'banner', 'lens'], out: 'archangel' },
  { ins: ['sarissa', 'fire_oil', 'banner'], out: 'dragoon_lance' },
  { ins: ['bombardier', 'fire_oil', 'mine'], out: 'powder_master' },
  { ins: ['steam_vent', 'lightning_rod', 'frost_rune'], out: 'storm_pit' },
  { ins: ['aegis', 'bell', 'heart_crystal'], out: 'sanctuary' },
  { ins: ['meteor_mage', 'magic_orb', 'mana_crystal'], out: 'archmage' },
  // mana line
  { a: 'mage', b: 'mana_crystal', out: 'arcanist' },
  { a: 'mage', b: 'conduit', out: 'runemage' },
  { a: 'cleric', b: 'mana_crystal', out: 'wellspring' },
  { a: 'mana_crystal', b: 'conduit', out: 'mana_font' },
  { a: 'lightning_rod', b: 'conduit', out: 'arc_conductor' },
  { a: 'arcanist', b: 'lens', out: 'prism_mage' },
  { a: 'mana_font', b: 'magic_orb', out: 'aether_core' },
  { ins: ['aether_core', 'iron_charm', 'magic_orb'], out: 'aegis_nexus' },
  // ---- v2 content: poison
  { a: 'archer', b: 'venom_vial', out: 'toxic_archer' },
  { a: 'spike_trap', b: 'venom_vial', out: 'viper_nest' },
  { a: 'cleric', b: 'venom_vial', out: 'plague_doctor' },
  { a: 'poison_darter', b: 'lens', out: 'viper_sniper' },
  { a: 'toxic_archer', b: 'hex_totem', out: 'plaguebringer' },
  { ins: ['plaguebringer', 'viper_nest', 'plague_doctor'], out: 'pandemic' },
  // shadow / souls
  { a: 'knight', b: 'bone_pile', out: 'skeleton_knight' },
  { a: 'mage', b: 'bone_pile', out: 'bone_mage' },
  { a: 'assassin', b: 'hex_totem', out: 'shadowstalker' },
  { ins: ['bone_mage', 'skeleton_knight', 'hex_totem'], out: 'soul_reaper' },
  { ins: ['soul_reaper', 'shadowstalker', 'hex_totem'], out: 'lich_king' },
  // plant
  { a: 'cleric', b: 'healing_herb', out: 'druid' },
  { a: 'briar_patch', b: 'barricade', out: 'bramble_wall' },
  { a: 'archer', b: 'briar_patch', out: 'bramble_archer' },
  { ins: ['thornwall', 'healing_herb', 'briar_patch'], out: 'ancient_treant' },
  { ins: ['ancient_treant', 'saint', 'heart_crystal'], out: 'world_tree' },
  // machine
  { a: 'crossbow_turret', b: 'gear_cog', out: 'repeater' },
  { a: 'crossbow_turret', b: 'fire_oil', out: 'flame_turret' },
  { a: 'gear_cog', b: 'lightning_rod', out: 'tesla_coil' },
  { a: 'knight', b: 'gear_cog', out: 'clockwork_knight' },
  { ins: ['ballista', 'gear_cog', 'crossbow_turret'], out: 'siege_engine' },
  { ins: ['siege_engine', 'tesla_coil', 'forge'], out: 'war_machine' },
  // gem
  { a: 'mage', b: 'ruby', out: 'ruby_staff' },
  { a: 'mage', b: 'sapphire', out: 'sapphire_sage' },
  { a: 'ruby', b: 'sapphire', out: 'gem_cluster' },
  { ins: ['gem_cluster', 'iron_charm', 'heart_crystal'], out: 'crown_jewel' },
  // beast / blood
  { a: 'wolf_pup', b: 'whetstone', out: 'dire_wolf' },
  { a: 'wolf_pup', b: 'banner', out: 'pack_leader' },
  { a: 'dire_wolf', b: 'blood_chalice', out: 'werewolf' },
  { ins: ['werewolf', 'pack_leader', 'blood_chalice'], out: 'fenrir' },
  { a: 'wolf_pup', b: 'fire_oil', out: 'cinder_hound' },
  { a: 'knight', b: 'blood_chalice', out: 'blood_knight' },
  { a: 'blood_chalice', b: 'heart_crystal', out: 'crimson_altar' },
  // storm / holy / frost
  { a: 'captain', b: 'lightning_rod', out: 'thunder_knight' },
  { a: 'knight', b: 'cleric', out: 'crusader' },
  { a: 'crusader', b: 'lifebloom', out: 'paladin' },
  { a: 'frost_rune', b: 'barricade', out: 'glacier_wall' },
  // mythic fusions
  { ins: ['phoenix_bow', 'chrono_mage', 'heart_crystal'], out: 'eternal_phoenix' },
  { ins: ['archangel', 'juggernaut', 'magic_orb'], out: 'seraph_bastion' },
  { ins: ['archmage', 'dragoon_lance', 'mana_crystal'], out: 'world_ender' },
  // ---- king lineages: two branches per king (each needs that king's uniques)
  // Warlord: Warband
  { a: 'warlord_cleaver', b: 'whetstone', out: 'berserker' },
  { a: 'squire', b: 'barricade', out: 'shield_sergeant' },
  { ins: ['berserker', 'shield_sergeant', 'trophy_rack'], out: 'war_champion' },
  // Warlord: Throne
  { a: 'squire', b: 'iron_charm', out: 'royal_blade' },
  { a: 'war_drum', b: 'banner', out: 'war_horn' },
  { ins: ['royal_blade', 'war_horn', 'heart_crystal'], out: 'iron_throne' },
  // Thorn: Overgrowth
  { a: 'seedling', b: 'thorn_bulwark', out: 'thicket' },
  { a: 'seedling', b: 'healing_herb', out: 'seed_mother' },
  { ins: ['thicket', 'seed_mother', 'seedling'], out: 'endless_forest' },
  // Thorn: Retribution
  { a: 'vengeance_idol', b: 'thorn_bush', out: 'iron_rose' },
  { a: 'martyr_shrine', b: 'briar_patch', out: 'thorn_martyr' },
  { ins: ['iron_rose', 'thorn_martyr', 'iron_charm'], out: 'crown_of_thorns' },
  // Storm: Tempest
  { a: 'thunder_herald', b: 'lightning_rod', out: 'stormbinder' },
  { a: 'spark_acolyte', b: 'magic_orb', out: 'ball_lightning' },
  { ins: ['stormbinder', 'ball_lightning', 'spark_acolyte'], out: 'tempest_avatar' },
  // Storm: Dynamo
  { a: 'storm_beacon', b: 'mana_crystal', out: 'mana_dynamo' },
  { a: 'capacitor', b: 'conduit', out: 'overcharger' },
  { ins: ['mana_dynamo', 'overcharger', 'sapphire'], out: 'storm_heart' },
  // Plague: Contagion
  { a: 'plague_censer', b: 'venom_vial', out: 'miasma' },
  { a: 'rat_swarm', b: 'poison_darter', out: 'rat_king' },
  { ins: ['miasma', 'rat_king', 'venom_vial'], out: 'black_death' },
  // Plague: Hexblood
  { a: 'bleeding_altar', b: 'cursed_effigy', out: 'blood_hex' },
  { a: 'rat_swarm', b: 'whetstone', out: 'flayer' },
  { ins: ['blood_hex', 'flayer', 'hex_totem'], out: 'crimson_plague' },
  // Gambler: House
  { a: 'loaded_dice', b: 'coin_pot', out: 'golden_dice' },
  { a: 'lucky_pot', b: 'gear_cog', out: 'slot_machine' },
  { ins: ['golden_dice', 'slot_machine', 'coin_pot'], out: 'the_house' },
  // Gambler: High Roller
  { a: 'wager_gun', b: 'lens', out: 'ace_gunner' },
  { a: 'card_shark', b: 'loaded_dice', out: 'double_down' },
  { ins: ['ace_gunner', 'double_down', 'card_shark'], out: 'royal_flush' },
  // Necromancer: Legion
  { a: 'ghoul', b: 'barricade', out: 'crypt_guard' },
  { a: 'bone_colossus', b: 'ghoul', out: 'abomination' },
  { ins: ['crypt_guard', 'abomination', 'bone_pile'], out: 'bone_titan' },
  // Necromancer: Soulfire
  { a: 'soul_lantern', b: 'fire_oil', out: 'soul_pyre' },
  { a: 'grave_caller', b: 'hex_totem', out: 'banshee' },
  { ins: ['soul_pyre', 'banshee', 'soul_lantern'], out: 'soul_sovereign' },
];

recipes.push(...hungryRecipes, ...foodRecipes);

for (const r of recipes) { r.ins = r.ins || [r.a, r.b]; r.a = r.ins[0]; r.b = r.ins[1]; }
