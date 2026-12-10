// Second-pass piece models: the silhouette says what a piece is and what it is good at.
// Tanks are wide and plated behind big shields, shooters carry oversized weapons (longer range, bigger weapon),
// casters have tall staffs and hats, beasts walk on four legs, and objects look like the thing they are named after.
// Models face +x, Y is up. Registered into PIECE_MODELS; import after pieceModels.js so these win.
import * as THREE from 'three';
import { PIECE_MODELS, PIECE_TOP, TIER_COL, tint } from './models.js?v=45ef186';

const Y0 = 0.12;
const STEEL = 0xc6ceda, IRON = 0x6c7482, DARK = 0x2a2830, WOOD = 0x7a5530, WOOD2 = 0x54381f, GOLD = 0xffcc3d,
  BONE = 0xe8e0c8, SKIN = 0xe8bf98, FIRE = 0xff7a1a, FIRE2 = 0xffd34d, ICE = 0xbfeaff, BOLT = 0xfff27a,
  VENOM = 0x8be83a, SOUL = 0x6af0d8, BLOOD = 0xc0222e, LEAF = 0x2f7a30, LEAF2 = 0x49a03a, THORN = 0xd6e88a, STONE = 0x8a8692;
const G = { glow: true }, GF = { glow: true, float: true };

const UP = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
/** A cylinder / cone / box running from point a to point c with radius r. */
function limb(b, color, a, c, r, shape = 'cyl', o = {}) {
  _d.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
  const len = _d.length(); _q.setFromUnitVectors(UP, _d.normalize()); _e.setFromQuaternion(_q);
  const k = shape === 'box' ? 2 * r : r;
  b.p(shape, color, [k, len, k], [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], { ...o, rx: _e.x, ry: _e.y, rz: _e.z });
}
const ball = (b, c, r, pos, o) => b.p('sph', c, [r, r, r], pos, o);
const box = (b, c, s, pos, o) => b.p('box', c, s, pos, o);
const ring = (n, fn, off = 0) => { for (let i = 0; i < n; i++) { const a = off + i * Math.PI * 2 / n; fn(Math.cos(a), Math.sin(a), i); } };
const flame = (b, pos, s = 1, c = FIRE) => { b.p('cone', c, [0.12 * s, 0.36 * s, 0.12 * s], [pos[0], pos[1] + 0.18 * s, pos[2]], G); b.p('cone', FIRE2, [0.06 * s, 0.2 * s, 0.06 * s], [pos[0] + 0.05 * s, pos[1] + 0.12 * s, pos[2]], G); };
const skull = (b, pos, r = 0.14, eye = SOUL) => {
  const [x, y, z] = pos; ball(b, BONE, r, pos); box(b, BONE, [r * 0.9, r * 0.55, r * 1.1], [x + r * 0.35, y - r * 0.75, z]);
  for (const s of [-1, 1]) { ball(b, DARK, r * 0.28, [x + r * 0.82, y + r * 0.05, z + s * r * 0.38]); ball(b, eye, r * 0.13, [x + r * 1.04, y + r * 0.05, z + s * r * 0.38], G); }
};
const bone = (b, a, c, r = 0.05, col = BONE) => { limb(b, col, a, c, r); ball(b, col, r * 1.7, a); ball(b, col, r * 1.7, c); };
const bolt = (b, pos, s = 1, c = BOLT, o = G) => { const [x, y, z] = pos; limb(b, c, [x, y + 0.2 * s, z - 0.07 * s], [x, y, z + 0.06 * s], 0.035 * s, 'box', o); limb(b, c, [x, y, z + 0.06 * s], [x, y - 0.04 * s, z - 0.05 * s], 0.035 * s, 'box', o); limb(b, c, [x, y - 0.04 * s, z - 0.05 * s], [x, y - 0.24 * s, z + 0.04 * s], 0.028 * s, 'box', o); };

// ------------------------------------------------------------------ people
/**
 * o: col, acc, w (girth), h (height), armor 0..2, robe, head, cape, skin
 * Returns anchor points: R (weapon hand, +z), L (off hand, -z), top, chest.
 */
function person(b, o) {
  const col = o.col, acc = o.acc ?? GOLD, w = o.w ?? 1, h = o.h ?? 1, armor = o.armor ?? 0, skin = o.skin ?? SKIN;
  const hip = Y0 + 0.32 * h, sh = Y0 + 0.74 * h, head = Y0 + 0.96 * h;
  if (o.robe) {
    b.p('cone', col, [0.4 * w, 0.8 * h, 0.4 * w], [0, Y0 + 0.4 * h, 0]);
    b.p('tcone', col, [0.2 * w, 0.34 * h, 0.2 * w], [0, sh - 0.12 * h, 0]);
    b.p('tor', acc, [0.33 * w, 0.4, 0.33 * w], [0, Y0 + 0.14 * h, 0]);
  } else {
    for (const s of [-1, 1]) {
      limb(b, armor ? IRON : tint(col, 0.55), [0, Y0, s * 0.15 * w], [0, hip, s * 0.11 * w], 0.085 * w);
      box(b, armor ? IRON : WOOD2, [0.26 * w, 0.09, 0.17 * w], [0.05, Y0 + 0.045, s * 0.16 * w]);
    }
    b.p('tcone', col, [0.24 * w, 0.18 * h, 0.27 * w], [0, hip + 0.02, 0]);
    box(b, col, [0.32 * w, 0.34 * h, 0.44 * w], [0, hip + 0.25 * h, 0]);
    box(b, acc, [0.34 * w, 0.07, 0.46 * w], [0, hip + 0.1 * h, 0]);
  }
  if (armor) box(b, armor > 1 ? IRON : STEEL, [0.36 * w, 0.22 * h, 0.48 * w], [0.02, sh - 0.12 * h, 0]);
  if (armor > 1) { box(b, acc, [0.38 * w, 0.05, 0.14 * w], [0.03, sh - 0.12 * h, 0]); box(b, STEEL, [0.3 * w, 0.12, 0.5 * w], [0, hip + 0.01, 0]); }
  for (const s of [-1, 1]) {
    const px = [0, sh - 0.04, s * 0.27 * w];
    if (armor) { b.p('sph', STEEL, [0.15 * w * (armor > 1 ? 1.35 : 1), 0.13 * (armor > 1 ? 1.3 : 1), 0.15 * w * (armor > 1 ? 1.35 : 1)], [0, sh + 0.01, s * 0.3 * w]); if (armor > 1) b.p('cone', acc, [0.05, 0.16, 0.05], [0, sh + 0.2, s * 0.34 * w], { rx: s * 0.4 }); }
    else ball(b, tint(col, 0.85), 0.1 * w, px);
    limb(b, o.bare ? skin : tint(col, 0.8), px, [0.24, Y0 + 0.5 * h, s * 0.36 * w], 0.065 * w);
    ball(b, armor > 1 ? STEEL : skin, 0.075 * w, [0.26, Y0 + 0.5 * h, s * 0.36 * w]);
  }
  headgear(b, o.head || 'bare', head, col, acc, skin);
  if (o.cape != null) limb(b, o.cape, [-0.2 * w, sh, 0], [-0.42 * w, Y0 + 0.14, 0], 0.03, 'box'), box(b, o.cape, [0.05, 0.6 * h, 0.5 * w], [-0.3 * w, Y0 + 0.45 * h, 0], { rz: -0.26 });
  return { R: [0.26, Y0 + 0.5 * h, 0.36 * w], L: [0.26, Y0 + 0.5 * h, -0.36 * w], top: head + 0.2, head, sh, h, w };
}
function headgear(b, kind, y, col, acc, skin) {
  if (kind === 'skull') { skull(b, [0, y, 0], 0.18); return; }
  ball(b, skin, 0.17, [0, y, 0]);
  for (const s of [-1, 1]) ball(b, DARK, 0.028, [0.155, y + 0.02, s * 0.065]);
  switch (kind) {
    case 'helm': ball(b, STEEL, 0.19, [-0.02, y + 0.06, 0]); box(b, STEEL, [0.05, 0.14, 0.05], [0.17, y + 0.03, 0]); box(b, acc, [0.3, 0.1, 0.05], [-0.06, y + 0.26, 0]); break;
    case 'greathelm': b.p('cyl', STEEL, [0.2, 0.34, 0.2], [0, y + 0.04, 0]); box(b, DARK, [0.05, 0.05, 0.27], [0.19, y + 0.07, 0]); box(b, DARK, [0.05, 0.16, 0.05], [0.19, y - 0.02, 0]); b.p('cone', acc, [0.07, 0.18, 0.07], [0, y + 0.29, 0]); break;
    case 'plume': ball(b, STEEL, 0.19, [-0.02, y + 0.06, 0]); limb(b, acc, [0, y + 0.22, 0], [-0.34, y + 0.34, 0], 0.09, 'cone'); ball(b, acc, 0.09, [-0.04, y + 0.27, 0]); break;
    case 'horned': ball(b, IRON, 0.19, [-0.02, y + 0.06, 0]); for (const s of [-1, 1]) limb(b, BONE, [0, y + 0.12, s * 0.15], [0.05, y + 0.38, s * 0.34], 0.065, 'cone'); break;
    case 'hood': ball(b, tint(col, 0.75), 0.2, [-0.05, y + 0.04, 0]); b.p('cone', tint(col, 0.75), [0.16, 0.26, 0.16], [-0.13, y + 0.2, 0], { rz: 0.6 }); break;
    case 'wizard': b.p('cyl', tint(col, 0.8), [0.31, 0.04, 0.31], [0, y + 0.1, 0]); b.p('cone', col, [0.21, 0.5, 0.21], [-0.04, y + 0.36, 0], { rz: 0.18 }); b.p('tor', acc, [0.19, 0.3, 0.19], [0, y + 0.15, 0]); break;
    case 'tophat': b.p('cyl', DARK, [0.27, 0.04, 0.27], [0, y + 0.12, 0]); b.p('cyl', DARK, [0.17, 0.27, 0.17], [0, y + 0.27, 0]); b.p('cyl', acc, [0.18, 0.06, 0.18], [0, y + 0.17, 0]); break;
    case 'crown': b.p('cyl', GOLD, [0.16, 0.09, 0.16], [0, y + 0.16, 0]); ring(6, (c, s) => b.p('cone', GOLD, [0.04, 0.14, 0.04], [c * 0.13, y + 0.26, s * 0.13])); ball(b, acc, 0.04, [0.17, y + 0.17, 0], G); break;
    case 'halo': ball(b, 0xf4e4a8, 0.19, [-0.05, y + 0.04, 0]); b.p('tor', 0xfff0a0, [0.24, 0.3, 0.24], [0, y + 0.34, 0], GF); break;
    case 'beak': ball(b, DARK, 0.19, [-0.03, y + 0.03, 0]); limb(b, BONE, [0.1, y, 0], [0.46, y - 0.12, 0], 0.09, 'cone'); for (const s of [-1, 1]) ball(b, VENOM, 0.04, [0.15, y + 0.06, s * 0.08], G); b.p('cyl', DARK, [0.3, 0.04, 0.3], [-0.03, y + 0.17, 0]); b.p('cyl', DARK, [0.16, 0.16, 0.16], [-0.03, y + 0.25, 0]); break;
    default: ball(b, o_hair(col), 0.17, [-0.05, y + 0.07, 0]);
  }
}
const o_hair = (col) => tint(col, 0.45);

// ------------------------------------------------------------------ weapons
function sword(b, at, len = 0.6, blade = STEEL, thick = 1, glow = false) {
  const [x, y, z] = at, tip = [x + len * 0.55, y + len * 0.85, z + 0.04];
  limb(b, WOOD2, [x - 0.06, y - 0.1, z], [x + 0.04, y + 0.05, z], 0.035);
  box(b, GOLD, [0.07, 0.06, 0.24 * thick], [x + 0.05, y + 0.07, z], { rz: -0.55 });
  limb(b, blade, [x + 0.05, y + 0.08, z], tip, 0.04 * thick, 'box', glow ? G : {});
  limb(b, blade, tip, [tip[0] + 0.07, tip[1] + 0.11, tip[2]], 0.06 * thick, 'cone', glow ? G : {});
}
function axe(b, at, s = 1, blade = STEEL, double = false) {
  const [x, y, z] = at, top = [x + 0.22 * s, y + 0.62 * s, z + 0.06];
  limb(b, WOOD, [x - 0.1, y - 0.22, z], top, 0.04 * s);
  for (const d of double ? [-1, 1] : [1]) { b.p('prism', blade, [0.24 * s, 0.07, 0.24 * s], [top[0] + d * 0.17 * s, top[1] - 0.08 * s, top[2]], { rx: Math.PI / 2, ry: d > 0 ? Math.PI / 2 : -Math.PI / 2 }); }
  b.p('cone', blade, [0.05, 0.16, 0.05], [top[0] + 0.03, top[1] + 0.07, top[2]], { rz: -0.35 });
}
function cleaver(b, at, s = 1) {
  const [x, y, z] = at;
  limb(b, WOOD2, [x - 0.1, y - 0.15, z], [x + 0.14, y + 0.24 * s, z + 0.05], 0.05);
  box(b, STEEL, [0.38 * s, 0.7 * s, 0.07], [x + 0.35 * s, y + 0.52 * s, z + 0.07], { rz: -0.5 });
  box(b, BLOOD, [0.09 * s, 0.7 * s, 0.08], [x + 0.51 * s, y + 0.6 * s, z + 0.07], { rz: -0.5 });
}
function hammer(b, at, s = 1, head = STEEL, glow = false) {
  const [x, y, z] = at, top = [x + 0.2 * s, y + 0.6 * s, z + 0.06];
  limb(b, WOOD, [x - 0.1, y - 0.2, z], top, 0.045);
  box(b, head, [0.44 * s, 0.26 * s, 0.26 * s], top, { rz: -0.32 });
  box(b, glow ? BOLT : GOLD, [0.1 * s, 0.29 * s, 0.29 * s], top, { rz: -0.32, glow });
}
function spear(b, at, len = 1.5, tipCol = STEEL, kind = 'spear') {
  const [x, y, z] = at, back = [x - len * 0.3, y - len * 0.1, z], tip = [x + len * 0.75, y + len * 0.32, z];
  limb(b, WOOD, back, tip, 0.032);
  const d = [(tip[0] - back[0]), (tip[1] - back[1])], n = Math.hypot(...d), u = [d[0] / n, d[1] / n];
  limb(b, tipCol, tip, [tip[0] + u[0] * 0.34, tip[1] + u[1] * 0.34, z], kind === 'lance' ? 0.12 : 0.085, 'cone', tipCol === FIRE ? G : {});
  if (kind === 'lance') b.p('cone', GOLD, [0.16, 0.22, 0.16], [x + 0.14, y + 0.07, z], { rz: -1.17 });
  if (kind === 'halberd') b.p('prism', tipCol, [0.22, 0.06, 0.22], [tip[0] - u[0] * 0.08 - 0.06, tip[1] + 0.12, z], { rx: Math.PI / 2 });
  if (tipCol === FIRE) flame(b, [tip[0] - 0.1, tip[1] - 0.05, z], 0.9);
}
/** A bow held out front. s is its half height: bigger range, bigger bow. */
function bow(b, at, s = 0.42, wood = WOOD, arrow = STEEL, glow = false) {
  const x = at[0] + 0.14, y = Math.max(at[1], Y0 + s + 0.04), z = at[2] * 0.7;
  const pts = [];
  for (let i = 0; i <= 6; i++) { const t = i / 6 * 2 - 1; pts.push([x + (1 - t * t) * s * 0.45 - s * 0.12, y + t * s, z]); }
  for (let i = 0; i < 6; i++) limb(b, wood, pts[i], pts[i + 1], 0.03 + s * 0.028);
  limb(b, 0xf0f0f0, pts[0], [x - s * 0.34, y, z], 0.009); limb(b, 0xf0f0f0, [x - s * 0.34, y, z], pts[6], 0.009);
  limb(b, WOOD2, [x - s * 0.34, y, z], [x + s * 0.8, y, z], 0.018 + s * 0.012);
  limb(b, arrow, [x + s * 0.8, y, z], [x + s * 0.8 + 0.1 + s * 0.2, y, z], 0.05 + s * 0.05, 'cone', glow ? G : {});
  if (glow) flame(b, [x + s * 0.8, y - 0.02, z], 0.6, arrow);
}
function quiver(b, w = 1) { limb(b, WOOD2, [-0.24, Y0 + 0.4, -0.08], [-0.34 * w, Y0 + 0.88, 0.14], 0.085); for (let i = -1; i <= 1; i++) limb(b, 0xf0e8d0, [-0.34, Y0 + 0.86, 0.14 + i * 0.05], [-0.4, Y0 + 1.06, 0.16 + i * 0.07], 0.016); }
function staff(b, at, orb, len = 1.2, size = 0.12, kind = 'orb') {
  const x = at[0] + 0.04, z = at[2] + 0.06, top = Y0 + len;
  limb(b, WOOD, [x, Y0, z], [x, top, z], 0.035);
  if (kind === 'cross') { box(b, orb, [0.09, 0.34, 0.09], [x, top + 0.17, z], G); box(b, orb, [0.09, 0.09, 0.3], [x, top + 0.21, z], G); }
  else if (kind === 'skull') { skull(b, [x, top + 0.12, z], 0.13, orb); }
  else { b.p(kind === 'gem' ? 'oct' : 'sph', orb, [size, size * (kind === 'gem' ? 1.5 : 1), size], [x, top + size + 0.04, z], G); ring(3, (c, s) => limb(b, GOLD, [x, top - 0.04, z], [x + c * size * 0.9, top + size * 0.9, z + s * size * 0.9], 0.018)); }
}
const orbit = (b, color, n, r, y, size = 0.08, shape = 'oct') => ring(n, (c, s) => b.p(shape, color, [size, size * 1.4, size], [c * r, y, s * r], GF), 0.5);
function dagger(b, at, col = STEEL, glow = false) { const [x, y, z] = at; box(b, GOLD, [0.05, 0.05, 0.14], [x + 0.05, y, z]); limb(b, col, [x + 0.06, y, z], [x + 0.44, y + 0.12, z], 0.055, 'cone', glow ? G : {}); }
function shield(b, at, kind, face, trim = GOLD) {
  const [x, y, z] = at;
  if (kind === 'tower') {
    box(b, face, [0.1, 0.92, 0.6], [x + 0.14, Y0 + 0.5, z * 0.75]); box(b, trim, [0.12, 0.07, 0.64], [x + 0.14, Y0 + 0.94, z * 0.75]); box(b, trim, [0.12, 0.07, 0.64], [x + 0.14, Y0 + 0.07, z * 0.75]);
    box(b, trim, [0.13, 0.86, 0.08], [x + 0.14, Y0 + 0.5, z * 0.75]); ball(b, trim, 0.1, [x + 0.22, Y0 + 0.55, z * 0.75]);
    for (const dy of [0.2, 0.8]) for (const dz of [-0.22, 0.22]) ball(b, STEEL, 0.035, [x + 0.2, Y0 + dy, z * 0.75 + dz]);
  } else if (kind === 'kite') {
    box(b, face, [0.08, 0.36, 0.4], [x + 0.1, y + 0.08, z]); b.p('pyr', face, [0.06, 0.28, 0.28], [x + 0.1, y - 0.23, z], { rx: Math.PI, ry: 0 });
    box(b, trim, [0.1, 0.4, 0.08], [x + 0.11, y + 0.05, z]); box(b, trim, [0.1, 0.08, 0.3], [x + 0.11, y + 0.1, z]);
  } else { b.p('cyl', face, [0.27, 0.08, 0.27], [x + 0.1, y, z], { rz: Math.PI / 2 }); ball(b, trim, 0.08, [x + 0.16, y, z]); }
}
function gun(b, at, len = 0.8, barrel = IRON) {
  const [x, y, z] = at, zz = z * 0.6;
  limb(b, WOOD, [x - 0.3, y - 0.1, zz], [x + 0.08, y + 0.03, zz], 0.07);
  limb(b, barrel, [x, y + 0.04, zz], [x + len, y + 0.04, zz], 0.05);
  b.p('tor', GOLD, [0.075, 0.12, 0.075], [x + len, y + 0.04, zz], { rz: Math.PI / 2 });
  b.p('cyl', GOLD, [0.04, 0.22, 0.04], [x + len * 0.4, y + 0.14, zz], { rz: Math.PI / 2 });
}
const bomb = (b, pos, r = 0.17) => { ball(b, DARK, r, pos); limb(b, WOOD, [pos[0], pos[1] + r * 0.8, pos[2]], [pos[0] + 0.08, pos[1] + r * 1.5, pos[2]], 0.02); ball(b, FIRE2, 0.05, [pos[0] + 0.1, pos[1] + r * 1.6, pos[2]], G); };
const card = (b, pos, rz, o = G) => { box(b, 0xffffff, [0.02, 0.26, 0.18], pos, { rx: rz, ...o }); box(b, BLOOD, [0.03, 0.07, 0.06], [pos[0] + 0.005, pos[1], pos[2]], { rx: rz + 0.78, ...o }); };
function scythe(b, at, glowCol = SOUL) {
  const x = at[0], z = at[2] + 0.08;
  limb(b, WOOD2, [x - 0.05, Y0, z], [x + 0.1, Y0 + 1.55, z], 0.04);
  limb(b, STEEL, [x + 0.1, Y0 + 1.52, z], [x + 0.5, Y0 + 1.5, z - 0.1], 0.04, 'box'); limb(b, STEEL, [x + 0.5, Y0 + 1.5, z - 0.1], [x + 0.78, Y0 + 1.16, z - 0.2], 0.09, 'cone');
  limb(b, glowCol, [x + 0.15, Y0 + 1.46, z], [x + 0.62, Y0 + 1.34, z - 0.14], 0.015, 'box', G);
}
function wings(b, col, y, s = 1, o = G) {
  for (const d of [-1, 1]) for (let i = 0; i < 4; i++) {
    const a = [-0.2, y - i * 0.06 * s, d * 0.2], c = [-0.34 - i * 0.05, y + (0.55 - i * 0.24) * s, d * (0.85 - i * 0.08) * s];
    limb(b, i % 2 ? tint(col, 0.9) : col, a, c, 0.1 * s - i * 0.012, 'cone', o);
  }
}

// ------------------------------------------------------------------ creatures
/** Four-legged beast. s = size. */
function wolf(b, s, col, o = {}) {
  const eye = o.eye ?? 0xffd34d, y = Y0 + 0.36 * s;
  for (const fx of [-0.3, 0.26]) for (const d of [-1, 1]) { limb(b, tint(col, 0.75), [fx * s, y, d * 0.16 * s], [(fx + 0.05) * s, Y0, d * 0.19 * s], 0.075 * s); box(b, tint(col, 0.6), [0.16 * s, 0.07, 0.11 * s], [(fx + 0.1) * s, Y0 + 0.035, d * 0.19 * s]); }
  b.p('sph', col, [0.4 * s, 0.24 * s, 0.24 * s], [-0.08 * s, y + 0.08 * s, 0]);
  b.p('sph', tint(col, 1.12), [0.27 * s, 0.31 * s, 0.31 * s], [0.2 * s, y + 0.15 * s, 0]);
  const hx = 0.46 * s, hy = y + 0.4 * s;
  limb(b, col, [0.24 * s, y + 0.2 * s, 0], [hx, hy, 0], 0.15 * s);
  ball(b, col, 0.18 * s, [hx, hy, 0]);
  limb(b, tint(col, 0.85), [hx + 0.08 * s, hy - 0.03 * s, 0], [hx + 0.38 * s, hy - 0.09 * s, 0], 0.11 * s, 'cone');
  for (const d of [-1, 1]) { b.p('pyr', tint(col, 0.7), [0.08 * s, 0.2 * s, 0.08 * s], [hx - 0.05 * s, hy + 0.2 * s, d * 0.1 * s], { rx: d * 0.25 }); ball(b, eye, 0.035 * s, [hx + 0.15 * s, hy + 0.05 * s, d * 0.09 * s], G); b.p('cone', 0xffffff, [0.02 * s, 0.08 * s, 0.02 * s], [hx + 0.2 * s, hy - 0.13 * s, d * 0.06 * s], { rx: Math.PI }); }
  limb(b, tint(col, 0.9), [-0.38 * s, y + 0.12 * s, 0], [-0.72 * s, y + 0.38 * s, 0], 0.11 * s, 'cone');
  if (o.mane != null) for (let i = 0; i < 5; i++) b.p('cone', o.mane, [0.08 * s, 0.26 * s, 0.08 * s], [(0.3 - i * 0.14) * s, y + (0.46 - i * 0.04) * s, 0], { rz: 0.55, glow: !!o.glow });
}
function rat(b, x, z, s, yaw, col = 0x6a5a52) {
  const c = Math.cos(yaw), n = Math.sin(yaw), at = (f, y) => [x + c * f * s, Y0 + y * s, z - n * f * s];
  b.p('sph', col, [0.22 * s, 0.14 * s, 0.14 * s], at(0, 0.14), { ry: yaw });
  limb(b, col, at(0.12, 0.17), at(0.4, 0.13), 0.1 * s, 'cone');
  ball(b, 0xff4455, 0.025 * s, at(0.28, 0.21), G);
  for (const d of [-1, 1]) ball(b, 0xd89a9a, 0.055 * s, [x + c * 0.15 * s + n * d * 0.08 * s, Y0 + 0.28 * s, z - n * 0.15 * s + c * d * 0.08 * s]);
  limb(b, 0xd89a9a, at(-0.18, 0.11), at(-0.5, 0.2), 0.022 * s);
}
function treant(b, s, leaf, leaf2) {
  const bark = 0x6a4a2c;
  for (const d of [-1, 1]) { limb(b, bark, [0, Y0 + 0.5 * s, d * 0.15 * s], [0.12, Y0, d * 0.36 * s], 0.15 * s, 'tcone'); limb(b, bark, [0, Y0 + 0.95 * s, d * 0.25 * s], [0.34 * s, Y0 + 0.45 * s, d * 0.68 * s], 0.12 * s); ball(b, tint(bark, 0.8), 0.19 * s, [0.38 * s, Y0 + 0.4 * s, d * 0.72 * s]); }
  b.p('tcone', bark, [0.38 * s, 0.9 * s, 0.38 * s], [0, Y0 + 0.75 * s, 0]);
  for (const d of [-1, 1]) box(b, FIRE2, [0.05, 0.07, 0.11 * s], [0.29 * s, Y0 + 0.95 * s, d * 0.11 * s], G);
  box(b, DARK, [0.06, 0.08, 0.22 * s], [0.31 * s, Y0 + 0.74 * s, 0]);
  for (const [x, y, z, r, c] of [[0, 1.5, 0, 0.48, leaf], [-0.22, 1.35, 0.35, 0.32, leaf2], [-0.22, 1.35, -0.35, 0.32, leaf2], [0.1, 1.75, 0.15, 0.3, leaf2]]) ball(b, c, r * s, [x * s, Y0 + y * s, z * s]);
}
function ghost(b, s, col, o = GF) {
  b.p('cone', col, [0.34 * s, 0.8 * s, 0.34 * s], [-0.05, Y0 + 0.55 * s, 0], { ...o, rx: Math.PI });
  ball(b, col, 0.25 * s, [0, Y0 + 1.05 * s, 0], o);
  for (const d of [-1, 1]) { limb(b, col, [0, Y0 + 0.85 * s, d * 0.2 * s], [0.4 * s, Y0 + 0.95 * s, d * 0.5 * s], 0.08 * s, 'cone', o); ball(b, DARK, 0.055 * s, [0.22 * s, Y0 + 1.1 * s, d * 0.09 * s], { float: true }); }
  b.p('sph', DARK, [0.05 * s, 0.11 * s, 0.07 * s], [0.23 * s, Y0 + 0.93 * s, 0], { float: true });
}
function skeletonBody(b, s, w, eye = SOUL, armorCol = null) {
  for (const d of [-1, 1]) { bone(b, [0, Y0, d * 0.17 * w], [0, Y0 + 0.4 * s, d * 0.1 * w], 0.045 * w); bone(b, [0, Y0 + 0.74 * s, d * 0.27 * w], [0.28, Y0 + 0.48 * s, d * 0.38 * w], 0.045 * w); }
  limb(b, BONE, [0, Y0 + 0.38 * s, 0], [0, Y0 + 0.8 * s, 0], 0.055 * w);
  for (let i = 0; i < 3; i++) b.p('tor', BONE, [(0.2 - i * 0.025) * w, 0.2, (0.25 - i * 0.03) * w], [0, Y0 + (0.72 - i * 0.1) * s, 0]);
  if (armorCol != null) for (const d of [-1, 1]) b.p('sph', armorCol, [0.17 * w, 0.13, 0.17 * w], [0, Y0 + 0.8 * s, d * 0.3 * w]);
  skull(b, [0.02, Y0 + 1.0 * s, 0], 0.17 * Math.max(1, w * 0.85), eye);
  return { R: [0.28, Y0 + 0.48 * s, 0.38 * w], L: [0.28, Y0 + 0.48 * s, -0.38 * w], head: Y0 + 1.0 * s };
}

// ------------------------------------------------------------------ structures
const post = (b, x, z, h, c = WOOD, r = 0.07) => limb(b, c, [x, Y0, z], [x, Y0 + h, z], r);
const plinth = (b, c = STONE, r = 0.45, h = 0.16) => b.p('hex', c, [r, h, r], [0, Y0 + h / 2, 0]);
const smoke = (b, col, y, s = 1) => { for (const [x, dy, z, r] of [[0, 0, 0, 0.24], [0.25, 0.18, 0.12, 0.17], [-0.2, 0.28, -0.15, 0.2], [0.05, 0.5, 0.08, 0.13]]) ball(b, col, r * s, [x * s, y + dy * s, z * s], GF); };
const candle = (b, x, z, y = Y0) => { b.p('cyl', 0xf0e6d0, [0.05, 0.2, 0.05], [x, y + 0.1, z]); flame(b, [x, y + 0.18, z], 0.4); };
const puddle = (b, c, r) => b.p('cyl', c, [r, 0.03, r], [0, Y0 + 0.02, 0], G);
function altar(b, stone, liquid) { box(b, stone, [0.6, 0.4, 0.8], [0, Y0 + 0.2, 0]); box(b, tint(stone, 1.25), [0.76, 0.12, 0.96], [0, Y0 + 0.46, 0]); b.p('cyl', liquid, [0.26, 0.04, 0.26], [0, Y0 + 0.53, 0], G); for (const d of [-1, 1]) { box(b, liquid, [0.04, 0.34, 0.07], [0.39, Y0 + 0.32, d * 0.2], G); candle(b, -0.2, d * 0.38, Y0 + 0.52); } }
function crown(b, y, r, col, gem, o = { float: true }) { b.p('tor', col, [r, r * 1.6, r], [0, y, 0], o); ring(7, (c, s, i) => b.p('cone', col, [0.06, i % 2 ? 0.2 : 0.34, 0.06], [c * r, y + (i % 2 ? 0.14 : 0.2), s * r], o)); ball(b, gem, 0.08, [r, y, 0], GF); }
function banner(b, cloth, emblem, h = 1.5) { post(b, 0, -0.05, h, WOOD2, 0.05); box(b, GOLD, [0.09, 0.07, 0.8], [0, Y0 + h - 0.05, 0.32]); box(b, cloth, [0.05, 0.62, 0.68], [0, Y0 + h - 0.4, 0.35]); for (const d of [0.18, 0.52]) b.p('pyr', cloth, [0.04, 0.22, 0.2], [0, Y0 + h - 0.8, d], { rx: Math.PI }); ball(b, emblem, 0.13, [0.04, Y0 + h - 0.38, 0.35], G); }
function drum(b, s, trim) { b.p('cyl', BLOOD, [0.42 * s, 0.46 * s, 0.42 * s], [0, Y0 + 0.28 * s, 0]); for (const y of [0.06, 0.5]) b.p('tor', trim, [0.43 * s, 0.4, 0.43 * s], [0, Y0 + y * s, 0]); b.p('cyl', 0xe8d8b0, [0.4 * s, 0.05, 0.4 * s], [0, Y0 + 0.53 * s, 0]); ring(8, (c, n) => limb(b, 0xe8d8b0, [c * 0.43 * s, Y0 + 0.08, n * 0.43 * s], [Math.cos(Math.atan2(n, c) + 0.4) * 0.43 * s, Y0 + 0.48 * s, Math.sin(Math.atan2(n, c) + 0.4) * 0.43 * s], 0.014)); for (const d of [-1, 1]) { limb(b, WOOD, [0.2, Y0 + 0.62 * s, d * 0.05], [-0.18, Y0 + 0.9 * s, d * 0.36], 0.03); ball(b, BONE, 0.07, [-0.2, Y0 + 0.92 * s, d * 0.38]); } }
function horn(b, s, col) { for (const d of [-0.25, 0.25]) post(b, -0.1, d * s, 0.34 * s, WOOD2); const pts = [[-0.48, 0.34], [-0.24, 0.4], [0.02, 0.45], [0.26, 0.58], [0.4, 0.8]]; for (let i = 0; i < pts.length - 1; i++) limb(b, col, [pts[i][0] * s, Y0 + pts[i][1] * s, 0], [pts[i + 1][0] * s, Y0 + pts[i + 1][1] * s, 0], (0.05 + i * 0.045) * s); for (const [x, y, r] of [[-0.12, 0.43, 0.11], [0.4, 0.8, 0.22]]) b.p('tor', GOLD, [r * s, r * s * 1.4, r * s], [x * s, Y0 + y * s, 0], { rz: -0.55 }); for (let i = 1; i <= 2; i++) b.p('tor', FIRE2, [0.16 + i * 0.11, 0.12, 0.16 + i * 0.11], [(0.4 + i * 0.15) * s, Y0 + (0.8 + i * 0.17) * s, 0], { rz: -0.65, glow: true, float: true }); }
function die(b, pos, s, face, pip, o = {}) { const [x, y, z] = pos; box(b, face, [s, s, s], pos, o); const k = s * 0.26; for (const [dx, dz] of [[-k, -k], [0, 0], [k, k]]) box(b, pip, [s * 0.14, 0.03, s * 0.14], [x + dx, y + s / 2, z + dz], o); for (const [dy, dz] of [[k, k], [-k, -k]]) box(b, pip, [0.03, s * 0.14, s * 0.14], [x + s / 2, y + dy, z + dz], o); }
function coins(b, x, z, n, y = Y0) { for (let i = 0; i < n; i++) b.p('cyl', i % 2 ? 0xffe27a : GOLD, [0.11, 0.04, 0.11], [x + (i % 3) * 0.012, y + 0.025 + i * 0.045, z]); }
function gem(b, col, pos, s, o = GF) { b.p('oct', col, [s, s * 1.35, s], pos, o); b.p('oct', tint(col, 1.6), [s * 0.45, s * 0.7, s * 0.45], [pos[0] + s * 0.55, pos[1] + s * 0.2, pos[2]], o); }
function gear(b, pos, r, col, o = { rz: Math.PI / 2 }) { b.p('cyl', col, [r, 0.11, r], pos, o); b.p('cyl', DARK, [r * 0.32, 0.13, r * 0.32], pos, o); ring(8, (c, s) => box(b, col, [0.11, r * 0.34, r * 0.34], [pos[0], pos[1] + c * r * 1.08, pos[2] + s * r * 1.08], { rx: Math.atan2(s, c) })); }
function chalice(b, s, metal, liquid) { b.p('cyl', metal, [0.26 * s, 0.07, 0.26 * s], [0, Y0 + 0.04, 0]); post(b, 0, 0, 0.45 * s, metal, 0.07 * s); b.p('tcone', metal, [0.32 * s, 0.34 * s, 0.32 * s], [0, Y0 + 0.62 * s, 0], { rx: Math.PI }); b.p('cyl', liquid, [0.28 * s, 0.04, 0.28 * s], [0, Y0 + 0.8 * s, 0], G); ball(b, liquid, 0.07, [0.3 * s, Y0 + 0.62 * s, 0], G); }
function lantern(b, frame, soul, s = 1) { post(b, -0.25, 0, 1.15 * s, DARK, 0.045); limb(b, DARK, [-0.25, Y0 + 1.15 * s, 0], [0.12, Y0 + 1.1 * s, 0], 0.04); const y = Y0 + 0.72 * s; box(b, frame, [0.38, 0.06, 0.38], [0.12, y + 0.22, 0]); box(b, frame, [0.38, 0.06, 0.38], [0.12, y - 0.22, 0]); for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) box(b, frame, [0.04, 0.42, 0.04], [0.12 + x * 0.16, y, z * 0.16]); b.p('pyr', frame, [0.28, 0.18, 0.28], [0.12, y + 0.33, 0]); ball(b, soul, 0.14, [0.12, y, 0], G); }
function flask(b, s, liquid) { b.p('sph', liquid, [0.34 * s, 0.32 * s, 0.34 * s], [0, Y0 + 0.34 * s, 0], G); b.p('cyl', 0xcfe8ee, [0.11 * s, 0.3 * s, 0.11 * s], [0, Y0 + 0.75 * s, 0]); b.p('cyl', WOOD, [0.14 * s, 0.09, 0.14 * s], [0, Y0 + 0.93 * s, 0]); skull(b, [0, Y0 + 1.1 * s, 0], 0.11 * s, liquid); b.p('cyl', liquid, [0.5, 0.02, 0.4], [0.15, Y0 + 0.015, 0.1], G); for (let i = 0; i < 3; i++) ball(b, liquid, 0.05 + i * 0.015, [0.25 - i * 0.2, Y0 + 1.0 * s + i * 0.14, 0.2], GF); }
function shieldStand(b, s, face, gemCol, n = 1) { plinth(b); const one = (x, z, k, o) => { b.p('hex', face, [0.4 * k, 0.1, 0.4 * k], [x, Y0 + 0.65 * s, z], { rz: Math.PI / 2, ...o }); b.p('hex', GOLD, [0.28 * k, 0.12, 0.28 * k], [x, Y0 + 0.65 * s, z], { rz: Math.PI / 2, ...o }); gem(b, gemCol, [x + 0.1, Y0 + 0.65 * s, z], 0.11 * k, { glow: true, ...o }); }; one(0.1, 0, 1, {}); if (n > 1) for (const d of [-1, 1]) one(-0.2, d * 0.6, 0.65, { float: true }); }

// ------------------------------------------------------------------ turrets
function crossbowRig(b, s, o = {}) {
  const y = Y0 + 0.55 * s, wood = o.wood ?? WOOD;
  ring(3, (c, n) => limb(b, WOOD2, [c * 0.42 * s, Y0, n * 0.42 * s], [0, y - 0.1, 0], 0.07 * s));
  box(b, wood, [0.95 * s, 0.15 * s, 0.2 * s], [0.08 * s, y, 0]);
  for (const d of [-1, 1]) { limb(b, o.arm ?? IRON, [0.45 * s, y + 0.04, 0], [0.28 * s, y + 0.06, d * 0.5 * s], 0.065 * s); limb(b, o.arm ?? IRON, [0.28 * s, y + 0.06, d * 0.5 * s], [0.04 * s, y + 0.06, d * 0.68 * s], 0.045 * s); limb(b, 0xf0f0f0, [0.04 * s, y + 0.06, d * 0.68 * s], [-0.28 * s, y + 0.1, 0], 0.012); }
  limb(b, o.shaft ?? WOOD2, [-0.3 * s, y + 0.12 * s, 0], [0.75 * s, y + 0.12 * s, 0], 0.035 * s);
  limb(b, o.tip ?? STEEL, [0.75 * s, y + 0.12 * s, 0], [1.0 * s, y + 0.12 * s, 0], 0.09 * s, 'cone');
  return y;
}
function coil(b, h, spark) { plinth(b, IRON, 0.46, 0.2); post(b, 0, 0, h, 0x8a5a30, 0.1); for (let i = 0; i < 5; i++) b.p('tor', 0xd8903a, [0.24 - i * 0.018, 0.5, 0.24 - i * 0.018], [0, Y0 + 0.35 + i * (h - 0.45) / 5, 0]); b.p('tor', STEEL, [0.3, 0.9, 0.3], [0, Y0 + h, 0]); ball(b, spark, 0.16, [0, Y0 + h + 0.16, 0], G); for (const [x, z] of [[0.4, 0], [-0.25, 0.32], [-0.2, -0.34]]) bolt(b, [x, Y0 + h + 0.05, z], 1, spark, GF); }

// ------------------------------------------------------------------ the pieces
const M = {};

// ---- tanks: wide, plated, big shields
M.knight = (b) => { const k = person(b, { col: 0x4a6ab0, acc: GOLD, w: 1.3, armor: 2, head: 'greathelm', cape: BLOOD }); shield(b, k.L, 'kite', 0x4a6ab0); sword(b, k.R, 0.5); };
M.bulwark = (b) => { const k = person(b, { col: 0x66707e, acc: GOLD, w: 1.75, h: 1.08, armor: 2, head: 'greathelm' }); shield(b, [k.L[0] + 0.06, k.L[1], -0.25], 'tower', 0x56627a); hammer(b, [k.R[0] - 0.1, k.R[1], k.R[2]], 0.7); };
M.shield_sergeant = (b) => { const k = person(b, { col: 0x8a3a32, w: 1.55, armor: 2, head: 'plume' }); shield(b, [k.L[0], k.L[1], -0.3], 'tower', 0x8a3a32, STEEL); sword(b, k.R, 0.45); };
M.paladin = (b) => { const k = person(b, { col: 0xf0ead8, acc: GOLD, w: 1.6, h: 1.2, armor: 2, head: 'halo', cape: GOLD }); shield(b, [k.L[0], k.L[1], -0.34], 'tower', 0xf4f0e0); hammer(b, k.R, 1.05); };
M.seraph_bastion = (b) => { const k = person(b, { col: 0xf6f0dc, acc: GOLD, w: 1.9, h: 1.4, armor: 2, head: 'greathelm' }); wings(b, 0xfff2b0, k.sh, 1.25); shield(b, [k.L[0] + 0.1, k.L[1], -0.3], 'tower', 0xfff4d0); sword(b, k.R, 0.95, 0xfff0a0, 1.7, true); b.p('tor', 0xfff0a0, [0.34, 0.4, 0.34], [0, k.top + 0.2, 0], GF); };
M.juggernaut = (b) => { const k = person(b, { col: 0x4a4a58, acc: FIRE, w: 2.0, h: 1.2, armor: 2, head: 'horned' }); for (const p of [k.R, k.L]) { ball(b, IRON, 0.25, [p[0] + 0.12, p[1], p[2] * 1.05]); for (const d of [-0.1, 0.1]) b.p('cone', STEEL, [0.06, 0.2, 0.06], [p[0] + 0.38, p[1] + d, p[2] * 1.05], { rz: -Math.PI / 2 }); } post(b, -0.35, 0.2, 1.5, IRON, 0.09); smoke(b, 0x9a9aa4, Y0 + 1.65, 0.6); };
M.crypt_guard = (b) => { const k = skeletonBody(b, 1.1, 1.5, SOUL, IRON); box(b, IRON, [0.36, 0.3, 0.6], [0, Y0 + 0.65, 0]); b.p('hex', 0x5a5668, [0.5, 0.12, 0.36], [0.46, Y0 + 0.55, -0.25], { rz: Math.PI / 2 }); box(b, SOUL, [0.04, 0.5, 0.07], [0.54, Y0 + 0.58, -0.25], G); box(b, SOUL, [0.04, 0.07, 0.3], [0.54, Y0 + 0.66, -0.25], G); axe(b, k.R, 0.75, IRON); b.p('cyl', IRON, [0.22, 0.14, 0.22], [0, k.head + 0.15, 0]); };
M.clockwork_knight = (b) => { const k = person(b, { col: 0xb8862e, acc: 0x66ddff, w: 1.35, armor: 1, head: 'greathelm', skin: 0xd8a84a }); gear(b, [-0.34, Y0 + 0.75, 0], 0.24, GOLD); sword(b, k.R, 0.6); shield(b, k.L, 'round', 0xb8862e, STEEL); ball(b, 0x66ddff, 0.08, [0.22, Y0 + 0.62, 0], G); };

// ---- melee fighters
M.squire = (b) => { const k = person(b, { col: 0xa05a3a, acc: GOLD, w: 0.8, h: 0.78, head: 'bare' }); ball(b, STEEL, 0.23, [-0.01, k.head + 0.09, 0]); sword(b, k.R, 0.4); shield(b, k.L, 'round', WOOD, STEEL); };
M.duelist = (b) => { const k = person(b, { col: 0x7a2a4a, acc: GOLD, w: 0.9, h: 1.1, head: 'plume', cape: BLOOD }); sword(b, k.R, 0.9, 0xeef4ff, 0.6); dagger(b, k.L); };
M.captain = (b) => { const k = person(b, { col: 0x2a5a9a, w: 1.15, h: 1.12, armor: 1, head: 'plume' }); sword(b, k.R, 0.65); banner(b, BLOOD, GOLD, 1.75); };
M.berserker = (b) => { const k = person(b, { col: 0x9a5a3a, acc: BLOOD, w: 1.3, h: 1.1, head: 'horned', bare: true }); axe(b, k.R, 1.1, STEEL, true); axe(b, [k.L[0], k.L[1], k.L[2] - 0.08], 1.0, STEEL, true); box(b, BLOOD, [0.05, 0.07, 0.4], [0.17, Y0 + 0.72, 0], { rx: 0.6 }); };
M.war_champion = (b) => { const k = person(b, { col: BLOOD, acc: GOLD, w: 1.55, h: 1.3, armor: 2, head: 'horned', cape: 0x6a1018 }); sword(b, [k.R[0], k.R[1] + 0.05, k.R[2]], 1.2, STEEL, 2.4); };
M.warlord_cleaver = (b) => { const k = person(b, { col: 0x7a2a20, acc: GOLD, w: 1.45, h: 1.15, armor: 1, head: 'horned', bare: true }); cleaver(b, k.R, 1.15); };
M.blood_knight = (b) => { const k = person(b, { col: 0x5a0e18, acc: 0xff3344, w: 1.25, armor: 2, head: 'greathelm', cape: BLOOD }); sword(b, k.R, 0.8, 0xff3344, 1.4, true); };
M.crusader = (b) => { const k = person(b, { col: 0xf0ece0, acc: BLOOD, w: 1.2, armor: 1, head: 'greathelm' }); box(b, BLOOD, [0.04, 0.3, 0.08], [0.2, Y0 + 0.62, 0]); box(b, BLOOD, [0.04, 0.08, 0.26], [0.2, Y0 + 0.66, 0]); sword(b, k.R, 0.7); shield(b, k.L, 'kite', 0xf0ece0, BLOOD); };
M.thunder_knight = (b) => { const k = person(b, { col: 0x2a4a9a, acc: BOLT, w: 1.35, h: 1.12, armor: 2, head: 'plume', cape: 0x1a2a6a }); hammer(b, k.R, 1.2, IRON, true); bolt(b, [0.55, Y0 + 1.55, 0.45], 1.2, BOLT, GF); };
M.flayer = (b) => { const k = person(b, { col: 0x4a2028, acc: BLOOD, w: 1.0, h: 1.1, head: 'hood', bare: true }); for (const p of [k.R, k.L]) { const d = Math.sign(p[2]); for (let i = 0; i < 4; i++) b.p('tor', IRON, [0.07, 0.15, 0.07], [p[0] + 0.12 + i * 0.1, p[1] - i * 0.03, p[2] + d * i * 0.03], { rx: i % 2 ? Math.PI / 2 : 0 }); limb(b, STEEL, [p[0] + 0.52, p[1] - 0.12, p[2] + d * 0.12], [p[0] + 0.62, p[1] + 0.22, p[2] + d * 0.12], 0.09, 'cone'); } };

// ---- reach: very long pole arms
M.lancer = (b) => { const k = person(b, { col: 0x8a7a3a, w: 1.0, h: 1.1, armor: 1, head: 'helm' }); spear(b, k.R, 1.6); };
M.halberdier = (b) => { const k = person(b, { col: 0x4a6a5a, w: 1.15, h: 1.15, armor: 1, head: 'helm' }); spear(b, k.R, 1.7, STEEL, 'halberd'); };
M.flame_lance = (b) => { const k = person(b, { col: 0xa0401a, acc: FIRE2, w: 1.1, h: 1.15, armor: 1, head: 'plume' }); spear(b, k.R, 1.7, FIRE, 'lance'); };
M.sarissa = (b) => { const k = person(b, { col: 0x6a5a8a, w: 1.2, h: 1.15, armor: 1, head: 'plume' }); spear(b, k.R, 2.3); spear(b, [k.L[0], k.L[1] + 0.18, k.L[2]], 2.0); shield(b, [k.L[0] - 0.02, k.L[1] - 0.05, k.L[2]], 'round', 0x6a5a8a); };
M.dragoon_lance = (b) => { const k = person(b, { col: 0x8a2018, acc: GOLD, w: 1.4, h: 1.3, armor: 2, head: 'horned' }); wings(b, 0xaa2a18, k.sh, 0.85, {}); spear(b, k.R, 2.5, FIRE, 'lance'); };

// ---- archers: the longer the range, the bigger the bow
const archer = (o, s, wood, tip, glow) => (b) => { const k = person(b, { w: 0.85, head: 'hood', ...o }); quiver(b); bow(b, k.R, s, wood, tip, glow); };
M.archer = archer({ col: 0x3a8a4a }, 0.52);
M.fire_archer = archer({ col: 0xa8401e }, 0.55, 0x8a2a10, FIRE, true);
M.frost_archer = archer({ col: 0x4a8ac0 }, 0.57, 0xcfeaff, ICE, true);
M.toxic_archer = archer({ col: 0x5a8a1e }, 0.55, 0x3a5a14, VENOM, true);
M.bramble_archer = (b) => { archer({ col: 0x4a6a2a }, 0.55, 0x3a7a24, BLOOD)(b); ring(6, (c, s, i) => b.p('cone', THORN, [0.04, 0.18, 0.04], [c * 0.28, Y0 + 0.4 + (i % 2) * 0.2, s * 0.28], { rz: -c * 1.1, rx: s * 1.1 })); };
M.longbow = archer({ col: 0x2f6a5a, h: 1.2 }, 0.92, WOOD, STEEL);
M.dragonbow = (b) => { archer({ col: 0x8a2018, h: 1.15 }, 0.82, 0xcc2a18, FIRE, true)(b); skull(b, [0.62, Y0 + 1.55, 0.25], 0.15, FIRE2); };
M.phoenix_bow = (b) => { archer({ col: 0xc05a1a, h: 1.2, cape: FIRE }, 0.9, GOLD, FIRE, true)(b); wings(b, FIRE, Y0 + 0.95, 0.9); };
M.viper_sniper = (b) => { const k = person(b, { col: 0x4a5a2a, w: 0.85, head: 'hood', cape: 0x3a4a1e }); gun(b, [k.R[0] - 0.05, k.R[1] + 0.12, k.R[2]], 1.25, 0x3a4a30); for (let i = 0; i < 4; i++) b.p('tor', VENOM, [0.085, 0.2, 0.085], [0.45 + i * 0.18, k.R[1] + 0.16, k.R[2] * 0.6], { rz: Math.PI / 2 + 0.3 }); };
M.eternal_phoenix = (b) => { const y = Y0 + 0.9; b.p('sph', FIRE, [0.38, 0.34, 0.28], [0, y, 0], G); limb(b, FIRE, [0.2, y + 0.15, 0], [0.45, y + 0.55, 0], 0.12, 'cyl', G); ball(b, FIRE2, 0.17, [0.48, y + 0.6, 0], G); limb(b, GOLD, [0.58, y + 0.6, 0], [0.85, y + 0.52, 0], 0.07, 'cone', G); wings(b, FIRE, y + 0.2, 1.7); wings(b, FIRE2, y + 0.1, 1.15); for (const d of [-0.2, 0, 0.2]) limb(b, d ? FIRE : FIRE2, [-0.25, y - 0.1, d * 0.4], [-0.75, Y0 + 0.15, d * 1.8], 0.1, 'cone', G); flame(b, [0.42, y + 0.7, 0], 0.9); for (const d of [-1, 1]) post(b, 0.05, d * 0.14, 0.6, GOLD, 0.035); };

// ---- short-range skirmishers: small, daggers and gadgets
M.rogue = (b) => { const k = person(b, { col: 0x3a3a4e, acc: BLOOD, w: 0.78, h: 0.9, head: 'hood' }); for (const p of [k.R, k.L]) { dagger(b, p); dagger(b, [p[0], p[1] + 0.12, p[2]]); } };
M.assassin = (b) => { const k = person(b, { col: 0x26302a, acc: VENOM, w: 0.78, h: 1.0, head: 'hood', cape: 0x1a221c }); dagger(b, k.R, VENOM, true); dagger(b, k.L, VENOM, true); box(b, VENOM, [0.04, 0.04, 0.2], [0.17, k.head, 0], G); };
M.nightblade = (b) => { const k = person(b, { col: 0x1e2040, acc: ICE, w: 0.8, h: 1.05, head: 'hood', cape: 0x14162c }); sword(b, k.R, 0.6, ICE, 0.8, true); sword(b, k.L, 0.6, ICE, 0.8, true); };
M.shadowstalker = (b) => { const k = person(b, { col: 0x2a1e3a, acc: 0xc08aff, w: 0.82, h: 1.05, head: 'hood', cape: 0x1a1026 }); for (const d of [-1, 0, 1]) dagger(b, [k.R[0] + 0.05, k.R[1] + d * 0.17, k.R[2]], 0xc08aff, true); box(b, 0xc08aff, [0.04, 0.05, 0.2], [0.17, k.head, 0], G); smoke(b, 0x3a2456, Y0 + 0.06, 0.6); };
M.trapper = (b) => { const k = person(b, { col: 0x7a5a30, w: 0.95, h: 0.92, head: 'hood' }); gun(b, k.R, 0.45, WOOD2); b.p('tor', IRON, [0.26, 0.4, 0.26], [k.L[0] + 0.2, Y0 + 0.2, k.L[2] - 0.05]); ring(8, (c, s) => b.p('cone', STEEL, [0.03, 0.13, 0.03], [k.L[0] + 0.2 + c * 0.24, Y0 + 0.28, k.L[2] - 0.05 + s * 0.24])); };
M.cutpurse = (b) => { const k = person(b, { col: 0x5a4a7a, w: 0.85, h: 0.92, head: 'hood' }); dagger(b, k.R); ball(b, 0x8a6a2a, 0.22, [-0.28, Y0 + 0.5, -0.28]); ball(b, GOLD, 0.07, [-0.28, Y0 + 0.74, -0.28], G); b.p('cyl', GOLD, [0.11, 0.03, 0.11], [k.L[0] + 0.1, k.L[1] + 0.4, k.L[2]], { rz: Math.PI / 2, glow: true, float: true }); coins(b, 0.35, -0.5, 3); };
M.poison_darter = (b) => { const k = person(b, { col: 0x4a7a3a, w: 0.82, h: 0.9, head: 'bare', bare: true }); limb(b, WOOD, [0.16, k.head - 0.03, 0], [1.1, k.head + 0.04, 0], 0.04); limb(b, VENOM, [1.1, k.head + 0.04, 0], [1.28, k.head + 0.05, 0], 0.05, 'cone', G); quiver(b); };

// ---- gunners and gamblers
M.wager_gun = (b) => { const k = person(b, { col: 0x8a6a1e, acc: BLOOD, w: 1.0, head: 'tophat' }); gun(b, k.R, 0.8, GOLD); gun(b, [k.L[0], k.L[1] - 0.08, k.L[2]], 0.5, GOLD); };
M.ace_gunner = (b) => { const k = person(b, { col: 0x2a2a3a, acc: BLOOD, w: 1.0, h: 1.12, head: 'tophat', cape: 0x6a1a24 }); gun(b, [k.R[0], k.R[1] + 0.1, k.R[2]], 1.35); card(b, [0.02, k.head + 0.38, 0.2], 0.3, {}); };
M.card_shark = (b) => { const k = person(b, { col: 0x1e6a4a, acc: GOLD, w: 0.9, h: 0.95, head: 'tophat' }); for (let i = -2; i <= 2; i++) card(b, [k.R[0] + 0.18, k.R[1] + 0.16 - Math.abs(i) * 0.03, k.R[2] + i * 0.09], i * 0.28, {}); card(b, [0.7, Y0 + 0.9, -0.3], 0.8, GF); };
M.royal_flush = (b) => { const k = person(b, { col: BLOOD, acc: GOLD, w: 1.05, h: 1.35, robe: true, head: 'crown', cape: GOLD }); for (let i = -2; i <= 2; i++) card(b, [0.65 - Math.abs(i) * 0.12, Y0 + 1.05 + (2 - Math.abs(i)) * 0.07, i * 0.32], i * 0.2, GF); card(b, [k.R[0] + 0.15, k.R[1] + 0.15, k.R[2]], 0.2, {}); };

// ---- bombers
M.bombardier = (b) => { const k = person(b, { col: 0x5a4a3a, acc: FIRE, w: 1.25, head: 'helm' }); bomb(b, [k.R[0] + 0.15, k.R[1] + 0.24, k.R[2]], 0.24); bomb(b, [-0.34, Y0 + 0.68, -0.14], 0.2); bomb(b, [0.35, Y0 + 0.14, -0.5], 0.15); };
M.powder_master = (b) => { person(b, { col: 0x3a3a44, acc: FIRE, w: 1.3, h: 1.1, head: 'tophat' }); limb(b, IRON, [-0.25, Y0 + 0.75, 0.2], [0.6, Y0 + 1.35, 0.35], 0.19); b.p('tor', GOLD, [0.21, 0.4, 0.21], [0.6, Y0 + 1.35, 0.35], { rz: -0.95 }); flame(b, [0.7, Y0 + 1.38, 0.35]); bomb(b, [0.4, Y0 + 0.16, -0.45], 0.17); bomb(b, [0.12, Y0 + 0.14, -0.58], 0.14); };

// ---- casters: robe, hat, tall staff, element floating around them
const caster = (o, orbCol, len = 1.2, size = 0.14, kind = 'orb', extra) => (b) => { const k = person(b, { w: 1, robe: true, head: 'wizard', ...o }); staff(b, k.R, orbCol, len, size, kind); ball(b, orbCol, 0.09, [k.L[0] + 0.14, k.L[1] + 0.1, k.L[2]], G); extra?.(b, k); };
M.mage = caster({ col: 0x6a3ab0 }, 0xcc99ff, 1.2, 0.17);
M.pyromancer = caster({ col: 0xb03a1a, acc: FIRE2 }, FIRE, 1.2, 0.18, 'orb', (b, k) => { flame(b, [k.L[0] + 0.2, k.L[1], k.L[2]], 1.4); flame(b, [k.R[0] + 0.04, Y0 + 1.45, k.R[2] + 0.06], 1.1); });
M.frost_mage = caster({ col: 0x4a90c8, acc: ICE }, ICE, 1.2, 0.17, 'gem', (b) => orbit(b, ICE, 4, 0.6, Y0 + 0.9, 0.09));
M.stormcaller = caster({ col: 0x2a4a9a, acc: BOLT }, BOLT, 1.35, 0.15, 'orb', (b) => { bolt(b, [0.45, Y0 + 1.45, -0.45], 1.3, BOLT, GF); bolt(b, [-0.3, Y0 + 1.7, 0.3], 1, BOLT, GF); });
M.tempest = caster({ col: 0x2a7a9a, acc: ICE }, ICE, 1.4, 0.17, 'gem', (b) => { for (let i = 0; i < 3; i++) b.p('tor', i % 2 ? ICE : BOLT, [0.45 + i * 0.12, 0.2, 0.45 + i * 0.12], [0, Y0 + 0.2 + i * 0.24, 0], GF); });
M.meteor_mage = caster({ col: 0x8a2a2a, acc: FIRE2, h: 1.15 }, FIRE, 1.4, 0.17, 'orb', (b) => { ball(b, 0x6a2a14, 0.34, [-0.25, Y0 + 2.05, -0.15], { float: true }); ball(b, FIRE, 0.22, [-0.14, Y0 + 2.0, -0.12], GF); for (let i = 1; i <= 3; i++) ball(b, i % 2 ? FIRE : FIRE2, 0.16 - i * 0.03, [-0.35 - i * 0.18, Y0 + 2.05 + i * 0.15, -0.15], GF); });
M.chrono_mage = caster({ col: 0x2a6a7a, acc: GOLD, h: 1.2 }, 0x99ffee, 1.45, 0.15, 'orb', (b) => { b.p('tor', GOLD, [0.5, 0.35, 0.5], [-0.35, Y0 + 1.3, 0], { rz: Math.PI / 2, glow: true }); box(b, 0x99ffee, [0.03, 0.36, 0.05], [-0.33, Y0 + 1.48, 0], G); box(b, 0x99ffee, [0.03, 0.05, 0.26], [-0.33, Y0 + 1.3, 0.12], G); });
M.archmage = caster({ col: 0x3a2a8a, acc: GOLD, h: 1.3, w: 1.15, cape: 0x24185a }, 0xcc99ff, 1.75, 0.26, 'orb', (b) => { limb(b, 0xf0f0f4, [0.15, Y0 + 1.15, 0], [0.26, Y0 + 0.65, 0], 0.14, 'cone'); for (const d of [-1, 1]) box(b, 0x8a3a2a, [0.24, 0.06, 0.32], [0.35, Y0 + 1.35, d * 0.65], { rz: 0.3, rx: d * 0.3, float: true }); orbit(b, 0xcc99ff, 5, 0.75, Y0 + 1.75, 0.07); });
M.arcanist = caster({ col: 0x3a4ab0, acc: 0x66ddff }, 0x66ddff, 1.25, 0.16, 'gem', (b, k) => { box(b, 0x2a3a7a, [0.26, 0.06, 0.34], [k.L[0] + 0.14, k.L[1] - 0.02, k.L[2]], { rz: 0.35 }); orbit(b, 0x66ddff, 3, 0.55, Y0 + 1.4); });
M.runemage = caster({ col: 0x4a2a7a, acc: BOLT }, BOLT, 1.25, 0.13, 'orb', (b) => ring(5, (c, s) => { box(b, STONE, [0.15, 0.22, 0.15], [c * 0.62, Y0 + 0.75, s * 0.62], { float: true }); box(b, BOLT, [0.17, 0.07, 0.05], [c * 0.62, Y0 + 0.75, s * 0.62], GF); }));
M.prism_mage = caster({ col: 0xd8d8f0, acc: 0xff88cc, h: 1.2 }, 0xffffff, 1.3, 0.14, 'gem', (b) => { b.p('oct', 0xe8f8ff, [0.26, 0.34, 0.26], [0.55, Y0 + 1.5, -0.1], GF); [0xff4455, 0xffcc33, 0x55dd66, 0x55aaff, 0xaa66ff].forEach((c, i) => limb(b, c, [0.65, Y0 + 1.5, -0.1], [1.2, Y0 + 1.15 + i * 0.17, -0.1], 0.025, 'box', GF)); });
M.world_ender = caster({ col: 0x2a0e14, acc: FIRE, h: 1.45, w: 1.4, head: 'horned', cape: 0x5a0e0e }, FIRE, 1.8, 0.22, 'orb', (b) => { ball(b, 0x4a1a10, 0.44, [0, Y0 + 2.45, 0], { float: true }); ring(6, (c, s) => ball(b, FIRE, 0.12, [c * 0.36, Y0 + 2.45 + s * c * 0.2, s * 0.36], GF)); b.p('tor', FIRE2, [0.7, 0.2, 0.7], [0, Y0 + 2.45, 0], { rz: 0.35, glow: true, float: true }); });
M.ruby_staff = caster({ col: 0x9a1e3a, acc: FIRE2 }, 0xff3355, 1.35, 0.24, 'gem', (b, k) => flame(b, [k.R[0] + 0.04, Y0 + 1.82, k.R[2] + 0.06]));
M.sapphire_sage = caster({ col: 0x1e3a9a, acc: ICE }, 0x4488ff, 1.35, 0.24, 'gem', (b) => { limb(b, 0xf0f0f4, [0.14, Y0 + 0.9, 0], [0.24, Y0 + 0.5, 0], 0.12, 'cone'); orbit(b, ICE, 3, 0.55, Y0 + 0.5); });
M.spark_acolyte = (b) => { const k = person(b, { col: 0x3a6ab0, acc: BOLT, w: 0.8, h: 0.82, robe: true, head: 'hood' }); for (const p of [k.R, k.L]) ball(b, BOLT, 0.07, [p[0] + 0.1, p[1] + 0.06, p[2]], G); bolt(b, [0.45, k.R[1] + 0.06, 0], 1.1, BOLT, GF); };
M.stormbinder = caster({ col: 0x1a2a6a, acc: BOLT, h: 1.2 }, BOLT, 1.45, 0.17, 'orb', (b) => { b.p('tor', BOLT, [0.62, 0.15, 0.62], [0, Y0 + 0.75, 0], { rz: 0.35, glow: true, float: true }); b.p('tor', 0x99ccff, [0.7, 0.15, 0.7], [0, Y0 + 0.65, 0], { rz: -0.4, glow: true, float: true }); });
M.thunder_herald = (b) => { const k = person(b, { col: 0x3a5ac0, acc: GOLD, w: 1.05, h: 1.05, armor: 1, head: 'plume' }); limb(b, GOLD, [0.16, k.head - 0.04, 0], [0.8, k.head + 0.3, 0.2], 0.04); limb(b, GOLD, [0.65, k.head + 0.22, 0.15], [0.95, k.head + 0.38, 0.25], 0.18, 'tcone'); for (const d of [-1, 1]) bolt(b, [0.35, Y0 + 1.5, d * 0.55], 1.1, BOLT, GF); };
M.ball_lightning = caster({ col: 0x2a3a7a, acc: BOLT }, BOLT, 1.0, 0.1, 'orb', (b) => { ball(b, 0x9fe8ff, 0.3, [0.62, Y0 + 0.9, -0.2], GF); ball(b, 0xffffff, 0.17, [0.72, Y0 + 0.9, -0.2], GF); ring(5, (c, s) => bolt(b, [0.62 + c * 0.1, Y0 + 0.9 + s * 0.38, -0.2 + c * 0.38], 0.8, BOLT, GF)); });
M.tempest_avatar = (b) => { const c = 0x4a62b8; for (let i = 0; i < 4; i++) b.p('tor', i % 2 ? 0x9fe8ff : c, [0.18 + i * 0.12, 0.6, 0.18 + i * 0.12], [0, Y0 + 0.15 + i * 0.22, 0], GF); ball(b, c, 0.46, [0, Y0 + 1.25, 0]); for (const d of [-1, 1]) { ball(b, c, 0.3, [-0.05, Y0 + 1.4, d * 0.5]); limb(b, c, [0, Y0 + 1.4, d * 0.55], [0.5, Y0 + 0.95, d * 0.75], 0.14); ball(b, BOLT, 0.17, [0.55, Y0 + 0.9, d * 0.77], G); bolt(b, [0.2, Y0 + 2.0, d * 0.5], 1.6, BOLT, GF); } ball(b, c, 0.26, [0.1, Y0 + 1.85, 0]); for (const d of [-1, 1]) ball(b, BOLT, 0.06, [0.34, Y0 + 1.88, d * 0.1], G); };
M.bone_mage = (b) => { const k = skeletonBody(b, 1.05, 1); b.p('cone', 0x3a2a4a, [0.34, 0.6, 0.34], [-0.03, Y0 + 0.4, 0]); b.p('cone', 0x3a2a4a, [0.23, 0.45, 0.23], [-0.05, k.head + 0.34, 0], { rz: 0.2 }); b.p('cyl', 0x3a2a4a, [0.31, 0.04, 0.31], [0, k.head + 0.13, 0]); staff(b, k.R, VENOM, 1.25, 0.1, 'skull'); };
M.lich_king = (b) => { const k = skeletonBody(b, 1.4, 1.25, VENOM, GOLD); b.p('cone', 0x2a1a42, [0.52, 0.85, 0.52], [-0.05, Y0 + 0.45, 0]); box(b, 0x1a0e2a, [0.06, 1.2, 0.85], [-0.32, Y0 + 0.75, 0], { rz: -0.18 }); crown(b, k.head + 0.22, 0.17, GOLD, VENOM, {}); staff(b, k.R, VENOM, 1.7, 0.12, 'skull'); for (const d of [-1, 1]) bolt(b, [0.5, Y0 + 1.3, d * 0.55], 1.2, VENOM, GF); };
M.soul_pyre = caster({ col: 0x1a3a42, acc: SOUL, head: 'hood' }, SOUL, 1.25, 0.15, 'orb', (b) => { for (const [x, z, s] of [[-0.45, 0.3, 1.8], [-0.5, -0.25, 1.5], [-0.2, -0.45, 1.1], [0.35, -0.45, 0.9]]) flame(b, [x, Y0, z], s, SOUL); skull(b, [-0.45, Y0 + 1.35, 0], 0.13); });
M.soul_sovereign = (b) => { const k = person(b, { col: 0x1e4a52, acc: SOUL, w: 1.3, h: 1.5, robe: true, head: 'skull' }); crown(b, k.head + 0.24, 0.19, SOUL, 0xffffff, G); box(b, 0x0e2a30, [0.06, 1.35, 0.95], [-0.34, Y0 + 0.85, 0], { rz: -0.16 }); for (const d of [-1, 0, 1]) { ball(b, SOUL, 0.15, [0.75, Y0 + 1.25 + (d ? 0 : 0.35), d * 0.5], GF); limb(b, SOUL, [0.7, Y0 + 1.25 + (d ? 0 : 0.35), d * 0.5], [0.2, Y0 + 1.15, d * 0.4], 0.07, 'cone', GF); } };

// ---- healers: cross staff, green or gold light
const healer = (o, glowCol, extra) => (b) => { const k = person(b, { robe: true, head: 'halo', ...o }); staff(b, k.R, glowCol, 1.2, 0.12, 'cross'); box(b, glowCol, [0.03, 0.26, 0.08], [0.2, Y0 + 0.6, 0], G); box(b, glowCol, [0.03, 0.08, 0.22], [0.2, Y0 + 0.63, 0], G); extra?.(b, k); };
M.cleric = healer({ col: 0xf2ecd8, acc: GOLD }, 0x7aff8a);
M.saint = healer({ col: 0xfff8e0, acc: GOLD, h: 1.2, cape: GOLD }, FIRE2, (b) => { b.p('tor', FIRE2, [0.42, 0.5, 0.42], [-0.15, Y0 + 1.4, 0], { rz: Math.PI / 2, glow: true, float: true }); orbit(b, FIRE2, 4, 0.65, Y0 + 0.6); });
M.lifebloom = healer({ col: 0xe87aa8, acc: LEAF2, head: 'bare' }, 0x8aff9a, (b, k) => { ring(6, (c, s) => ball(b, 0xff9ac8, 0.09, [c * 0.14, k.head + 0.17, s * 0.14])); ring(7, (c, s, i) => { ball(b, LEAF2, 0.1, [c * 0.52, Y0 + 0.08, s * 0.52]); ball(b, i % 2 ? 0xff9ac8 : 0xffffff, 0.07, [c * 0.52, Y0 + 0.2, s * 0.52], G); }); });
M.wellspring = healer({ col: 0x5ab0e0, acc: 0xffffff, head: 'hood' }, 0x9fe8ff, (b, k) => { ball(b, 0x9a7a52, 0.2, [k.L[0] + 0.1, k.L[1] + 0.1, k.L[2]]); for (let i = 0; i < 4; i++) ball(b, 0x66ddff, 0.07 - i * 0.008, [k.L[0] + 0.3 + i * 0.07, k.L[1] + 0.1 - i * 0.14, k.L[2]], G); puddle(b, 0x66ddff, 0.2); });
M.druid = healer({ col: 0x4a6a2a, acc: LEAF2, head: 'hood' }, 0x8aff6a, (b, k) => { for (const d of [-1, 1]) { limb(b, BONE, [0, k.head + 0.15, d * 0.1], [-0.05, k.head + 0.45, d * 0.34], 0.04); limb(b, BONE, [-0.03, k.head + 0.32, d * 0.23], [0.1, k.head + 0.52, d * 0.2], 0.03); } ball(b, LEAF2, 0.17, [k.R[0] + 0.04, Y0 + 1.2, k.R[2] + 0.06]); });
M.plague_doctor = healer({ col: 0x2e2a30, acc: VENOM, head: 'beak', w: 1.1 }, VENOM, (b, k) => { ball(b, 0x8a7a3a, 0.14, [k.L[0] + 0.12, k.L[1] - 0.12, k.L[2]]); smoke(b, 0x6aa83a, Y0 + 0.15, 0.55); });
M.archangel = (b) => { const k = person(b, { col: 0xfff6dc, acc: GOLD, w: 1.15, h: 1.35, armor: 1, head: 'halo', robe: true }); wings(b, 0xffffff, k.sh, 1.45); sword(b, k.R, 0.85, FIRE2, 1.3, true); box(b, 0x7aff8a, [0.1, 0.4, 0.1], [k.L[0] + 0.15, k.L[1] + 0.2, k.L[2]], GF); box(b, 0x7aff8a, [0.1, 0.1, 0.32], [k.L[0] + 0.15, k.L[1] + 0.24, k.L[2]], GF); };

// ---- plaguebringer
M.plaguebringer = (b) => { person(b, { col: 0x3a4a1e, acc: VENOM, w: 1.2, h: 1.2, robe: true, head: 'hood', cape: 0x232e10 }); for (const d of [-1, 0, 1]) { skull(b, [0.7, Y0 + 0.9 + (d ? 0 : 0.3), d * 0.45], 0.13, VENOM); limb(b, VENOM, [0.62, Y0 + 0.9 + (d ? 0 : 0.3), d * 0.45], [0.25, Y0 + 0.85, d * 0.3], 0.07, 'cone', GF); } smoke(b, 0x6a9a2a, Y0 + 0.1, 0.7); };

// ---- beasts
M.wolf_pup = (b) => { wolf(b, 0.72, 0x9a9aa8); };
M.dire_wolf = (b) => { wolf(b, 1.12, 0x3e3a46, { mane: 0x24222a, eye: 0xff4444 }); };
M.pack_leader = (b) => { wolf(b, 1.05, 0xb4b4c0, { mane: 0xe8e8f0 }); b.p('tor', GOLD, [0.19, 0.5, 0.19], [0.38, Y0 + 0.66, 0], { rz: -0.75 }); banner(b, BLOOD, GOLD, 1.2); };
M.cinder_hound = (b) => { wolf(b, 0.95, 0x3a1a12, { mane: FIRE, glow: true, eye: FIRE2 }); flame(b, [-0.65, Y0 + 0.65, 0], 0.8); ring(4, (c, s) => ball(b, FIRE, 0.07, [c * 0.4, Y0 + 0.05, s * 0.4], G)); };
M.fenrir = (b) => { wolf(b, 1.65, 0x1e1a26, { mane: 0x7a1420, eye: 0xff2222 }); for (let i = 0; i < 5; i++) b.p('tor', IRON, [0.11, 0.2, 0.11], [0.35 - i * 0.22, Y0 + 0.14, 0.5 + (i % 2) * 0.06], { rx: i % 2 ? Math.PI / 2 : 0.2 }); };
M.werewolf = (b) => { const f = 0x5a4a42, k = person(b, { col: f, acc: BLOOD, w: 1.35, h: 1.12, skin: f, bare: true }); limb(b, tint(f, 0.8), [0.08, k.head - 0.02, 0], [0.42, k.head - 0.1, 0], 0.12, 'cone'); for (const d of [-1, 1]) { b.p('pyr', tint(f, 0.7), [0.09, 0.26, 0.09], [-0.03, k.head + 0.24, d * 0.13], { rx: d * 0.3 }); ball(b, 0xffd34d, 0.04, [0.15, k.head + 0.04, d * 0.07], G); } for (const p of [k.R, k.L]) for (const d of [-0.08, 0, 0.08]) limb(b, BONE, [p[0] + 0.03, p[1], p[2] + d], [p[0] + 0.36, p[1] - 0.12, p[2] + d * 1.5], 0.035, 'cone'); };
M.rat_swarm = (b) => { rat(b, 0.3, 0.05, 1, 0); rat(b, -0.1, -0.35, 0.85, 0.5); rat(b, -0.12, 0.35, 0.9, -0.4); rat(b, -0.45, -0.02, 0.75, 0.1); rat(b, 0.12, -0.08, 0.7, -0.2, 0x4a4048); };
M.rat_king = (b) => { rat(b, 0, 0, 2.1, 0, 0x5a4a44); crown(b, Y0 + 0.82, 0.13, GOLD, VENOM, {}); rat(b, 0.15, -0.55, 0.65, 0.3); rat(b, 0.15, 0.55, 0.65, -0.3); rat(b, -0.5, 0.4, 0.55, -0.9); };

// ---- plants
M.ancient_treant = (b) => { treant(b, 1.2, LEAF, LEAF2); };
M.world_tree = (b) => { treant(b, 1.5, 0x4aa03a, 0xc8d848); orbit(b, 0xfff0a0, 6, 0.95, Y0 + 2.1, 0.09); ring(5, (c, s) => limb(b, 0x6a4a2c, [c * 0.2, Y0 + 0.3, s * 0.2], [c * 0.95, Y0, s * 0.95], 0.13, 'cone')); };

// ---- undead
M.skeleton_knight = (b) => { const k = skeletonBody(b, 1.05, 1.15, 0xff6644, IRON); sword(b, k.R, 0.6, 0x9a8a7a); shield(b, k.L, 'kite', 0x5a4a48, IRON); ball(b, IRON, 0.2, [-0.03, k.head + 0.08, 0]); };
M.bone_colossus = (b) => { const k = skeletonBody(b, 1.3, 1.9, SOUL, BONE); for (const p of [k.R, k.L]) { skull(b, [p[0] + 0.1, p[1], p[2] * 1.05], 0.2); bone(b, [0, Y0 + 0.9, p[2] * 0.9], [-0.3, Y0 + 1.45, p[2] * 1.2], 0.08); } };
M.bone_titan = (b) => { const k = skeletonBody(b, 1.7, 2.2, 0xff4466, BONE); for (const d of [-1, 1]) { limb(b, BONE, [0, k.head + 0.1, d * 0.18], [0.15, k.head + 0.55, d * 0.55], 0.12, 'cone'); skull(b, [-0.05, Y0 + 1.5, d * 0.72], 0.18); for (let i = 0; i < 3; i++) limb(b, BONE, [-0.15, Y0 + 1.1 + i * 0.2, d * 0.3], [-0.65, Y0 + 1.3 + i * 0.28, d * 0.5], 0.08, 'cone'); } hammer(b, k.R, 1.5, BONE); };
M.soul_reaper = (b) => { const k = person(b, { col: 0x1c1824, acc: SOUL, w: 1.2, h: 1.3, robe: true, head: 'skull' }); ball(b, 0x14101c, 0.25, [-0.1, k.head + 0.07, 0]); scythe(b, k.R); orbit(b, SOUL, 3, 0.7, Y0 + 0.8, 0.09, 'sph'); };
M.ghoul = (b) => { const c = 0x6a8a52; for (const d of [-1, 1]) { limb(b, tint(c, 0.7), [-0.05, Y0, d * 0.2], [-0.12, Y0 + 0.35, d * 0.13], 0.09); limb(b, c, [0.1, Y0 + 0.65, d * 0.25], [0.5, Y0 + 0.12, d * 0.38], 0.075); for (const e of [-0.06, 0.06]) limb(b, BONE, [0.5, Y0 + 0.12, d * 0.38 + e], [0.68, Y0 + 0.03, d * 0.38 + e * 1.5], 0.03, 'cone'); } limb(b, c, [-0.12, Y0 + 0.35, 0], [0.18, Y0 + 0.7, 0], 0.2); ball(b, tint(c, 1.15), 0.18, [0.38, Y0 + 0.78, 0]); for (const d of [-1, 1]) ball(b, 0xffe14a, 0.04, [0.53, Y0 + 0.82, d * 0.07], G); box(b, DARK, [0.06, 0.05, 0.16], [0.54, Y0 + 0.71, 0]); };
M.abomination = (b) => { const c = 0x9a7a6a, c2 = 0x6a8a5a; for (const d of [-1, 1]) limb(b, c2, [0, Y0, d * 0.28], [0, Y0 + 0.4, d * 0.2], 0.17); b.p('sph', c, [0.46, 0.5, 0.56], [0.02, Y0 + 0.75, 0]); ball(b, c2, 0.3, [-0.1, Y0 + 1.0, -0.4]); ball(b, c, 0.18, [0.2, Y0 + 1.3, 0.1]); for (const d of [-1, 1]) ball(b, 0xffe14a, 0.04, [0.36, Y0 + 1.33, 0.1 + d * 0.07], G); for (let i = -2; i <= 2; i++) box(b, DARK, [0.05, 0.14, 0.03], [0.47, Y0 + 0.75 + i * 0.02, i * 0.12], { rx: 0.3 }); box(b, DARK, [0.04, 0.03, 0.62], [0.46, Y0 + 0.75, 0]); limb(b, c, [0, Y0 + 0.95, 0.45], [0.4, Y0 + 0.6, 0.65], 0.15); cleaver(b, [0.4, Y0 + 0.6, 0.65], 0.85); limb(b, c2, [0, Y0 + 0.95, -0.55], [0.35, Y0 + 0.35, -0.7], 0.2); ball(b, c2, 0.2, [0.37, Y0 + 0.3, -0.72]); };

// ---- turrets
M.bone_pile = (b) => {
  // a heap of bones and skulls, with an arm clawing out to fling a shard
  ring(7, (c, s, i) => bone(b, [c * 0.55, Y0 + 0.07, s * 0.55], [Math.cos(i * 2.4) * 0.15, Y0 + 0.22 + (i % 3) * 0.07, Math.sin(i * 2.4) * 0.15], 0.05));
  skull(b, [0.28, Y0 + 0.17, 0.26], 0.16); skull(b, [0.2, Y0 + 0.16, -0.32], 0.14); skull(b, [-0.3, Y0 + 0.17, 0.05], 0.15); skull(b, [-0.02, Y0 + 0.42, -0.02], 0.19);
  bone(b, [-0.15, Y0 + 0.3, 0.2], [-0.1, Y0 + 0.82, 0.3], 0.06); bone(b, [-0.1, Y0 + 0.82, 0.3], [0.22, Y0 + 1.05, 0.28], 0.05);
  for (const d of [-0.1, 0, 0.1]) limb(b, BONE, [0.22, Y0 + 1.05, 0.28], [0.36, Y0 + 1.13, 0.28 + d], 0.022);
  limb(b, 0xfff8e0, [0.38, Y0 + 1.14, 0.28], [0.78, Y0 + 1.16, 0.28], 0.055, 'cone');
};
M.crossbow_turret = (b) => { crossbowRig(b, 0.95); };
M.repeater = (b) => { const y = crossbowRig(b, 1.0); box(b, IRON, [0.34, 0.34, 0.24], [-0.05, y + 0.34, 0]); for (let i = 0; i < 4; i++) limb(b, STEEL, [-0.15 + i * 0.08, y + 0.5, 0], [-0.15 + i * 0.08, y + 0.76, 0], 0.022); gear(b, [-0.05, y + 0.22, 0.24], 0.17, GOLD, { rx: Math.PI / 2 }); };
M.ballista = (b) => { crossbowRig(b, 1.15, { tip: IRON }); for (const d of [-1, 1]) b.p('cyl', WOOD2, [0.23, 0.09, 0.23], [-0.3, Y0 + 0.23, d * 0.5], { rx: Math.PI / 2 }); };
M.siege_engine = (b) => { box(b, WOOD, [1.1, 0.18, 0.7], [0, Y0 + 0.3, 0]); for (const x of [-0.4, 0.4]) for (const d of [-1, 1]) { b.p('cyl', WOOD2, [0.24, 0.12, 0.24], [x, Y0 + 0.24, d * 0.45], { rx: Math.PI / 2 }); b.p('cyl', IRON, [0.08, 0.15, 0.08], [x, Y0 + 0.24, d * 0.45], { rx: Math.PI / 2 }); } for (const [dy, dz] of [[0.65, -0.24], [0.9, 0.24]]) { limb(b, WOOD2, [-0.45, Y0 + dy, dz], [0.75, Y0 + dy + 0.12, dz], 0.065); limb(b, IRON, [0.75, Y0 + dy + 0.12, dz], [1.02, Y0 + dy + 0.15, dz], 0.12, 'cone'); limb(b, IRON, [0.45, Y0 + dy, dz], [0.2, Y0 + dy + 0.1, dz * 3], 0.05); } post(b, -0.15, 0, 0.75, WOOD2); };
M.war_machine = (b) => { for (const d of [-1, 1]) { box(b, DARK, [1.4, 0.3, 0.24], [0, Y0 + 0.17, d * 0.52]); for (let i = -2; i <= 2; i++) b.p('cyl', IRON, [0.13, 0.27, 0.13], [i * 0.3, Y0 + 0.17, d * 0.52], { rx: Math.PI / 2 }); } box(b, 0x5a6270, [1.2, 0.42, 0.82], [0, Y0 + 0.52, 0]); b.p('cyl', IRON, [0.4, 0.34, 0.4], [-0.05, Y0 + 0.9, 0]); for (const d of [-0.18, 0.18]) { limb(b, DARK, [0.2, Y0 + 0.92, d], [1.15, Y0 + 0.98, d], 0.11); b.p('tor', GOLD, [0.12, 0.25, 0.12], [1.15, Y0 + 0.98, d], { rz: Math.PI / 2 }); } post(b, -0.45, 0.2, 1.5, IRON, 0.09); smoke(b, 0xa8a8b0, Y0 + 1.65, 0.6); bolt(b, [-0.05, Y0 + 1.4, -0.2], 1.4, BOLT, GF); };
M.flame_turret = (b) => { plinth(b, IRON, 0.46, 0.22); b.p('cyl', 0xb0401e, [0.26, 0.55, 0.26], [-0.22, Y0 + 0.5, 0]); ball(b, 0xb0401e, 0.26, [-0.22, Y0 + 0.78, 0]); limb(b, IRON, [-0.2, Y0 + 0.65, 0], [0.4, Y0 + 0.65, 0], 0.1); limb(b, GOLD, [0.4, Y0 + 0.65, 0], [0.62, Y0 + 0.65, 0], 0.17, 'tcone'); limb(b, FIRE, [1.1, Y0 + 0.65, 0], [0.62, Y0 + 0.65, 0], 0.22, 'cone', G); limb(b, FIRE2, [0.92, Y0 + 0.65, 0], [0.62, Y0 + 0.65, 0], 0.12, 'cone', G); };
M.tesla_coil = (b) => { coil(b, 1.25, BOLT); };
M.tesla_orb = (b) => { plinth(b, IRON, 0.46, 0.2); post(b, 0, 0, 0.5, 0xb07a30, 0.13); ball(b, 0x9aa8c0, 0.36, [0, Y0 + 0.82, 0]); ball(b, BOLT, 0.2, [0.22, Y0 + 0.82, 0], G); ring(5, (c, s) => bolt(b, [c * 0.55, Y0 + 0.85, s * 0.55], 1, BOLT, GF)); };
M.capacitor = (b) => { plinth(b, WOOD, 0.46, 0.14); for (const d of [-0.23, 0.23]) { b.p('cyl', 0x7ac8e8, [0.19, 0.6, 0.19], [0, Y0 + 0.45, d], G); for (const y of [0.17, 0.75]) b.p('cyl', 0xb07a30, [0.22, 0.1, 0.22], [0, Y0 + y, d]); ball(b, STEEL, 0.08, [0, Y0 + 0.9, d]); } bolt(b, [0, Y0 + 1.0, 0], 1.3, BOLT, GF); };
M.arc_conductor = (b) => { plinth(b, IRON, 0.46, 0.2); for (const d of [-1, 1]) { limb(b, 0xb07a30, [0, Y0 + 0.15, d * 0.15], [0, Y0 + 1.5, d * 0.38], 0.08); ball(b, 0x66ddff, 0.13, [0, Y0 + 1.56, d * 0.39], G); } for (const y of [0.8, 1.15, 1.5]) bolt(b, [0, Y0 + y, 0], 1.3, 0x9fe8ff, GF); };
M.lightning_rod = (b) => { plinth(b, STONE, 0.4, 0.22); limb(b, 0xd8903a, [0, Y0 + 0.2, 0], [0, Y0 + 1.7, 0], 0.055); for (const y of [0.55, 0.85]) b.p('tor', 0xd8903a, [0.17, 0.4, 0.17], [0, Y0 + y, 0]); ball(b, GOLD, 0.11, [0, Y0 + 1.7, 0]); bolt(b, [0.03, Y0 + 2.05, 0], 2.0, BOLT, GF); };
M.slot_machine = (b) => { box(b, BLOOD, [0.5, 1.05, 0.72], [-0.05, Y0 + 0.55, 0]); b.p('cyl', GOLD, [0.36, 0.5, 0.36], [-0.05, Y0 + 1.08, 0], { rz: Math.PI / 2 }); box(b, 0xfff8e0, [0.05, 0.3, 0.6], [0.21, Y0 + 0.72, 0], G); for (let i = -1; i <= 1; i++) ball(b, [0xff3344, GOLD, 0x44cc66][i + 1], 0.07, [0.25, Y0 + 0.72, i * 0.19], G); box(b, GOLD, [0.2, 0.08, 0.5], [0.28, Y0 + 0.38, 0]); coins(b, 0.45, 0.05, 3); post(b, -0.05, 0.45, 0.9, STEEL, 0.035); ball(b, 0xff3344, 0.1, [-0.05, Y0 + 0.95, 0.45], G); };
M.the_house = (b) => { box(b, 0x8a6a1e, [0.8, 0.8, 1.0], [-0.1, Y0 + 0.42, 0]); b.p('pyr', BLOOD, [0.75, 0.5, 0.9], [-0.1, Y0 + 1.07, 0]); b.p('tor', STEEL, [0.24, 0.5, 0.24], [0.33, Y0 + 0.45, -0.22], { rz: Math.PI / 2 }); limb(b, GOLD, [0.2, Y0 + 0.55, 0.25], [1.0, Y0 + 0.62, 0.25], 0.15); b.p('tor', DARK, [0.16, 0.3, 0.16], [1.0, Y0 + 0.62, 0.25], { rz: Math.PI / 2 }); coins(b, 0.55, -0.45, 5); coins(b, 0.6, -0.15, 3); gem(b, 0x66ddff, [-0.1, Y0 + 1.55, 0], 0.17); };

// ---- auras
M.venom_vial = (b) => { flask(b, 0.95, VENOM); };
M.hex_totem = (b) => { const c = 0x6a4a30; [[0.3, 0.2], [0.26, 0.55], [0.3, 0.92]].forEach(([r, y], i) => { b.p('hex', tint(c, 1 - i * 0.1), [r, 0.34, r], [0, Y0 + y, 0]); for (const d of [-1, 1]) ball(b, 0xc08aff, 0.05, [r * 0.88, Y0 + y + 0.05, d * 0.1], G); box(b, DARK, [0.05, 0.05, 0.2], [r * 0.9, Y0 + y - 0.09, 0]); }); for (const d of [-1, 1]) limb(b, c, [0, Y0 + 0.92, d * 0.2], [0, Y0 + 1.25, d * 0.6], 0.07, 'cone'); orbit(b, 0xc08aff, 3, 0.55, Y0 + 1.25); };
M.cursed_effigy = (b) => { const c = 0xc8a850; post(b, 0, 0, 0.95, WOOD2, 0.05); limb(b, WOOD2, [0, Y0 + 0.72, -0.45], [0, Y0 + 0.72, 0.45], 0.04); b.p('cone', c, [0.28, 0.6, 0.28], [0, Y0 + 0.55, 0]); ball(b, c, 0.22, [0, Y0 + 1.05, 0]); for (const d of [-1, 1]) { box(b, 0xc04aff, [0.04, 0.05, 0.09], [0.2, Y0 + 1.08, d * 0.08], G); limb(b, STEEL, [0.15, Y0 + 0.65, d * 0.12], [0.48, Y0 + 0.82, d * 0.26], 0.016); ball(b, d > 0 ? 0xff3355 : 0xc04aff, 0.055, [0.48, Y0 + 0.82, d * 0.26], G); } };
M.plague_censer = (b) => { post(b, -0.35, 0, 1.3, DARK, 0.05); limb(b, DARK, [-0.35, Y0 + 1.3, 0], [0.12, Y0 + 1.3, 0], 0.045); limb(b, IRON, [0.12, Y0 + 1.3, 0], [0.12, Y0 + 0.85, 0], 0.018); ball(b, 0xb08a3a, 0.24, [0.12, Y0 + 0.66, 0]); b.p('tor', DARK, [0.25, 0.4, 0.25], [0.12, Y0 + 0.66, 0]); smoke(b, 0x7ac83a, Y0 + 0.2, 0.9); };
M.miasma = (b) => { smoke(b, 0x9ab83a, Y0 + 0.35, 1.6); smoke(b, 0x6a8a1e, Y0 + 0.2, 1.1); puddle(b, 0x6a8a1e, 0.65); };
M.pandemic = (b) => { smoke(b, 0x6ac82a, Y0 + 0.4, 1.4); skull(b, [0.35, Y0 + 0.9, 0], 0.2, VENOM); skull(b, [-0.15, Y0 + 0.5, 0.45], 0.15, VENOM); skull(b, [-0.2, Y0 + 0.65, -0.45], 0.15, VENOM); puddle(b, 0x4a7a18, 0.7); };
M.black_death = (b) => { const k = person(b, { col: 0x141014, acc: VENOM, w: 1.4, h: 1.35, robe: true, head: 'skull' }); ball(b, 0x0c080c, 0.27, [-0.12, k.head + 0.07, 0]); scythe(b, k.R, VENOM); smoke(b, 0x3a4a22, Y0 + 0.2, 1.3); rat(b, 0.5, -0.4, 0.55, 0.4, DARK); };
M.crimson_plague = (b) => { smoke(b, 0xc02a3a, Y0 + 0.4, 1.5); skull(b, [0.3, Y0 + 1.05, 0], 0.28, 0xffd34d); puddle(b, 0x8a101c, 0.65); orbit(b, 0xff4455, 5, 0.75, Y0 + 0.6, 0.07, 'sph'); };
M.blood_hex = (b) => { puddle(b, 0x6a0a14, 0.62); ring(6, (c, s, i) => { limb(b, 0xff2a44, [c * 0.55, Y0 + 0.05, s * 0.55], [Math.cos((i + 2) * 1.047) * 0.55, Y0 + 0.05, Math.sin((i + 2) * 1.047) * 0.55], 0.025, 'box', G); candle(b, c * 0.62, s * 0.62); }); b.p('oct', 0xff2a44, [0.2, 0.38, 0.2], [0, Y0 + 0.85, 0], GF); b.p('tor', 0xff6a7a, [0.36, 0.3, 0.36], [0, Y0 + 0.85, 0], { rz: Math.PI / 2, glow: true, float: true }); };
M.bleeding_altar = (b) => { altar(b, 0x4a3a44, 0xd0182a); limb(b, STEEL, [0, Y0 + 1.15, 0], [0, Y0 + 0.65, 0], 0.07, 'cone', { float: true }); box(b, GOLD, [0.09, 0.07, 0.26], [0, Y0 + 1.17, 0], { float: true }); };
M.thorn_martyr = (b) => { const k = person(b, { col: 0x5a3a2a, acc: LEAF2, w: 1.0, robe: true, head: 'hood' }); for (let i = 0; i < 3; i++) { b.p('tor', LEAF, [0.34 - i * 0.05, 0.4, 0.34 - i * 0.05], [0, Y0 + 0.25 + i * 0.24, 0], { rz: i % 2 ? 0.2 : -0.2 }); ring(5, (c, s) => b.p('cone', THORN, [0.035, 0.14, 0.035], [c * (0.4 - i * 0.05), Y0 + 0.28 + i * 0.24, s * (0.4 - i * 0.05)], { rz: -c * 1.4, rx: s * 1.4 }), i); } for (const d of [-1, 1]) { limb(b, LEAF, [k.R[0], k.R[1], d * 0.36], [0.6, Y0 + 0.95, d * 0.6], 0.04); limb(b, LEAF, [0.6, Y0 + 0.95, d * 0.6], [0.95, Y0 + 0.5, d * 0.5], 0.05, 'cone'); } };
M.grave_caller = (b) => { box(b, STONE, [0.18, 0.7, 0.6], [-0.2, Y0 + 0.36, 0]); b.p('cyl', STONE, [0.3, 0.18, 0.3], [-0.2, Y0 + 0.71, 0], { rz: Math.PI / 2 }); box(b, SOUL, [0.03, 0.34, 0.07], [-0.09, Y0 + 0.6, 0], G); box(b, SOUL, [0.03, 0.07, 0.22], [-0.09, Y0 + 0.66, 0], G); b.p('sph', 0x4a3424, [0.4, 0.13, 0.42], [0.2, Y0 + 0.05, 0]); for (const [x, z] of [[0.28, 0.24], [0.22, -0.26]]) { bone(b, [x, Y0, z], [x + 0.08, Y0 + 0.42, z], 0.045); for (const d of [-0.08, 0, 0.08]) limb(b, BONE, [x + 0.08, Y0 + 0.42, z], [x + 0.17, Y0 + 0.6, z + d], 0.02); } orbit(b, SOUL, 3, 0.5, Y0 + 1.1, 0.07, 'sph'); };
M.banshee = (b) => { ghost(b, 1.15, 0xbfeee4); for (let i = 1; i <= 3; i++) b.p('tor', SOUL, [0.1 + i * 0.12, 0.15, 0.1 + i * 0.12], [0.3 + i * 0.2, Y0 + 1.07, 0], { rz: Math.PI / 2, glow: true, float: true }); };

// ---- traps
M.flame_trap = (b) => { b.p('hex', IRON, [0.66, 0.12, 0.66], [0, Y0 + 0.06, 0]); for (let i = -2; i <= 2; i++) box(b, DARK, [0.08, 0.04, 0.95 - Math.abs(i) * 0.14], [i * 0.19, Y0 + 0.13, 0]); for (const [x, z, s] of [[0, 0, 1.9], [0.28, 0.2, 1.1], [-0.25, -0.2, 1.3], [-0.2, 0.28, 0.9]]) flame(b, [x, Y0 + 0.1, z], s); };
M.minefield = (b) => { for (const [x, z] of [[0.3, 0.25], [-0.34, 0.08], [0.1, -0.35]]) { b.p('sph', DARK, [0.25, 0.14, 0.25], [x, Y0 + 0.1, z]); ball(b, 0xff3322, 0.065, [x, Y0 + 0.27, z], G); ring(4, (c, s) => b.p('cone', IRON, [0.04, 0.1, 0.04], [x + c * 0.2, Y0 + 0.18, z + s * 0.2], { rz: -c, rx: s })); } post(b, -0.15, 0.45, 0.7, WOOD, 0.03); box(b, 0xffcc22, [0.04, 0.22, 0.28], [-0.15, Y0 + 0.65, 0.58]); skull(b, [-0.13, Y0 + 0.66, 0.58], 0.06, 0xff3322); };
M.inferno_field = (b) => { puddle(b, 0x2a0e08, 0.76); ring(5, (c, s, i) => limb(b, FIRE, [0, Y0 + 0.05, 0], [c * 0.72, Y0 + 0.05, s * 0.72], 0.04, 'box', G), 0.3); for (const [x, z, s] of [[0, 0, 2.2], [0.4, 0.25, 1.3], [-0.42, 0.18, 1.5], [0.12, -0.45, 1.2], [-0.3, -0.35, 0.9]]) flame(b, [x, Y0, z], s); };
M.briar_patch = (b) => { ring(7, (c, s, i) => { const a = [c * 0.55, Y0 + 0.04, s * 0.55], m = [Math.cos(i * 1.9) * 0.2, Y0 + 0.3 + (i % 3) * 0.06, Math.sin(i * 1.9) * 0.2]; limb(b, 0x4a5a22, a, m, 0.045); b.p('cone', THORN, [0.045, 0.22, 0.045], [(a[0] + m[0]) / 2, (a[1] + m[1]) / 2 + 0.1, (a[2] + m[2]) / 2], { rz: c * 0.5, rx: -s * 0.5 }); ball(b, i % 2 ? BLOOD : LEAF2, 0.065, m); }); };
M.viper_nest = (b) => { b.p('tor', 0x9a7a3a, [0.52, 1.4, 0.52], [0, Y0 + 0.13, 0]); for (const [x, z] of [[-0.15, 0.12], [-0.05, -0.18], [-0.25, -0.05]]) b.p('sph', 0xf0ead0, [0.1, 0.14, 0.1], [x, Y0 + 0.16, z]); for (const [x, z, h, d] of [[0.2, 0.18, 0.7, 1], [0.1, -0.24, 0.5, -1]]) { b.p('tor', 0x4aa828, [0.2, 0.9, 0.2], [x - 0.05, Y0 + 0.2, z]); limb(b, 0x4aa828, [x - 0.1, Y0 + 0.2, z], [x, Y0 + h, z + d * 0.1], 0.08); b.p('sph', VENOM, [0.15, 0.09, 0.11], [x + 0.1, Y0 + h + 0.04, z + d * 0.1]); for (const e of [-1, 1]) ball(b, 0xff3322, 0.03, [x + 0.19, Y0 + h + 0.08, z + d * 0.1 + e * 0.05], G); limb(b, 0xff3366, [x + 0.22, Y0 + h + 0.02, z + d * 0.1], [x + 0.4, Y0 + h - 0.03, z + d * 0.1], 0.014); } };
M.steam_vent = (b) => { b.p('tcone', STONE, [0.5, 0.3, 0.5], [0, Y0 + 0.15, 0]); b.p('cyl', DARK, [0.24, 0.04, 0.24], [0, Y0 + 0.31, 0]); smoke(b, 0xe8eef5, Y0 + 0.55, 1.15); ring(5, (c, s) => b.p('oct', ICE, [0.07, 0.16, 0.07], [c * 0.52, Y0 + 0.14, s * 0.52])); };
M.storm_pit = (b) => { puddle(b, 0x141838, 0.72); for (let i = 0; i < 3; i++) b.p('tor', i % 2 ? BOLT : 0x6a7ad0, [0.62 - i * 0.15, 0.4, 0.62 - i * 0.15], [0, Y0 + 0.12 + i * 0.17, 0], GF); smoke(b, 0x4a5290, Y0 + 0.75, 0.8); bolt(b, [0.15, Y0 + 0.55, 0.1], 2.0, BOLT, GF); };

// ---- walls (long axis along z)
const spread = (n, fn, w = 1.3) => { for (let i = 0; i < n; i++) fn(-w / 2 + (i + 0.5) * w / n, i); };
M.spike_wall = (b) => { box(b, 0x6a6470, [0.34, 0.7, 1.4], [0, Y0 + 0.35, 0]); spread(4, (z, i) => { for (const y of [0.22, 0.52]) limb(b, STEEL, [0.15, Y0 + y, z], [0.65, Y0 + y + 0.05, z], 0.08, 'cone'); limb(b, STEEL, [0, Y0 + 0.68, z], [0.12, Y0 + 1.06, z], 0.08, 'cone'); ball(b, BLOOD, 0.035, [0.65, Y0 + 0.57, z], G); }); };
const gate = (bar, tip, glow) => (b) => { for (const d of [-0.72, 0.72]) { box(b, STONE, [0.34, 1.15, 0.28], [0, Y0 + 0.57, d]); b.p('pyr', tip, [0.24, 0.2, 0.24], [0, Y0 + 1.25, d]); } spread(5, (z) => { post(b, 0, z, 0.95, bar, 0.05); b.p('cone', tip, [0.08, 0.2, 0.08], [0, Y0 + 1.04, z], { glow }); }, 1.15); for (const y of [0.3, 0.68]) box(b, bar, [0.1, 0.09, 1.2], [0, Y0 + y, 0]); };
M.iron_gate = (b) => { gate(IRON, STEEL)(b); b.p('cyl', GOLD, [0.17, 0.08, 0.17], [0.09, Y0 + 0.5, 0], { rz: Math.PI / 2 }); };
M.razor_gate = (b) => { gate(0x4a3a42, 0xff3344, true)(b); for (const z of [-0.35, 0.05, 0.4]) { b.p('cyl', STEEL, [0.19, 0.03, 0.19], [0.14, Y0 + 0.5, z], { rz: Math.PI / 2 }); ring(6, (c, s) => b.p('cone', 0xdd3344, [0.04, 0.12, 0.04], [0.14, Y0 + 0.5 + c * 0.23, z + s * 0.23], { rx: Math.atan2(s, c) })); } };
M.glacier_wall = (b) => { spread(4, (z, i) => { const h = [0.72, 1.05, 0.82, 0.95][i]; box(b, i % 2 ? 0x8accee : 0xaee0ff, [0.4, h, 0.36], [(i % 2) * 0.06, Y0 + h / 2, z], { ry: (i % 2 ? 1 : -1) * 0.2 }); b.p('oct', 0xe8f8ff, [0.17, 0.3, 0.17], [(i % 2) * 0.06, Y0 + h, z], G); }); spread(3, (z) => b.p('oct', ICE, [0.11, 0.26, 0.11], [0.35, Y0 + 0.14, z], { rz: -0.6 })); };
M.bramble_wall = (b) => { spread(4, (z, i) => { ball(b, i % 2 ? 0x2a5a1e : 0x3a6a24, 0.34, [0, Y0 + 0.3 + (i % 2) * 0.12, z]); for (const d of [-1, 1]) limb(b, THORN, [d * 0.2, Y0 + 0.45, z], [d * 0.6, Y0 + 0.68, z + 0.1], 0.055, 'cone'); limb(b, 0x4a3418, [0, Y0 + 0.4, z - 0.1], [0, Y0 + 1.0, z + 0.12], 0.06, 'cone'); ball(b, BLOOD, 0.06, [0.3, Y0 + 0.5, z], G); }); };
M.thorn_bulwark = (b) => { spread(3, (z, i) => { const h = i === 1 ? 1.15 : 0.9; post(b, 0, z, h, 0x3a7a2a, 0.2); ball(b, 0x4a9a32, 0.2, [0, Y0 + h, z]); for (const y of [0.25, 0.55, 0.85]) for (const d of [-1, 1]) limb(b, 0xff5a4a, [d * 0.17, Y0 + y * h, z], [d * 0.44, Y0 + y * h + 0.09, z], 0.05, 'cone'); }); };
M.seedling = (b) => { b.p('sph', 0x5a3e26, [0.42, 0.17, 0.42], [0, Y0 + 0.07, 0]); post(b, 0, 0, 0.5, 0x5a8a2a, 0.055); for (const d of [-1, 1]) b.p('sph', 0x6ac83a, [0.12, 0.05, 0.25], [0, Y0 + 0.56, d * 0.2], { rx: -d * 0.45 }); for (const y of [0.2, 0.34]) for (const d of [-1, 1]) limb(b, THORN, [d * 0.04, Y0 + y, 0], [d * 0.2, Y0 + y + 0.07, 0], 0.03, 'cone'); };
M.thicket = (b) => { spread(5, (z, i) => { const x = (i % 2 ? 0.16 : -0.14), h = 0.65 + (i % 3) * 0.14; post(b, x, z, h, WOOD2, 0.055); ball(b, i % 2 ? LEAF : 0x1f5a2a, 0.3, [x, Y0 + h, z]); limb(b, WOOD, [x, Y0 + 0.2, z], [-x * 2, Y0 + h * 0.85, z + 0.2], 0.03); ball(b, LEAF2, 0.2, [-x, Y0 + 0.2, z]); }); };
M.endless_forest = (b) => { spread(5, (z, i) => { const x = (i % 2 ? 0.2 : -0.2), h = [1.0, 1.55, 1.15, 1.45, 0.95][i]; post(b, x, z, h * 0.5, WOOD2, 0.09); for (let k = 0; k < 3; k++) b.p('cone', k % 2 ? LEAF : 0x1f5a2a, [0.34 - k * 0.07, h * 0.42, 0.34 - k * 0.07], [x, Y0 + h * (0.45 + k * 0.23), z]); }, 1.4); orbit(b, 0xd8ff6a, 4, 0.7, Y0 + 1.1, 0.06, 'sph'); };
M.iron_rose = (b) => { post(b, 0, 0, 0.75, 0x4a5a52, 0.09); for (const y of [0.18, 0.38, 0.58]) ring(4, (c, s) => limb(b, STEEL, [c * 0.07, Y0 + y, s * 0.07], [c * 0.42, Y0 + y + 0.12, s * 0.42], 0.06, 'cone'), y * 5); ring(7, (c, s) => b.p('sph', 0xb01a30, [0.24, 0.17, 0.24], [c * 0.24, Y0 + 0.86, s * 0.24])); ring(5, (c, s) => b.p('sph', 0xe0304a, [0.17, 0.17, 0.17], [c * 0.12, Y0 + 1.0, s * 0.12]), 0.6); ball(b, 0xff6a7a, 0.11, [0, Y0 + 1.12, 0], G); for (const d of [-1, 1]) b.p('sph', 0x6a7a72, [0.14, 0.04, 0.34], [0, Y0 + 0.4, d * 0.34], { rx: d * 0.4 }); };

// ---- objects that buff their neighbours
M.gear_cog = (b) => { plinth(b, WOOD2, 0.42, 0.12); gear(b, [0, Y0 + 0.45, -0.15], 0.28, GOLD); gear(b, [0.02, Y0 + 0.68, 0.3], 0.17, STEEL); };
M.ruby = (b) => { plinth(b, DARK, 0.36, 0.18); gem(b, 0xee2244, [0, Y0 + 0.65, 0], 0.32); };
M.sapphire = (b) => { plinth(b, DARK, 0.36, 0.18); b.p('hex', 0x2a6aee, [0.3, 0.22, 0.3], [0, Y0 + 0.65, 0], GF); b.p('cone', 0x2a6aee, [0.3, 0.3, 0.3], [0, Y0 + 0.39, 0], { ...GF, rx: Math.PI }); b.p('hex', 0x8ac0ff, [0.18, 0.14, 0.18], [0, Y0 + 0.82, 0], GF); };
M.gem_cluster = (b) => { plinth(b, STONE, 0.5, 0.18); [[0, 0, 0.55, 0xee2244, 0], [0.22, 0.25, 0.38, 0x2a8aee, 0.4], [-0.1, -0.3, 0.42, 0x33cc66, -0.4], [-0.28, 0.18, 0.32, 0xcc55ee, 0.3], [0.28, -0.18, 0.28, 0xffcc33, -0.3]].forEach(([x, z, h, c, t]) => b.p('oct', c, [0.15, h, 0.15], [x, Y0 + 0.2 + h * 0.6, z], { rz: -x, rx: t, glow: true })); };
M.crown_jewel = (b) => { box(b, WOOD2, [0.55, 0.3, 0.55], [0, Y0 + 0.15, 0]); b.p('sph', BLOOD, [0.38, 0.14, 0.38], [0, Y0 + 0.36, 0]); crown(b, Y0 + 0.6, 0.28, GOLD, 0x66ddff); gem(b, 0xff3366, [0, Y0 + 1.15, 0], 0.17); };
M.war_drum = (b) => { drum(b, 1, GOLD); };
M.war_horn = (b) => { horn(b, 1.05, BONE); };
M.trophy_rack = (b) => { for (const d of [-0.48, 0.48]) post(b, 0, d, 1.05, WOOD2, 0.06); box(b, WOOD, [0.1, 0.09, 1.1], [0, Y0 + 0.95, 0]); box(b, WOOD, [0.1, 0.09, 1.1], [0, Y0 + 0.45, 0]); skull(b, [0.08, Y0 + 1.15, -0.25], 0.13, DARK); ball(b, STEEL, 0.15, [0.08, Y0 + 1.1, 0.24]); for (const d of [-1, 1]) limb(b, BONE, [0.08, Y0 + 1.15, 0.24 + d * 0.1], [0.08, Y0 + 1.35, 0.24 + d * 0.22], 0.045, 'cone'); shield(b, [-0.03, Y0 + 0.62, -0.18], 'round', BLOOD); axe(b, [0.05, Y0 + 0.35, 0.2], 0.6); };
M.royal_blade = (b) => { plinth(b, STONE, 0.45, 0.26); limb(b, 0xfff0b0, [0, Y0 + 1.15, 0], [0, Y0 + 0.2, 0], 0.075, 'box', G); box(b, GOLD, [0.13, 0.09, 0.54], [0, Y0 + 1.18, 0]); post(b, 0, 0, 0.02, GOLD); limb(b, WOOD2, [0, Y0 + 1.2, 0], [0, Y0 + 1.46, 0], 0.05); gem(b, 0xff3355, [0, Y0 + 1.55, 0], 0.1, G); };
M.iron_throne = (b) => { box(b, IRON, [0.6, 0.36, 0.75], [0, Y0 + 0.18, 0]); box(b, IRON, [0.16, 1.1, 0.75], [-0.3, Y0 + 0.75, 0]); for (let i = -3; i <= 3; i++) { const h = 0.55 - Math.abs(i) * 0.07; limb(b, i % 2 ? STEEL : IRON, [-0.3, Y0 + 1.25, i * 0.1], [-0.32, Y0 + 1.25 + h, i * 0.15], 0.06, 'cone'); } for (const d of [-0.42, 0.42]) { box(b, IRON, [0.55, 0.22, 0.12], [0.02, Y0 + 0.46, d]); ball(b, GOLD, 0.08, [0.3, Y0 + 0.57, d]); } box(b, BLOOD, [0.45, 0.08, 0.55], [0.06, Y0 + 0.4, 0]); crown(b, Y0 + 0.58, 0.15, GOLD, BLOOD, {}); };
M.vengeance_idol = (b) => { plinth(b, DARK, 0.46, 0.16); box(b, STONE, [0.4, 0.75, 0.55], [0, Y0 + 0.5, 0]); box(b, tint(STONE, 0.8), [0.46, 0.14, 0.62], [0.02, Y0 + 0.8, 0]); for (const d of [-1, 1]) { box(b, 0xff2a2a, [0.05, 0.08, 0.13], [0.23, Y0 + 0.68, d * 0.14], { rx: d * 0.4, glow: true }); limb(b, BONE, [0, Y0 + 0.87, d * 0.2], [0, Y0 + 1.25, d * 0.42], 0.08, 'cone'); b.p('cone', BONE, [0.045, 0.14, 0.045], [0.23, Y0 + 0.4, d * 0.08]); } box(b, DARK, [0.05, 0.14, 0.32], [0.21, Y0 + 0.4, 0]); };
M.martyr_shrine = (b) => { plinth(b, STONE, 0.55, 0.14); for (const d of [-0.34, 0.34]) post(b, 0, d, 0.75, STONE, 0.08); b.p('pyr', 0x8a4a3a, [0.5, 0.36, 0.6], [0, Y0 + 1.0, 0]); flame(b, [0, Y0 + 0.25, 0], 1.2, FIRE2); candle(b, 0.35, -0.25, Y0 + 0.12); candle(b, 0.35, 0.25, Y0 + 0.12); b.p('tor', THORN, [0.22, 0.5, 0.22], [0, Y0 + 0.22, 0]); };
M.crown_of_thorns = (b) => { plinth(b, DARK, 0.5, 0.2); b.p('tor', 0x3a2a14, [0.4, 1.6, 0.4], [0, Y0 + 0.8, 0], { float: true }); ring(11, (c, s, i) => limb(b, i % 2 ? 0x4a3418 : 0xd0382a, [c * 0.4, Y0 + 0.8, s * 0.4], [c * (i % 2 ? 0.68 : 0.5), Y0 + (i % 2 ? 0.92 : 1.25), s * (i % 2 ? 0.68 : 0.5)], 0.055, 'cone', { float: true })); ball(b, 0xff3344, 0.14, [0, Y0 + 0.82, 0], GF); };
M.seed_mother = (b) => { post(b, 0, 0, 0.9, 0x4a8a2a, 0.08); for (const d of [-1, 1]) b.p('sph', LEAF2, [0.15, 0.05, 0.34], [0, Y0 + 0.35, d * 0.32], { rx: -d * 0.35 }); ring(10, (c, s) => b.p('sph', 0xffc82a, [0.07, 0.19, 0.19], [0.02, Y0 + 1.05 + c * 0.32, s * 0.32], { rx: Math.atan2(s, c) })); b.p('sph', 0x6a3a14, [0.12, 0.24, 0.24], [0.08, Y0 + 1.05, 0]); for (const d of [-1, 1]) ball(b, FIRE2, 0.035, [0.2, Y0 + 1.1, d * 0.08], G); for (const [x, z] of [[0.45, 0.3], [0.35, -0.4], [-0.3, 0.4]]) ball(b, 0xd8ff6a, 0.07, [x, Y0 + 0.1, z], G); };
M.healing_herb = (b) => { b.p('tcone', 0xa86a3a, [0.32, 0.3, 0.32], [0, Y0 + 0.15, 0], { rx: Math.PI }); ring(6, (c, s, i) => { limb(b, LEAF, [c * 0.1, Y0 + 0.28, s * 0.1], [c * 0.34, Y0 + 0.62 + (i % 2) * 0.12, s * 0.34], 0.035); b.p('sph', LEAF2, [0.13, 0.07, 0.13], [c * 0.34, Y0 + 0.62 + (i % 2) * 0.12, s * 0.34]); }); box(b, 0x8aff9a, [0.08, 0.28, 0.08], [0, Y0 + 1.0, 0], GF); box(b, 0x8aff9a, [0.08, 0.08, 0.26], [0, Y0 + 1.03, 0], GF); };
M.blood_chalice = (b) => { chalice(b, 1, GOLD, 0xd0182a); };
M.crimson_altar = (b) => { altar(b, 0x5a3238, 0xe02030); b.p('oct', 0xff3344, [0.15, 0.26, 0.15], [0, Y0 + 1.0, 0], GF); };
M.forge = (b) => { box(b, 0x6a4a42, [0.55, 0.5, 0.62], [-0.2, Y0 + 0.25, -0.1]); box(b, FIRE, [0.38, 0.05, 0.42], [-0.2, Y0 + 0.52, -0.1], G); flame(b, [-0.2, Y0 + 0.52, -0.1], 1.1); box(b, 0x4a3a36, [0.24, 0.85, 0.24], [-0.4, Y0 + 0.85, -0.1]); box(b, IRON, [0.18, 0.26, 0.18], [0.32, Y0 + 0.13, 0.25]); box(b, STEEL, [0.4, 0.14, 0.22], [0.32, Y0 + 0.33, 0.25]); limb(b, STEEL, [0.52, Y0 + 0.34, 0.25], [0.72, Y0 + 0.34, 0.25], 0.08, 'cone'); limb(b, WOOD, [0.2, Y0 + 0.45, 0.25], [0.35, Y0 + 0.75, 0.05], 0.03); box(b, IRON, [0.24, 0.13, 0.13], [0.35, Y0 + 0.76, 0.05], { rz: 0.5 }); };
M.aegis = (b) => { shieldStand(b, 1, 0x4a78c8, 0x66ddff); };
M.aegis_nexus = (b) => { shieldStand(b, 1.15, 0x5a5ac8, 0x9f8aff, 3); b.p('oct', 0x9fe8ff, [0.2, 0.34, 0.2], [0, Y0 + 1.45, 0], GF); };
M.life_orb = (b) => { plinth(b, 0x5a3a48, 0.4, 0.2); ball(b, 0xff6a9a, 0.3, [0, Y0 + 0.7, 0], GF); for (const d of [-1, 1]) ball(b, 0xffffff, 0.09, [0.28, Y0 + 0.76, d * 0.07], GF); b.p('pyr', 0xffffff, [0.04, 0.14, 0.13], [0.3, Y0 + 0.65, 0], { ...GF, rx: Math.PI, ry: 0 }); b.p('tor', 0xffb0c8, [0.48, 0.3, 0.48], [0, Y0 + 0.7, 0], { rz: 0.4, glow: true, float: true }); };
M.sanctuary = (b) => { b.p('hex', 0xd8d4e0, [0.72, 0.14, 0.72], [0, Y0 + 0.07, 0]); ring(6, (c, s) => post(b, c * 0.5, s * 0.5, 0.85, 0xf4f0e8, 0.07)); b.p('hex', 0xe8e4f0, [0.64, 0.1, 0.64], [0, Y0 + 0.9, 0]); b.p('sph', GOLD, [0.52, 0.38, 0.52], [0, Y0 + 0.95, 0]); box(b, FIRE2, [0.07, 0.34, 0.07], [0, Y0 + 1.48, 0], G); box(b, FIRE2, [0.07, 0.07, 0.24], [0, Y0 + 1.52, 0], G); ball(b, 0xfff4b0, 0.18, [0, Y0 + 0.5, 0], GF); };
M.mana_crystal = (b) => { plinth(b, STONE, 0.42, 0.14); b.p('oct', 0x3a8aff, [0.22, 0.65, 0.22], [0, Y0 + 0.7, 0], G); b.p('oct', 0x66c8ff, [0.14, 0.4, 0.14], [0.2, Y0 + 0.42, 0.22], { rx: 0.4, glow: true }); b.p('oct', 0x2a6ae0, [0.13, 0.36, 0.13], [-0.14, Y0 + 0.4, -0.27], { rx: -0.45, glow: true }); };
M.mana_font = (b) => { b.p('tcone', STONE, [0.62, 0.28, 0.62], [0, Y0 + 0.14, 0], { rx: Math.PI }); b.p('cyl', 0x4ab0ff, [0.54, 0.04, 0.54], [0, Y0 + 0.29, 0], G); post(b, 0, 0, 0.72, STONE, 0.09); b.p('tcone', STONE, [0.3, 0.14, 0.3], [0, Y0 + 0.72, 0], { rx: Math.PI }); b.p('sph', 0x8ad8ff, [0.15, 0.24, 0.15], [0, Y0 + 0.98, 0], GF); ring(4, (c, s) => { for (let i = 1; i <= 3; i++) ball(b, 0x66ccff, 0.055, [c * (0.26 + i * 0.07), Y0 + 0.82 - i * i * 0.055, s * (0.26 + i * 0.07)], G); }); };
M.conduit = (b) => { for (const d of [-0.42, 0.42]) { b.p('cyl', 0xb07a30, [0.2, 0.55, 0.2], [0, Y0 + 0.28, d]); ball(b, GOLD, 0.14, [0, Y0 + 0.62, d]); } limb(b, 0x66ccff, [0, Y0 + 0.42, -0.4], [0, Y0 + 0.42, 0.4], 0.09, 'cyl', G); for (const z of [-0.2, 0, 0.2]) b.p('tor', GOLD, [0.15, 0.3, 0.15], [0, Y0 + 0.42, z], { rx: Math.PI / 2 }); orbit(b, 0x9fe8ff, 2, 0.25, Y0 + 0.9); };
M.aether_core = (b) => { plinth(b, DARK, 0.44, 0.18); gem(b, 0x66d0ff, [0, Y0 + 0.8, 0], 0.24); b.p('tor', GOLD, [0.46, 0.35, 0.46], [0, Y0 + 0.8, 0], { rz: 0.7, float: true }); b.p('tor', GOLD, [0.54, 0.35, 0.54], [0, Y0 + 0.8, 0], { rx: 1.1, float: true }); };
M.storm_beacon = (b) => { b.p('tcone', STONE, [0.38, 1.1, 0.38], [0, Y0 + 0.55, 0]); b.p('hex', IRON, [0.36, 0.09, 0.36], [0, Y0 + 1.13, 0]); ring(4, (c, s) => post(b, c * 0.26, s * 0.26, 1.42, IRON, 0.035)); gem(b, BOLT, [0, Y0 + 1.5, 0], 0.22); for (const d of [-1, 1]) bolt(b, [0, Y0 + 1.65, d * 0.5], 1.1, BOLT, GF); };
M.mana_dynamo = (b) => { box(b, IRON, [0.7, 0.2, 0.8], [0, Y0 + 0.1, 0]); b.p('cyl', 0xb07a30, [0.34, 0.6, 0.34], [0, Y0 + 0.52, 0], { rx: Math.PI / 2 }); for (const z of [-0.18, 0, 0.18]) b.p('tor', 0x66ccff, [0.37, 0.3, 0.37], [0, Y0 + 0.52, z], { rx: Math.PI / 2, glow: true }); gear(b, [0, Y0 + 0.52, 0.42], 0.24, GOLD, { rx: Math.PI / 2 }); ball(b, 0x9fe8ff, 0.12, [0, Y0 + 1.05, 0], GF); };
M.overcharger = (b) => { plinth(b, IRON, 0.45, 0.16); b.p('cyl', 0x4a4a52, [0.28, 0.75, 0.28], [0, Y0 + 0.52, 0]); for (let i = 0; i < 3; i++) b.p('cyl', BOLT, [0.3, 0.1, 0.3], [0, Y0 + 0.32 + i * 0.22, 0], G); b.p('cyl', STEEL, [0.12, 0.14, 0.12], [0, Y0 + 0.96, 0]); bolt(b, [0, Y0 + 1.3, 0], 1.6, BOLT, GF); for (const d of [-1, 1]) limb(b, BLOOD, [0, Y0 + 0.8, d * 0.28], [0.3, Y0 + 0.1, d * 0.55], 0.04); };
M.storm_heart = (b) => { plinth(b, DARK, 0.55, 0.22); const y = Y0 + 1.0; for (const d of [-1, 1]) ball(b, 0x3a7aff, 0.3, [0, y + 0.15, d * 0.2], GF); b.p('pyr', 0x3a7aff, [0.36, 0.55, 0.5], [0, y - 0.18, 0], { ...GF, rx: Math.PI, ry: 0 }); bolt(b, [0.33, y, 0], 1.7, BOLT, GF); ring(4, (c, s) => bolt(b, [c * 0.7, y, s * 0.7], 1, 0x9fe8ff, GF)); };
M.soul_lantern = (b) => { lantern(b, IRON, SOUL); };
M.golden_dice = (b) => { die(b, [0.05, Y0 + 0.24, -0.22], 0.44, GOLD, BLOOD, { ry: 0.3 }); die(b, [-0.08, Y0 + 0.78, 0.22], 0.36, GOLD, BLOOD, { rx: 0.4, rz: 0.3, float: true }); };
M.double_down = (b) => { plinth(b, 0x1e5a3a, 0.5, 0.14); for (const [z, x, y] of [[-0.18, 0, 0.7], [0.2, -0.14, 0.9]]) { b.p('cyl', GOLD, [0.34, 0.09, 0.34], [x, Y0 + y, z], { rz: Math.PI / 2, float: true }); b.p('oct', BLOOD, [0.07, 0.19, 0.15], [x + 0.06, Y0 + y, z], GF); } };
M.loaded_dice = (b) => { die(b, [0.1, Y0 + 0.2, -0.22], 0.36, 0xf4ecd8, BLOOD, { ry: 0.5 }); die(b, [-0.12, Y0 + 0.2, 0.24], 0.36, 0xf4ecd8, BLOOD, { ry: -0.3 }); };
M.coin_pot = (b) => { b.p('sph', 0xa05a28, [0.36, 0.36, 0.36], [0, Y0 + 0.34, 0]); b.p('tor', 0x7a3e18, [0.25, 0.9, 0.25], [0, Y0 + 0.66, 0]); b.p('sph', GOLD, [0.23, 0.14, 0.23], [0, Y0 + 0.68, 0]); for (const [x, y, z, t] of [[0.1, 0.8, 0.08, 0.5], [-0.09, 0.82, -0.05, -0.4], [0, 0.9, 0, 0.1]]) b.p('cyl', 0xffe27a, [0.11, 0.03, 0.11], [x, Y0 + y, z], { rz: t, glow: true }); coins(b, 0.45, 0.25, 2); coins(b, 0.35, -0.35, 3); };
M.lucky_pot = (b) => { b.p('sph', 0x1e7a3a, [0.38, 0.36, 0.38], [0, Y0 + 0.34, 0]); b.p('tor', GOLD, [0.28, 0.9, 0.28], [0, Y0 + 0.66, 0]); b.p('sph', GOLD, [0.25, 0.16, 0.25], [0, Y0 + 0.69, 0]); ring(4, (c, s) => ball(b, 0x6aff6a, 0.13, [0.02, Y0 + 1.15 + c * 0.14, s * 0.14], GF)); coins(b, 0.45, 0.2, 3); };

// ---- relics: gold-rimmed pedestal marks them out; the object itself floats or stands as named
const relicBase = (b) => { b.p('hex', 0x4a3420, [0.5, 0.14, 0.5], [0, Y0 + 0.07, 0]); b.p('tor', GOLD, [0.52, 0.4, 0.52], [0, Y0 + 0.15, 0], G); };
const relic = (fn) => (b, def) => { relicBase(b); fn(b, def); };
const amulet = (b, metal, core) => { b.p('tor', metal, [0.3, 0.8, 0.3], [0, Y0 + 0.75, 0], { rz: Math.PI / 2, float: true }); gem(b, core, [0, Y0 + 0.75, 0], 0.2); b.p('tor', metal, [0.12, 0.4, 0.12], [0, Y0 + 1.12, 0], { rz: Math.PI / 2, float: true }); };
M.relic_ember_charm = relic((b) => { amulet(b, GOLD, FIRE); flame(b, [0, Y0 + 0.2, 0.28]); flame(b, [0, Y0 + 0.2, -0.28]); });
M.relic_frost_locket = relic((b) => { amulet(b, STEEL, ICE); orbit(b, ICE, 4, 0.45, Y0 + 0.7); });
M.relic_storm_jar = relic((b) => { b.p('cyl', 0x8ad0e8, [0.28, 0.62, 0.28], [0, Y0 + 0.5, 0], G); b.p('cyl', WOOD, [0.22, 0.13, 0.22], [0, Y0 + 0.88, 0]); smoke(b, 0x4a5290, Y0 + 0.4, 0.5); bolt(b, [0.3, Y0 + 0.5, 0], 1.3, BOLT, GF); });
M.relic_holy_grail = relic((b) => { chalice(b, 1.2, GOLD, 0xfff4b0); b.p('tor', FIRE2, [0.4, 0.3, 0.4], [0, Y0 + 1.25, 0], GF); });
M.relic_venom_vial = relic((b) => { flask(b, 0.95, 0xb44aff); b.p('tor', VENOM, [0.36, 0.8, 0.36], [0, Y0 + 0.38, 0], { rz: 0.3 }); });
M.relic_shadow_cloak = relic((b) => { post(b, 0, 0, 0.9, WOOD2); b.p('cone', 0x2a1e42, [0.45, 0.95, 0.45], [0, Y0 + 0.6, 0]); ball(b, 0x1a1030, 0.24, [0, Y0 + 1.15, 0]); for (const d of [-1, 1]) ball(b, 0xc08aff, 0.05, [0.22, Y0 + 1.15, d * 0.08], G); });
M.relic_briar_crown = (b) => { spread(4, (z, i) => { ball(b, 0x3a6a24, 0.28, [0, Y0 + 0.28, z]); limb(b, GOLD, [0, Y0 + 0.4, z], [0, Y0 + (i % 2 ? 1.15 : 0.85), z], 0.11, 'cone'); for (const d of [-1, 1]) limb(b, THORN, [d * 0.15, Y0 + 0.35, z], [d * 0.55, Y0 + 0.55, z], 0.05, 'cone'); }); box(b, GOLD, [0.5, 0.11, 1.35], [0, Y0 + 0.42, 0]); };
M.relic_gear_box = relic((b) => { box(b, WOOD, [0.5, 0.4, 0.62], [0, Y0 + 0.35, 0]); box(b, GOLD, [0.54, 0.07, 0.66], [0, Y0 + 0.55, 0]); gear(b, [0, Y0 + 0.82, -0.12], 0.23, GOLD); gear(b, [0.05, Y0 + 0.75, 0.24], 0.15, STEEL); });
M.relic_cut_gem = relic((b) => { gem(b, 0xdff8ff, [0, Y0 + 0.75, 0], 0.36); orbit(b, 0xffffff, 4, 0.55, Y0 + 0.75, 0.05); });
M.relic_beast_horn = relic((b) => { horn(b, 0.9, 0x8a6a4a); });
M.relic_blood_chalice = relic((b) => { chalice(b, 1.15, DARK, 0xff2030); });
M.relic_war_drum = relic((b) => { drum(b, 1.05, GOLD); skull(b, [0.46, Y0 + 0.32, 0], 0.12, FIRE2); });
M.relic_eagle_scope = relic((b) => { post(b, 0, 0, 0.55, WOOD2); limb(b, GOLD, [-0.4, Y0 + 0.58, 0], [0.05, Y0 + 0.7, 0], 0.1); limb(b, 0xb08a2a, [0.05, Y0 + 0.7, 0], [0.5, Y0 + 0.82, 0], 0.15); ball(b, 0x9fe8ff, 0.11, [0.53, Y0 + 0.83, 0], G); });
M.relic_apprentice_tome = relic((b) => { box(b, 0x7a3a2a, [0.5, 0.17, 0.66], [0, Y0 + 0.55, 0], { rz: 0.25, float: true }); box(b, 0xf4ecd8, [0.46, 0.12, 0.6], [0.04, Y0 + 0.57, 0], { rz: 0.25, float: true }); orbit(b, 0x9fb8ff, 3, 0.4, Y0 + 0.95); });
M.relic_trapper_gloves = relic((b) => { for (const d of [-0.24, 0.24]) { box(b, WOOD, [0.18, 0.34, 0.28], [0, Y0 + 0.6, d], { float: true }); for (let i = -1; i <= 1; i++) box(b, WOOD, [0.13, 0.2, 0.07], [0, Y0 + 0.86, d + i * 0.09], { float: true }); box(b, IRON, [0.22, 0.16, 0.32], [0, Y0 + 0.38, d], { float: true }); } });
M.relic_mason_trowel = (b) => { for (let r = 0; r < 4; r++) for (let i = 0; i < 3; i++) box(b, (r + i) % 2 ? 0xa86a52 : 0x8a5242, [0.4, 0.2, 0.43], [0, Y0 + 0.11 + r * 0.22, (i - 1) * 0.46 + (r % 2) * 0.1 - 0.05]); b.p('prism', STEEL, [0.24, 0.05, 0.24], [0.05, Y0 + 1.02, 0.2], { ry: 0.5 }); limb(b, GOLD, [-0.05, Y0 + 1.03, 0.05], [-0.15, Y0 + 1.15, -0.2], 0.045); };
M.relic_kings_rampart = (b) => { box(b, 0xb0aabc, [0.55, 0.85, 1.4], [0, Y0 + 0.43, 0]); for (const z of [-0.55, 0, 0.55]) box(b, 0xc8c2d4, [0.62, 0.25, 0.3], [0, Y0 + 0.98, z]); box(b, GOLD, [0.58, 0.09, 1.44], [0, Y0 + 0.68, 0]); box(b, BLOOD, [0.04, 0.48, 0.34], [0.29, Y0 + 0.42, 0]); ball(b, GOLD, 0.09, [0.33, Y0 + 0.47, 0], G); };
M.relic_lucky_coin = relic((b) => { b.p('cyl', GOLD, [0.42, 0.12, 0.42], [0, Y0 + 0.75, 0], { rz: Math.PI / 2, float: true }); ring(4, (c, s) => ball(b, 0x4ae04a, 0.1, [0.08, Y0 + 0.75 + c * 0.12, s * 0.12], GF)); });
M.relic_hourglass_sand = relic((b) => { for (const y of [0.22, 1.12]) b.p('cyl', GOLD, [0.34, 0.08, 0.34], [0, Y0 + y, 0]); b.p('cone', 0xcfeaf4, [0.27, 0.42, 0.27], [0, Y0 + 0.47, 0]); b.p('cone', 0xcfeaf4, [0.27, 0.42, 0.27], [0, Y0 + 0.89, 0], { rx: Math.PI }); ball(b, FIRE2, 0.12, [0, Y0 + 0.4, 0], G); for (const d of [-0.3, 0.3]) post(b, 0, d, 1.12, GOLD, 0.03); });
M.relic_mana_spring = (b) => { b.p('tor', STONE, [0.52, 1.5, 0.52], [0, Y0 + 0.12, 0]); b.p('cyl', 0x4ab0ff, [0.48, 0.05, 0.48], [0, Y0 + 0.14, 0], G); b.p('cone', 0x8ad8ff, [0.15, 0.75, 0.15], [0, Y0 + 0.52, 0], G); orbit(b, 0x9fe8ff, 4, 0.34, Y0 + 0.75, 0.06, 'sph'); };
M.relic_reapers_scythe = relic((b) => { scythe(b, [-0.15, 0, -0.05]); });
M.relic_phoenix_feather = relic((b) => { limb(b, GOLD, [-0.15, Y0 + 0.35, 0], [0.2, Y0 + 1.2, 0], 0.03, 'cyl', GF); for (let i = 0; i < 5; i++) for (const d of [-1, 1]) { const t = 0.15 + i * 0.18, x = -0.15 + 0.35 * t, y = Y0 + 0.35 + 0.85 * t; limb(b, i % 2 ? FIRE : FIRE2, [x, y, 0], [x - 0.05, y + 0.18, d * (0.3 - i * 0.04)], 0.07, 'cone', GF); } });
M.relic_royal_signet = relic((b) => { b.p('tor', GOLD, [0.32, 1.1, 0.32], [0, Y0 + 0.65, 0], { rz: Math.PI / 2, float: true }); b.p('hex', GOLD, [0.2, 0.12, 0.2], [0, Y0 + 1.02, 0], { float: true }); gem(b, BLOOD, [0, Y0 + 1.14, 0], 0.12); });
M.relic_iron_ring = relic((b) => { b.p('tor', IRON, [0.38, 1.6, 0.38], [0, Y0 + 0.72, 0], { rz: Math.PI / 2, float: true }); ring(6, (c, s) => ball(b, STEEL, 0.06, [0.07, Y0 + 0.72 + c * 0.38, s * 0.38], { float: true })); });
M.relic_glass_cannon = relic((b) => { limb(b, 0xbfeaff, [-0.35, Y0 + 0.5, 0], [0.5, Y0 + 0.72, 0], 0.19, 'tcone', G); b.p('tor', 0xffffff, [0.13, 0.4, 0.13], [0.5, Y0 + 0.72, 0], { rz: -1.32, glow: true }); for (const d of [-1, 1]) b.p('cyl', WOOD, [0.22, 0.08, 0.22], [-0.12, Y0 + 0.36, d * 0.26], { rx: Math.PI / 2 }); });
M.relic_miser_purse = relic((b) => { b.p('sph', 0x8a6a3a, [0.36, 0.34, 0.36], [0, Y0 + 0.48, 0]); b.p('cone', 0x8a6a3a, [0.2, 0.26, 0.2], [0, Y0 + 0.95, 0], { rx: Math.PI }); b.p('tor', GOLD, [0.14, 0.6, 0.14], [0, Y0 + 0.82, 0]); coins(b, 0.42, 0.15, 3, Y0 + 0.14); });
M.relic_berserker_axe = relic((b) => { axe(b, [-0.15, Y0 + 0.45, 0], 1.35, STEEL, true); b.p('tor', BLOOD, [0.07, 0.8, 0.07], [0.02, Y0 + 0.75, 0.03], { rz: -0.35 }); });
M.relic_cursed_idol = (b) => { box(b, 0x241c2c, [0.45, 1.05, 0.7], [0, Y0 + 0.53, 0]); b.p('pyr', 0x2e2438, [0.4, 0.35, 0.55], [0, Y0 + 1.22, 0]); for (const d of [-1, 1]) box(b, 0xff3aa0, [0.05, 0.08, 0.15], [0.24, Y0 + 0.82, d * 0.16], { rx: d * 0.35, glow: true }); for (let i = 0; i < 3; i++) box(b, 0xff3aa0, [0.04, 0.05, 0.38 - i * 0.09], [0.24, Y0 + 0.52 - i * 0.14, 0], G); };
M.relic_blood_banner = relic((b) => { banner(b, 0x8a0e1a, 0xff3344); });
M.relic_briar_heart = (b) => { spread(3, (z) => { ball(b, 0x4a3418, 0.28, [0, Y0 + 0.25, z]); for (const d of [-1, 1]) { limb(b, THORN, [d * 0.18, Y0 + 0.3, z], [d * 0.55, Y0 + 0.5, z], 0.055, 'cone'); limb(b, 0x4a3418, [0, Y0 + 0.3, z], [d * 0.2, Y0 + 0.75, z + d * 0.12], 0.07, 'cone'); } }); for (const d of [-1, 1]) ball(b, 0xd02440, 0.24, [0, Y0 + 0.9, d * 0.16], G); b.p('pyr', 0xd02440, [0.28, 0.4, 0.38], [0, Y0 + 0.64, 0], { rx: Math.PI, ry: 0, glow: true }); };
M.relic_leyline_spike = relic((b) => { b.p('oct', 0x9a6aff, [0.2, 0.75, 0.2], [0, Y0 + 0.8, 0], G); for (let i = 0; i < 3; i++) b.p('tor', 0xcfb0ff, [0.32 - i * 0.06, 0.25, 0.32 - i * 0.06], [0, Y0 + 0.35 + i * 0.33, 0], GF); });
M.relic_rot_censer = relic((b) => { b.p('sph', 0x7a5a2a, [0.3, 0.34, 0.3], [0, Y0 + 0.5, 0]); b.p('cone', 0x7a5a2a, [0.2, 0.22, 0.2], [0, Y0 + 0.9, 0]); b.p('tor', DARK, [0.31, 0.5, 0.31], [0, Y0 + 0.52, 0]); smoke(b, 0x7ac83a, Y0 + 1.05, 0.6); });
M.relic_loaded_dice = relic((b) => { die(b, [0.08, Y0 + 0.38, -0.2], 0.34, DARK, GOLD, { ry: 0.4 }); die(b, [-0.1, Y0 + 0.85, 0.18], 0.3, DARK, GOLD, { rx: 0.5, rz: 0.4, float: true }); });
M.relic_soul_lantern = relic((b) => { lantern(b, STEEL, SOUL); orbit(b, SOUL, 3, 0.5, Y0 + 1.1, 0.06, 'sph'); });

// ---- food: a little plate holding the thing itself
const plate = (b) => { b.p('cyl', 0xe8dcc0, [0.46, 0.07, 0.46], [0, Y0 + 0.05, 0]); b.p('tor', 0xb08a4a, [0.46, 0.4, 0.46], [0, Y0 + 0.09, 0]); };
M.almond = (b) => { plate(b); for (const [x, z, t] of [[0.14, 0.1, 0.3], [-0.12, -0.12, -0.7], [-0.08, 0.17, 1.2]]) { b.p('sph', 0xb87a3a, [0.2, 0.09, 0.12], [x, Y0 + 0.18, z], { ry: t }); b.p('sph', 0xd8a868, [0.1, 0.05, 0.05], [x, Y0 + 0.26, z], { ry: t }); } b.p('sph', 0xc8904a, [0.12, 0.24, 0.17], [0.02, Y0 + 0.42, 0], { rz: -0.3 }); };
M.banana = (b) => { plate(b); for (const d of [-0.17, 0, 0.17]) { limb(b, 0xffd62a, [-0.28, Y0 + 0.42, d * 0.4], [-0.08, Y0 + 0.18, d], 0.07); limb(b, 0xffe04a, [-0.08, Y0 + 0.18, d], [0.2, Y0 + 0.18, d * 1.2], 0.085); limb(b, 0xffd62a, [0.2, Y0 + 0.18, d * 1.2], [0.38, Y0 + 0.34, d * 1.3], 0.07, 'cone'); } ball(b, WOOD2, 0.08, [-0.29, Y0 + 0.44, 0]); };
M.jaboticaba = (b) => { plate(b); limb(b, WOOD, [-0.4, Y0 + 0.2, -0.1], [0.4, Y0 + 0.46, 0.1], 0.08); for (const [x, y, z] of [[-0.25, 0.34, 0], [-0.05, 0.24, 0.06], [0.1, 0.47, -0.05], [0.24, 0.3, 0.1], [0.02, 0.42, 0.13], [-0.14, 0.2, -0.16], [0.16, 0.2, -0.14]]) { ball(b, 0x3a0e48, 0.11, [x, Y0 + y, z]); ball(b, 0xb88ac8, 0.025, [x + 0.07, Y0 + y + 0.07, z], G); } b.p('sph', LEAF2, [0.18, 0.04, 0.1], [0.34, Y0 + 0.6, 0.1], { rz: 0.5 }); };
M.coconut = (b) => { plate(b); ball(b, 0x6a4422, 0.27, [-0.12, Y0 + 0.35, -0.1]); for (const d of [-0.07, 0.07]) ball(b, DARK, 0.035, [0.12, Y0 + 0.4, -0.1 + d]); b.p('sph', 0x7a5230, [0.24, 0.15, 0.24], [0.17, Y0 + 0.2, 0.2]); b.p('cyl', 0xfff8ee, [0.19, 0.04, 0.19], [0.17, Y0 + 0.33, 0.2]); b.p('cyl', 0xd8ecf0, [0.09, 0.05, 0.09], [0.17, Y0 + 0.34, 0.2]); };
M.avocado = (b) => { plate(b); for (const [x, y, rx, ry] of [[0, 0.34, 0.2, 0.26], [0, 0.62, 0.13, 0.18]]) { b.p('sph', 0x2f5a1e, [0.16, ry, rx + 0.03], [x - 0.04, Y0 + y, 0]); b.p('sph', 0xc8e078, [0.13, ry * 0.88, rx * 0.9], [x + 0.03, Y0 + y, 0]); } ball(b, 0x8a5228, 0.13, [0.14, Y0 + 0.34, 0]); };
M.coffee = (b) => { plate(b); for (const [x, y, z, t] of [[0.15, 0.18, 0.12, 0.4], [-0.16, 0.18, -0.08, -0.5], [-0.05, 0.18, 0.2, 1.4], [0.1, 0.18, -0.2, 0.9], [0, 0.32, 0, 0.1]]) { b.p('sph', 0x5a2e14, [0.15, 0.09, 0.11], [x, Y0 + y, z], { ry: t }); b.p('box', 0x2a1408, [0.24, 0.02, 0.025], [x, Y0 + y + 0.09, z], { ry: t }); } for (const d of [-0.08, 0.08]) ball(b, 0xd0222a, 0.08, [d, Y0 + 0.58, d], G); b.p('sph', LEAF2, [0.18, 0.04, 0.1], [0, Y0 + 0.66, -0.14], { rz: 0.4 }); };

// ---- sapling and the trees it grows into
const mound = (b) => b.p('sph', 0x5a3e26, [0.5, 0.14, 0.5], [0, Y0 + 0.06, 0]);
M.sapling = (b) => { mound(b); post(b, 0, 0, 0.7, 0x7a5a30, 0.045); for (const [y, d] of [[0.42, 1], [0.55, -1]]) { limb(b, 0x7a5a30, [0, Y0 + y, 0], [0, Y0 + y + 0.14, d * 0.2], 0.025); b.p('sph', 0x6ac83a, [0.13, 0.07, 0.17], [0, Y0 + y + 0.17, d * 0.24]); } ball(b, LEAF2, 0.17, [0, Y0 + 0.8, 0]); post(b, 0.24, 0, 0.45, 0xc8a870, 0.025); limb(b, 0xe8dcb0, [0.24, Y0 + 0.38, 0], [0, Y0 + 0.4, 0], 0.015); };
/** A rounded fruit tree: trunk, canopy, and fruit hung around it. */
function fruitTree(b, leaf, leaf2, fruit, o = {}) {
  mound(b); limb(b, 0x7a5232, [0, Y0, 0], [0, Y0 + 0.95, 0], 0.17, 'tcone');
  for (const d of [-1, 1]) limb(b, 0x7a5232, [0, Y0 + 0.6, 0], [0, Y0 + 1.1, d * 0.36], 0.07);
  for (const [x, y, z, r, c] of [[0, 1.45, 0, 0.45, leaf], [-0.1, 1.25, 0.38, 0.31, leaf2], [0.05, 1.25, -0.38, 0.31, leaf2], [0.2, 1.68, 0.1, 0.27, leaf2]]) ball(b, c, r, [x, Y0 + y, z]);
  for (const [x, y, z] of [[0.42, 1.45, 0.1], [0.34, 1.22, -0.34], [0.3, 1.16, 0.4], [0.28, 1.74, -0.12], [-0.3, 1.5, 0.35], [0.2, 1.58, 0.36], [-0.32, 1.4, -0.36]]) fruit(x, Y0 + y, z);
  if (o.trunk) for (const [x, y, z] of [[0.17, 0.3, 0.04], [0.15, 0.48, -0.07], [0.14, 0.65, 0.07], [0.06, 0.38, 0.15], [0.03, 0.58, -0.14], [0.12, 0.8, -0.03]]) fruit(x, Y0 + y, z);
}
M.almond_tree = (b) => { fruitTree(b, 0xf0b8d0, 0xffd8e8, (x, y, z) => b.p('sph', 0xa86a2a, [0.07, 0.12, 0.08], [x, y, z])); };
M.jaboticaba_tree = (b) => { fruitTree(b, 0x3a7a30, 0x4a9038, (x, y, z) => ball(b, 0x4a1260, 0.085, [x, y, z]), { trunk: true }); };
M.avocado_tree = (b) => { fruitTree(b, 0x245a22, 0x347028, (x, y, z) => { b.p('sph', 0x9ac84a, [0.09, 0.15, 0.09], [x, y - 0.05, z]); }); };
M.coffee_tree = (b) => { fruitTree(b, 0x145030, 0x1f6a38, (x, y, z) => { for (const [dx, dy] of [[0, 0], [0.02, -0.09], [-0.01, 0.08]]) ball(b, 0xe0242a, 0.055, [x + dx, y + dy, z], G); }); };
M.coconut_palm = (b) => {
  mound(b); const trunk = [[-0.2, 0], [-0.22, 0.45], [-0.14, 0.9], [0.02, 1.35], [0.12, 1.65]];
  for (let i = 0; i < trunk.length - 1; i++) { limb(b, i % 2 ? 0x9a7248 : 0x8a6238, [trunk[i][0], Y0 + trunk[i][1], 0], [trunk[i + 1][0], Y0 + trunk[i + 1][1], 0], 0.13 - i * 0.015); b.p('tor', 0x6a4a28, [0.14 - i * 0.015, 0.3, 0.14 - i * 0.015], [trunk[i + 1][0], Y0 + trunk[i + 1][1], 0]); }
  ring(7, (c, s) => { limb(b, LEAF, [0.12, Y0 + 1.7, 0], [0.12 + c * 0.45, Y0 + 1.88, s * 0.45], 0.09); limb(b, LEAF2, [0.12 + c * 0.45, Y0 + 1.88, s * 0.45], [0.12 + c * 0.9, Y0 + 1.5, s * 0.9], 0.12, 'cone'); });
  for (const [x, z] of [[0.3, 0.12], [0.26, -0.15], [0.02, 0.18]]) ball(b, 0x6a4422, 0.15, [x, Y0 + 1.55, z]);
};
M.banana_tree = (b) => {
  mound(b); limb(b, 0x7a9a3a, [0, Y0, 0], [0, Y0 + 1.25, 0], 0.15, 'tcone');
  ring(6, (c, s, i) => { limb(b, 0x4a9a2a, [0, Y0 + 1.2, 0], [c * 0.4, Y0 + 1.6 + (i % 2) * 0.18, s * 0.4], 0.04); b.p('sph', i % 2 ? 0x5ab02e : 0x469826, [0.46, 0.05, 0.2], [c * 0.62, Y0 + 1.58 + (i % 2) * 0.18, s * 0.62], { ry: -Math.atan2(s, c), rz: -0.28 }); }, 0.3);
  limb(b, WOOD, [0, Y0 + 1.25, 0], [0.34, Y0 + 1.1, 0], 0.035);
  for (let r = 0; r < 3; r++) ring(5, (c, s) => limb(b, 0xffd62a, [0.34 + c * 0.07, Y0 + 1.07 - r * 0.15, s * 0.07], [0.34 + c * 0.2, Y0 + 1.13 - r * 0.15, s * 0.2], 0.045), r);
  ball(b, 0x7a2a5a, 0.09, [0.34, Y0 + 0.6, 0]);
};

// ---- the Hungry King's kitchen
const chefHat = (b, y) => { b.p('cyl', 0xfaf6ee, [0.14, 0.2, 0.14], [0, y + 0.24, 0]); ball(b, 0xfaf6ee, 0.19, [0, y + 0.4, 0]); };
const drumstick = (b, at, s = 1) => { const [x, y, z] = at; limb(b, BONE, [x, y - 0.12 * s, z], [x + 0.1 * s, y + 0.08 * s, z], 0.035 * s); b.p('sph', 0xa8581e, [0.14 * s, 0.2 * s, 0.14 * s], [x + 0.16 * s, y + 0.22 * s, z], { rz: -0.5 }); ball(b, BONE, 0.05 * s, [x - 0.02, y - 0.15 * s, z]); };
function cauldron(b, s, soup, fire) {
  ring(3, (c, n) => limb(b, DARK, [c * 0.3 * s, Y0, n * 0.3 * s], [c * 0.2 * s, Y0 + 0.25 * s, n * 0.2 * s], 0.05 * s));
  b.p('sph', 0x34323c, [0.42 * s, 0.34 * s, 0.42 * s], [0, Y0 + 0.45 * s, 0]); b.p('tor', IRON, [0.36 * s, 0.9, 0.36 * s], [0, Y0 + 0.7 * s, 0]); b.p('cyl', soup, [0.33 * s, 0.04, 0.33 * s], [0, Y0 + 0.72 * s, 0], G);
  for (const [x, z, r] of [[0.12, 0.1, 0.09], [-0.14, -0.06, 0.07], [0.02, -0.16, 0.05]]) ball(b, soup, r * s, [x * s, Y0 + 0.8 * s, z * s], GF);
  for (const d of [-1, 0, 1]) flame(b, [0.28 * s, Y0, d * 0.16 * s], 0.8 * s, fire);
}
M.butcher = (b) => { const k = person(b, { col: 0x9a4a44, acc: 0xf0e8e0, w: 1.25, head: 'bare', bare: true }); box(b, 0xf0e8e0, [0.05, 0.46, 0.34], [0.2, Y0 + 0.42, 0]); box(b, BLOOD, [0.02, 0.12, 0.14], [0.235, Y0 + 0.36, 0.05]); cleaver(b, k.R, 0.8); };
M.carver = (b) => { const k = person(b, { col: 0x7a2420, acc: STEEL, w: 1.3, h: 1.2, armor: 1, head: 'bare', bare: true }); chefHat(b, k.head); cleaver(b, k.R, 1.0); cleaver(b, [k.L[0], k.L[1], k.L[2] - 0.05], 0.9); };
M.royal_cook = (b) => { const k = person(b, { col: 0xf4f0e6, acc: 0xe86a3a, w: 1.1, head: 'bare', robe: true }); chefHat(b, k.head); const [x, y, z] = k.R; limb(b, WOOD2, [x, y, z], [x + 0.18, y + 0.12, z], 0.035); b.p('cyl', IRON, [0.22, 0.06, 0.22], [x + 0.35, y + 0.2, z]); drumstick(b, [x + 0.26, y + 0.5, z], 0.8); };
M.glutton = (b) => { const k = person(b, { col: 0xb87a52, acc: 0x8a3a2a, w: 1.5, h: 0.95, head: 'bare', bare: true }); b.p('sph', 0xe0a878, [0.34, 0.34, 0.4], [0.1, Y0 + 0.5, 0]); b.p('tor', 0x6a2a1a, [0.38, 0.5, 0.42], [0.06, Y0 + 0.32, 0]); drumstick(b, k.R, 1.7); };
M.iron_belly = (b) => { const k = person(b, { col: 0x70707c, acc: GOLD, w: 1.75, h: 1.05, armor: 2, head: 'greathelm' }); b.p('sph', STEEL, [0.38, 0.4, 0.5], [0.14, Y0 + 0.52, 0]); b.p('tor', GOLD, [0.26, 0.3, 0.26], [0.48, Y0 + 0.52, 0], { rz: Math.PI / 2 }); ring(8, (c, s) => ball(b, GOLD, 0.035, [0.44, Y0 + 0.52 + c * 0.32, s * 0.36])); };
M.devourer = (b) => { const k = person(b, { col: 0x8a2a34, acc: 0xffb05a, w: 1.85, h: 1.35, head: 'horned', bare: true, skin: 0xb0404a }); b.p('sph', 0x9a3440, [0.42, 0.45, 0.55], [0.1, Y0 + 0.65, 0]); b.p('sph', DARK, [0.14, 0.2, 0.36], [0.46, Y0 + 0.62, 0]); for (let i = -2; i <= 2; i++) { b.p('cone', BONE, [0.045, 0.15, 0.045], [0.57, Y0 + 0.77 - Math.abs(i) * 0.02, i * 0.12], { rx: Math.PI }); b.p('cone', BONE, [0.045, 0.13, 0.045], [0.57, Y0 + 0.47 + Math.abs(i) * 0.02, i * 0.12]); } drumstick(b, k.R, 1.8); };
M.stew_pot = (b) => { cauldron(b, 1, 0xe8903a, FIRE); limb(b, WOOD, [0, Y0 + 0.6, 0.05], [-0.2, Y0 + 1.15, 0.35], 0.04); };
M.hellfire_cauldron = (b) => { cauldron(b, 1.3, 0xff4a1a, 0xff3a10); ring(5, (c, s) => flame(b, [c * 0.5, Y0 + 0.05, s * 0.5], 1.1)); flame(b, [0, Y0 + 0.95, 0], 1.5); };
const table = (b, w, d, cloth) => { for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) for (const z of [-d / 2 + 0.08, d / 2 - 0.08]) post(b, x, z, 0.36, WOOD2, 0.05); box(b, WOOD, [w, 0.08, d], [0, Y0 + 0.4, 0]); box(b, cloth, [w * 0.7, 0.02, d + 0.04], [0, Y0 + 0.45, 0]); };
M.banquet_table = (b) => { table(b, 1.5, 0.7, 0xc8402e); drumstick(b, [-0.5, Y0 + 0.6, 0.1]); b.p('sph', 0xc8883a, [0.24, 0.13, 0.17], [0, Y0 + 0.55, -0.05]); chaliceMini(b, 0.38, 0.16); chaliceMini(b, 0.55, -0.16); ball(b, 0xd0222a, 0.09, [0.25, Y0 + 0.55, -0.2]); ball(b, VENOM, 0.08, [-0.28, Y0 + 0.54, -0.18]); candle(b, 0, 0.22, Y0 + 0.46); };
const chaliceMini = (b, x, z) => { b.p('cyl', GOLD, [0.04, 0.12, 0.04], [x, Y0 + 0.52, z]); b.p('tcone', GOLD, [0.09, 0.1, 0.09], [x, Y0 + 0.63, z], { rx: Math.PI }); };
M.grand_feast = (b) => { table(b, 1.5, 1.2, GOLD); b.p('cyl', 0xffe27a, [0.55, 0.04, 0.45], [0, Y0 + 0.48, 0]); b.p('sph', 0xa8581e, [0.42, 0.25, 0.28], [0, Y0 + 0.7, 0]); ball(b, 0x8a421a, 0.17, [0.42, Y0 + 0.72, 0]); ball(b, 0xd0222a, 0.07, [0.6, Y0 + 0.7, 0]); for (const d of [-1, 1]) { limb(b, BONE, [0.52, Y0 + 0.66, d * 0.08], [0.66, Y0 + 0.78, d * 0.16], 0.025, 'cone'); candle(b, -0.55, d * 0.42, Y0 + 0.46); chaliceMini(b, 0.55, d * 0.42); drumstick(b, [-0.15, Y0 + 0.6, d * 0.45]); } gem(b, 0xff3355, [0, Y0 + 1.25, 0], 0.12, GF); };

// ---- things the king's ground grows
M.fortune_coin = (b) => { b.p('cyl', 0x5a4218, [0.36, 0.08, 0.36], [0, Y0 + 0.05, 0]); b.p('cyl', GOLD, [0.34, 0.09, 0.34], [0, Y0 + 0.55, 0], { rz: Math.PI / 2, glow: true, float: true }); for (const d of [-1, 1]) ring(4, (c, s) => ball(b, 0x3aa83a, 0.08, [d * 0.06, Y0 + 0.55 + c * 0.1, s * 0.1], { float: true }), 0.78); };
M.tombstone = (b) => { b.p('sph', 0x3e3040, [0.56, 0.14, 0.5], [0.1, Y0 + 0.05, 0]); box(b, STONE, [0.18, 0.62, 0.56], [-0.18, Y0 + 0.36, 0], { rz: 0.08 }); b.p('cyl', STONE, [0.28, 0.18, 0.28], [-0.205, Y0 + 0.66, 0], { rz: Math.PI / 2 + 0.08 }); skull(b, [-0.1, Y0 + 0.52, 0], 0.1); box(b, DARK, [0.04, 0.05, 0.3], [-0.075, Y0 + 0.28, 0]); bone(b, [0.25, Y0 + 0.12, -0.25], [0.45, Y0 + 0.12, 0.05], 0.035); ball(b, SOUL, 0.06, [0.15, Y0 + 0.4, 0.3], GF); };
M.skeleton = (b) => { for (const d of [-1, 1]) { bone(b, [0, Y0 + 0.04, d * 0.13], [0, Y0 + 0.32, d * 0.08], 0.035); bone(b, [0, Y0 + 0.6, d * 0.17], [0.2, Y0 + 0.4, d * 0.25], 0.03); } bone(b, [0, Y0 + 0.32, 0], [0, Y0 + 0.65, 0], 0.035); for (const y of [0.45, 0.55]) box(b, BONE, [0.14, 0.045, 0.28], [0.02, Y0 + y, 0]); skull(b, [0.02, Y0 + 0.82, 0], 0.15); sword(b, [0.22, Y0 + 0.4, 0.25], 0.4, 0x9a8a72); };

M.relic_golden_fork = relic((b) => { post(b, 0, 0, 0.9, GOLD, 0.06); box(b, GOLD, [0.08, 0.1, 0.42], [0, Y0 + 0.98, 0]); for (const d of [-0.17, 0, 0.17]) { box(b, 0xfff0a0, [0.06, 0.34, 0.06], [0, Y0 + 1.18, d]); b.p('cone', 0xfff0a0, [0.045, 0.14, 0.045], [0, Y0 + 1.42, d], G); } gem(b, 0xff3355, [0.08, Y0 + 0.98, 0], 0.08, G); });
M.relic_bottomless_plate = relic((b) => { b.p('cyl', 0xf4efe4, [0.46, 0.07, 0.46], [0, Y0 + 0.45, 0], { float: true }); b.p('tor', GOLD, [0.44, 0.4, 0.44], [0, Y0 + 0.5, 0], { float: true }); b.p('sph', 0x7a3a14, [0.26, 0.08, 0.26], [0, Y0 + 0.52, 0], { float: true }); drumstick(b, [-0.1, Y0 + 0.75, 0]); ring(5, (c, s, i) => ball(b, i % 2 ? 0xd0222a : VENOM, 0.07, [c * 0.4, Y0 + 0.9 + (i % 2) * 0.15, s * 0.4], GF)); });

// ------------------------------------------------------------------ register
/** Tier 4+ pieces get a glowing ring in their rarity colour. Also records each model's real height for health bars. */
for (const [id, fn] of Object.entries(M)) {
  PIECE_MODELS[id] = (b, def) => {
    const before = b.acc.map((l) => l.length);
    fn(b, def);
    let top = 0.8;
    b.acc.forEach((list, k) => { for (let i = before[k]; i < list.length; i++) { list[i].computeBoundingBox(); top = Math.max(top, list[i].boundingBox.max.y); } });
    PIECE_TOP[id] = top + 0.08;
    const tier = def.tier || 1;
    if (tier >= 4) b.p('tor', TIER_COL[Math.min(5, tier)], [0.9, 0.9, 0.9], [0, 0.17, 0], G);
  };
}
export const ROLE_MODEL_IDS = Object.keys(M);
