// Relics stand on the board. Each owned relic has a body (`relic_<id>`): it takes space (often several hexes) and can lend
// its neighbours something. The relic's global effect (relics.js) works only while its body is placed.
import { thorns, V } from './pieceKit.js?v=4d5cba4';

const ONE = [[0, 0]], LINE2 = [[0, 0], [1, 0]], LINE3 = [[0, 0], [1, 0], [2, 0]], TRI = [[0, 0], [1, 0], [0, 1]], ARC = [[0, 0], [0, -1], [-1, -1]];
const H = ['hero', 'turret'];
const near = (stats, extra = {}) => ({ to: 'all', stats, ...extra });
const byTag = (tag, stats) => near(stats, { tags: [tag] });

// id: [shape, look, hp, extras]
const BODY = {
  ember_charm: [ONE, V('prism', 0xff6622, 0xffcc55, 0.7, 0.36), 8, { adj: byTag('fire', { dmg: 0.25 }) }],
  frost_locket: [ONE, V('prism', 0x88ddff, 0xffffff, 0.7, 0.36), 8, { adj: byTag('frost', { rate: 0.25 }) }],
  storm_jar: [ONE, V('cylinder', 0x4466cc, 0xfff27a, 0.8, 0.36), 10, { adj: byTag('storm', { dmg: 0.25 }) }],
  holy_grail: [ONE, V('cylinder', 0xffdd66, 0xffffff, 0.8, 0.36), 10, { adj: byTag('holy', { hp: 0.4 }) }],
  venom_vial: [ONE, V('cylinder', 0x66cc33, 0xccff77, 0.6, 0.36), 8, { adj: byTag('poison', { dmg: 0.25 }) }],
  shadow_cloak: [LINE2, V('cone', 0x221133, 0x9966ff, 0.8, 0.45), 10, { adj: byTag('shadow', { dmg: 0.2 }) }],
  briar_crown: [LINE3, V('wall', 0x2f6a2f, 0x99dd55, 0.9, 0.6), 70, { solid: true, onDamaged: thorns({ mulDmg: 0.8, flat: 3 }), adj: byTag('plant', { hp: 0.3 }) }],
  gear_box: [LINE2, V('box', 0x778899, 0xffcc66, 0.7, 0.55), 14, { adjScale: [{ per: 'trap', give: 'machine', stats: { rate: 0.1 } }, { per: 'machine', give: 'trap', stats: { dmg: 0.1 } }] }],
  cut_gem: [ONE, V('orb', 0x66eeff, 0xffffff, 0.9, 0.38), 10, { adj: near({ dmg: 0.15, range: 0.1 }, { kinds: H }) }],
  beast_horn: [LINE2, V('cone', 0xccbb99, 0x886644, 0.8, 0.45), 14, { adj: byTag('beast', { dmg: 0.25, rate: 0.1 }) }],
  blood_chalice: [ONE, V('cylinder', 0xaa1122, 0xff6677, 0.8, 0.38), 10, { adj: byTag('blood', { dmg: 0.25 }) }],
  war_drum: [ONE, V('cylinder', 0x884422, 0xffcc66, 0.7, 0.45), 12, { adj: near({ rate: 0.2 }, { kinds: ['hero'] }) }],
  eagle_scope: [ONE, V('cone', 0x998855, 0xffffcc, 1.5, 0.28), 8, { adj: near({ range: 0.25 }, { kinds: H }) }],
  apprentice_tome: [ONE, V('box', 0x553388, 0xffddaa, 0.5, 0.42), 8, { adj: near({ manaCost: -0.25 }) }],
  trapper_gloves: [ONE, V('box', 0x775533, 0xccaa77, 0.4, 0.42), 8, { adj: byTag('trap', { dmg: 0.3 }) }],
  mason_trowel: [LINE3, V('wall', 0x998877, 0xddccbb, 1.0, 0.6), 90, { solid: true }],
  kings_rampart: [ARC, V('wall', 0x8890a0, 0xffd34d, 1.3, 0.65), 160, { solid: true, onDamaged: (g, p, s, d) => d * 0.75, adj: near({ hp: 0.2 }) }],
  lucky_coin: [ONE, V('cylinder', 0xffcc22, 0xffee88, 0.3, 0.4), 6, {}],
  hourglass_sand: [ONE, V('cone', 0xddbb77, 0xffeecc, 1.1, 0.34), 8, {}],
  mana_spring: [TRI, V('cylinder', 0x2288ee, 0xbbf4ff, 0.4, 0.55), 18, { pool: 10, adj: near({ manaCost: -0.15 }) }],
  reapers_scythe: [LINE2, V('box', 0x332244, 0x66ffcc, 1.4, 0.4), 12, { adj: near({ dmg: 0.15 }, { kinds: H }) }],
  phoenix_feather: [ONE, V('cone', 0xff8833, 0xffeeaa, 1.3, 0.28), 8, { adj: near({ hp: 0.25 }) }],
  royal_signet: [ONE, V('orb', 0xffd34d, 0xff4466, 0.8, 0.4), 12, { kingBuff: { dmg: 0.3 } }],
  iron_ring: [ONE, V('cylinder', 0x667788, 0xccddee, 0.5, 0.4), 20, { kingBuff: { armor: 0.08 } }],
  glass_cannon: [LINE2, V('box', 0x99ccff, 0xff6688, 0.9, 0.45), 6, { adj: near({ dmg: 0.3 }, { kinds: H }) }],
  miser_purse: [ONE, V('orb', 0x886633, 0xffdd55, 0.6, 0.4), 8, {}],
  berserker_axe: [LINE2, V('box', 0x884433, 0xff6644, 1.1, 0.45), 16, { adj: near({ rate: 0.2 }, { kinds: ['hero'] }) }],
  cursed_idol: [TRI, V('prism', 0x442255, 0xff55cc, 1.8, 0.55), 40, { solid: true, adj: near({ dmg: 0.25 }) }],
  golden_fork: [ONE, V('prism', 0xffcc33, 0xfff0aa, 1.3, 0.28), 10, { adj: byTag('beast', { dmg: 0.2 }) }],
  bottomless_plate: [ONE, V('cylinder', 0xd8d0c0, 0xc8602a, 0.4, 0.5), 14, { adj: near({ hp: 0.15 }, { kinds: H }) }],
  blood_banner: [ONE, V('prism', 0xaa1111, 0xffcc44, 1.7, 0.28), 14, { adj: near({ dmg: 0.2 }, { tags: ['melee'] }) }],
  briar_heart: [TRI, V('cone', 0x335522, 0xff4466, 0.9, 0.6), 60, { solid: true, onDamaged: thorns({ mulDmg: 1.2, flat: 5 }), adj: byTag('plant', { hp: 0.3 }) }],
  leyline_spike: [ONE, V('cone', 0x5566dd, 0xffffaa, 2.0, 0.3), 12, { pool: 8, adj: byTag('storm', { rate: 0.25 }) }],
  rot_censer: [LINE2, V('cylinder', 0x556622, 0xbbff44, 0.9, 0.45), 12, { adj: byTag('poison', { dmg: 0.3 }) }],
  loaded_dice: [ONE, V('box', 0xffffff, 0xcc2222, 0.5, 0.36), 8, {}],
  soul_lantern: [ONE, V('prism', 0x226655, 0x88ffdd, 1.1, 0.34), 10, { adj: byTag('shadow', { dmg: 0.25 }) }],
};
const THEMES = ['fire', 'frost', 'storm', 'holy', 'poison', 'shadow', 'plant', 'machine', 'gem', 'beast', 'blood'];

export function buildRelicPieces(relics) {
  const out = {};
  for (const [id, r] of Object.entries(relics)) {
    const [shape, vis, hp, extra] = BODY[id] || [ONE, V('prism', 0xccaa55, 0xffffff, 0.9, 0.4), 10, {}];
    const pid = 'relic_' + id;
    out[pid] = { id: pid, relic: id, name: r.name, icon: r.icon, rarity: r.rarity, tier: 1, kind: extra.solid ? 'wall' : 'buff', shop: false, cost: 0, desc: r.desc, vis, shape, stats: { hp }, tags: [extra.solid ? 'wall' : 'buff', ...(r.tags || []).filter((t) => THEMES.includes(t))].slice(0, 3), ...extra };
  }
  return out;
}
