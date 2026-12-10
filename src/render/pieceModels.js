// Distinct silhouettes for the base pieces plus tag-driven decorations for combined pieces.
import { PIECE_MODELS, PIECE_TOP, genericPiece, tint, TIER_COL } from './models.js?v=f21b113';

const V = (def) => def.vis || {};
const Y0 = 0.12;

/** Decorations driven by tags/tier so every combined piece reads differently from its parts. */
function decorate(b, def) {
  const v = V(def), h = v.h ?? 1, r = v.r ?? 0.4, tags = def.tags || [], tier = def.tier || 1, hero = def.kind === 'hero';
  const top = Y0 + h * (hero ? 1.0 : 0.9);
  if (tags.includes('fire')) { for (const s of [-1, 1]) b.p('cone', 0xff7a1a, [0.1, 0.34, 0.1], [-r * 0.55, top - 0.1, s * r * 0.7], { glow: true }); b.p('cone', 0xffd34d, [0.06, 0.22, 0.06], [-r * 0.55, top - 0.05, 0], { glow: true }); }
  if (tags.includes('frost')) for (const s of [-1, 1]) { b.p('oct', 0xbfeaff, [0.09, 0.3, 0.09], [-r * 0.6, top - 0.2, s * r * 0.8], { rz: 0.3 * s }); b.p('oct', 0x8fd0ff, [0.07, 0.2, 0.07], [-r * 0.2, top - 0.35, s * r * 1.0], { rz: -0.4 * s }); }
  if (tags.includes('lightning')) { b.p('box', 0xfff27a, [0.07, 0.34, 0.07], [-r * 0.7, top, r * 0.3], { glow: true, rz: 0.4 }); b.p('box', 0xfff27a, [0.07, 0.3, 0.07], [-r * 0.7 + 0.08, top - 0.2, r * 0.3], { glow: true, rz: -0.4 }); b.p('oct', 0xfff27a, [0.1, 0.14, 0.1], [-r * 0.7, top + 0.25, -r * 0.3], { glow: true, float: true }); }
  if (tags.includes('holy')) b.p('tor', 0xfff0a0, [0.26, 0.26, 0.26], [0, top + 0.22, 0], { glow: true, float: true });
  if (tags.includes('thorns')) for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3; b.p('cone', 0x4aa83a, [0.07, 0.3, 0.07], [Math.cos(a) * r * 1.05, Y0 + h * 0.45, Math.sin(a) * r * 1.05], { rz: -Math.cos(a) * 0.9, rx: Math.sin(a) * 0.9 }); }
  if (tags.includes('explosive')) { b.p('sph', 0x2a2a2a, [0.17, 0.17, 0.17], [-r * 0.8, Y0 + 0.2, r * 0.5]); b.p('sph', 0xff8a1a, [0.05, 0.05, 0.05], [-r * 0.8, Y0 + 0.4, r * 0.5], { glow: true }); b.p('sph', 0x2a2a2a, [0.14, 0.14, 0.14], [-r * 0.9, Y0 + 0.17, -r * 0.4]); b.p('sph', 0xff8a1a, [0.05, 0.05, 0.05], [-r * 0.9, Y0 + 0.34, -r * 0.4], { glow: true }); }
  if (tags.includes('gold')) for (let i = 0; i < 3; i++) b.p('cyl', 0xffd34d, [0.1, 0.03, 0.1], [-r * 0.5 + i * 0.06, Y0 + 0.04 + i * 0.03, r * 0.9 - i * 0.05]);
  if (tags.includes('tank')) { b.p('sph', 0x9aa4b0, [0.3, 0.22, 0.3], [0, top - 0.25, -r * 0.95]); b.p('sph', 0x9aa4b0, [0.3, 0.22, 0.3], [0, top - 0.25, r * 0.95]); }
  if (tags.includes('siege')) for (const s of [-1, 1]) b.p('cyl', 0x5a4030, [0.22, 0.05, 0.22], [-0.1, Y0 + 0.22, s * r * 1.1], { rx: Math.PI / 2 });
  if (tags.includes('life')) b.p('oct', 0xff5a80, [0.1, 0.14, 0.1], [0, top + 0.28, 0], { glow: true, float: true });
  if (tags.includes('ward') && tier >= 2) b.p('tor', 0x6ab0ff, [r * 1.4, r * 1.4, r * 1.4], [0, Y0 + 0.2, 0], { glow: true });
  if (tier >= 3 && hero) { b.p('box', tint(V(def).accent ?? 0xffffff, 0.9), [0.05, h * 0.65, r * 1.3], [-r * 0.55, Y0 + h * 0.55, 0], { rz: 0.12 }); } // cape / back banner
  if (tier >= 4) { for (let i = 0; i < 5; i++) { const a = i * 1.2566; b.p('cone', TIER_COL[Math.min(5, tier)], [0.05, 0.2, 0.05], [Math.cos(a) * 0.3, top + 0.2, Math.sin(a) * 0.3], { glow: true }); } b.p('tor', TIER_COL[Math.min(5, tier)], [0.95, 0.95, 0.95], [0, 0.22, 0], { glow: true }); }
}

const wrap = (fn) => (b, def) => { fn(b, def); };
const withDecor = (fn) => (b, def) => { (fn || genericPiece)(b, def); if ((def.tier || 1) >= 2) decorate(b, def); };

// ---- hero base extras
PIECE_MODELS.knight = (b, def) => {
  genericPiece(b, def); const v = V(def), top = Y0 + v.h;
  b.p('tcone', 0xb8c0cc, [0.22, 0.2, 0.22], [0, top - 0.02, 0]); b.p('box', 0xdd3344, [0.4, 0.1, 0.06], [-0.1, top + 0.17, 0], { rz: 0.3 });
  b.p('box', 0x778899, [0.08, 0.55, 0.44], [0.4, Y0 + v.h * 0.5, -0.4]); b.p('box', 0xdd3344, [0.09, 0.3, 0.1], [0.43, Y0 + v.h * 0.5, -0.4]);
};
PIECE_MODELS.archer = (b, def) => { genericPiece(b, def); const v = V(def), top = Y0 + v.h; b.p('cone', 0x2a7a50, [0.25, 0.28, 0.25], [-0.05, top + 0.02, 0], { rz: 0.15 }); b.p('box', 0xffcc33, [0.05, 0.12, 0.05], [-0.18, top - 0.1, 0.12]); };
PIECE_MODELS.mage = (b, def) => { genericPiece(b, def); b.p('sph', 0xcc99ff, [0.06, 0.06, 0.06], [0, Y0 + 0.9, -0.3], { glow: true, float: true }); };
PIECE_MODELS.cleric = (b, def) => { genericPiece(b, def); const top = Y0 + V(def).h; b.p('cone', 0xfff4c0, [0.2, 0.3, 0.2], [0, top, 0]); b.p('box', 0xffdd66, [0.18, 0.04, 0.04], [0.02, top + 0.02, 0], { glow: true }); };
PIECE_MODELS.lancer = (b, def) => { genericPiece(b, def); b.p('box', 0xddd0a0, [0.12, 0.3, 0.12], [0, Y0 + V(def).h + 0.05, 0]); };
PIECE_MODELS.rogue = (b, def) => { genericPiece(b, def); const v = V(def); b.p('box', 0x222233, [0.05, 0.1, 0.34], [0.2, Y0 + v.h * 0.84, 0]); b.p('box', 0xff5566, [0.5, 0.05, 0.1], [-0.35, Y0 + v.h * 0.7, 0], { rz: 0.2 }); };

// ---- item bases
PIECE_MODELS.barricade = (b, def) => {
  const c = V(def).color;
  for (let i = -2; i <= 2; i++) b.p('box', i % 2 ? tint(c, 0.85) : c, [0.2, 0.7, 0.16], [0, Y0 + 0.35, i * 0.28], { rx: 0, rz: i * 0.04 });
  b.p('box', 0x6a4a2a, [0.1, 0.1, 1.5], [0.12, Y0 + 0.28, 0]); b.p('box', 0x6a4a2a, [0.1, 0.1, 1.5], [0.12, Y0 + 0.55, 0]);
  for (let i = -2; i <= 2; i++) b.p('cone', tint(c, 1.1), [0.1, 0.2, 0.1], [0, Y0 + 0.8, i * 0.28]);
};
PIECE_MODELS.thorn_bush = (b, def) => {
  b.p('sph', 0x2f7a30, [0.55, 0.4, 0.55], [0, Y0 + 0.35, 0]); b.p('sph', 0x3a8a3a, [0.35, 0.3, 0.4], [0.1, Y0 + 0.65, 0.1]);
  for (let i = 0; i < 8; i++) { const a = i * 0.785; b.p('cone', 0xcfe28a, [0.05, 0.25, 0.05], [Math.cos(a) * 0.5, Y0 + 0.4 + (i % 2) * 0.2, Math.sin(a) * 0.5], { rz: -Math.cos(a) * 1.2, rx: Math.sin(a) * 1.2 }); }
  b.p('sph', 0xff6688, [0.07, 0.07, 0.07], [0.2, Y0 + 0.8, -0.2], { glow: true });
};
PIECE_MODELS.spike_trap = (b, def) => {
  b.p('box', 0x4a4440, [1.0, 0.07, 1.0], [0, Y0 + 0.04, 0], { ry: 0.3 });
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) b.p('cone', 0xbfc4cc, [0.08, 0.3, 0.08], [i * 0.3, Y0 + 0.2, j * 0.3]);
  b.p('cone', 0xdd4444, [0.06, 0.2, 0.06], [0, Y0 + 0.4, 0], { glow: true });
};
PIECE_MODELS.mine = (b, def) => {
  b.p('cyl', 0x3a3a3a, [0.42, 0.14, 0.42], [0, Y0 + 0.1, 0]); b.p('sph', 0x2c2c2c, [0.3, 0.12, 0.3], [0, Y0 + 0.2, 0]);
  b.p('sph', 0xff3322, [0.07, 0.07, 0.07], [0, Y0 + 0.33, 0], { glow: true });
  for (let i = 0; i < 4; i++) { const a = i * 1.5708; b.p('cone', 0x666666, [0.05, 0.12, 0.05], [Math.cos(a) * 0.33, Y0 + 0.2, Math.sin(a) * 0.33], { rz: -Math.cos(a) * 1.3, rx: Math.sin(a) * 1.3 }); }
};
PIECE_MODELS.whetstone = (b, def) => {
  b.p('box', 0x6a6a78, [0.5, 0.2, 0.9], [0, Y0 + 0.1, 0]); b.p('box', 0x9aa0b0, [0.34, 0.1, 0.8], [0, Y0 + 0.25, 0], { rz: 0.1 });
  b.p('box', 0xdde2ea, [0.07, 0.04, 0.6], [0.05, Y0 + 0.4, 0], { glow: true, rz: 0.3 });
  b.p('oct', 0xffffff, [0.06, 0.1, 0.06], [-0.1, Y0 + 0.5, 0.2], { glow: true, float: true });
};
PIECE_MODELS.banner = (b, def) => {
  b.p('cyl', 0x5a4030, [0.05, 1.5, 0.05], [0, Y0 + 0.75, 0]); b.p('sph', 0xffdd44, [0.1, 0.1, 0.1], [0, Y0 + 1.55, 0]);
  b.p('box', 0xcc3333, [0.04, 0.55, 0.8], [0, Y0 + 1.15, 0.45]); b.p('prism', 0xcc3333, [0.2, 0.04, 0.2], [0, Y0 + 0.8, 0.85], { rx: Math.PI / 2, rz: 0 });
  b.p('sph', 0xffdd44, [0.12, 0.12, 0.12], [0.03, Y0 + 1.15, 0.45], { glow: true });
};
PIECE_MODELS.lens = (b, def) => {
  b.p('box', 0x5a4a38, [0.3, 0.1, 0.6], [0, Y0 + 0.05, 0]); b.p('box', 0x5a4a38, [0.1, 0.7, 0.1], [0, Y0 + 0.4, 0]);
  b.p('tor', 0xddc060, [0.38, 0.38, 0.38], [0.15, Y0 + 0.85, 0], { rz: Math.PI / 2, rx: 0 });
  b.p('sph', 0x88ddee, [0.06, 0.32, 0.32], [0.15, Y0 + 0.85, 0], { glow: true });
};
PIECE_MODELS.fire_oil = (b, def) => {
  b.p('cyl', 0x5a3a22, [0.34, 0.55, 0.34], [0, Y0 + 0.28, 0]); b.p('tor', 0x2a2a2a, [0.35, 0.35, 0.35], [0, Y0 + 0.18, 0]); b.p('tor', 0x2a2a2a, [0.35, 0.35, 0.35], [0, Y0 + 0.42, 0]);
  b.p('cyl', 0xff7a1a, [0.28, 0.03, 0.28], [0, Y0 + 0.57, 0], { glow: true }); b.p('cone', 0xff9a2a, [0.12, 0.34, 0.12], [0, Y0 + 0.78, 0], { glow: true }); b.p('cone', 0xffe070, [0.06, 0.2, 0.06], [0, Y0 + 0.74, 0], { glow: true });
  b.p('cyl', 0x1a1008, [0.7, 0.02, 0.7], [0.05, Y0 + 0.02, 0.15]);
};
PIECE_MODELS.frost_rune = (b, def) => {
  b.p('hex', 0x5a6a80, [0.65, 0.1, 0.65], [0, Y0 + 0.07, 0]); b.p('tor', 0x99ddff, [0.5, 0.5, 0.5], [0, Y0 + 0.14, 0], { glow: true });
  b.p('oct', 0xcff4ff, [0.12, 0.45, 0.12], [0, Y0 + 0.4, 0], { glow: true, float: true });
  for (let i = 0; i < 3; i++) { const a = i * 2.094; b.p('oct', 0xbfeaff, [0.07, 0.24, 0.07], [Math.cos(a) * 0.4, Y0 + 0.28, Math.sin(a) * 0.4], { rz: -Math.cos(a) * 0.4, rx: Math.sin(a) * 0.4 }); }
};
PIECE_MODELS.magic_orb = (b, def) => {
  b.p('cyl', 0x3a3448, [0.32, 0.22, 0.32], [0, Y0 + 0.11, 0]); b.p('sph', 0x4488ff, [0.34, 0.34, 0.34], [0, Y0 + 0.65, 0], { glow: true, float: true }); b.p('tor', 0xaaccff, [0.5, 0.5, 0.5], [0, Y0 + 0.65, 0], { glow: true, float: true, rz: 0.5 });
};
PIECE_MODELS.iron_charm = (b, def) => {
  b.p('cyl', 0x556677, [0.4, 0.16, 0.4], [0, Y0 + 0.1, 0]); b.p('tor', 0xbbccdd, [0.34, 0.34, 0.34], [0, Y0 + 0.55, 0], { rx: Math.PI / 2, rz: 0 });
  b.p('sph', 0x2a6ac0, [0.12, 0.12, 0.12], [0, Y0 + 0.55, 0.0], { glow: true, float: true });
  b.p('box', 0x8a95a5, [0.07, 0.4, 0.07], [0, Y0 + 0.3, 0]);
};
PIECE_MODELS.heart_crystal = (b, def) => {
  b.p('cone', 0x4a2a3a, [0.4, 0.14, 0.4], [0, Y0 + 0.07, 0]);
  b.p('oct', 0xdd3366, [0.3, 0.55, 0.3], [0, Y0 + 0.75, 0], { glow: true, float: true }); b.p('oct', 0xff99bb, [0.14, 0.28, 0.14], [0, Y0 + 0.75, 0], { glow: true, float: true });
  for (let i = 0; i < 3; i++) { const a = i * 2.094; b.p('oct', 0xbb2255, [0.08, 0.28, 0.08], [Math.cos(a) * 0.35, Y0 + 0.2, Math.sin(a) * 0.35], { rz: -Math.cos(a) * 0.4, rx: Math.sin(a) * 0.4 }); }
};
PIECE_MODELS.lightning_rod = (b, def) => {
  b.p('cyl', 0x4a4432, [0.22, 0.18, 0.22], [0, Y0 + 0.09, 0]); b.p('cone', 0xccaa33, [0.08, 1.5, 0.08], [0, Y0 + 0.9, 0]); b.p('cyl', 0x887722, [0.12, 0.04, 0.12], [0, Y0 + 0.5, 0]); b.p('cyl', 0x887722, [0.1, 0.04, 0.1], [0, Y0 + 0.8, 0]);
  b.p('sph', 0xfff27a, [0.09, 0.09, 0.09], [0, Y0 + 1.68, 0], { glow: true, float: true }); b.p('tor', 0xfff27a, [0.22, 0.22, 0.22], [0, Y0 + 1.3, 0], { glow: true, float: true });
};
PIECE_MODELS.bell = (b, def) => {
  b.p('box', 0x5a4030, [0.1, 0.9, 0.1], [0, Y0 + 0.45, -0.36]); b.p('box', 0x5a4030, [0.1, 0.9, 0.1], [0, Y0 + 0.45, 0.36]); b.p('box', 0x5a4030, [0.1, 0.1, 0.9], [0, Y0 + 0.9, 0]);
  b.p('tcone', 0xddaa33, [0.3, 0.45, 0.3], [0, Y0 + 0.62, 0], { float: true }); b.p('sph', 0xfff0aa, [0.07, 0.07, 0.07], [0, Y0 + 0.36, 0], { glow: true, float: true });
};
PIECE_MODELS.coin_pot = (b, def) => {
  b.p('sph', 0x8a4a22, [0.38, 0.4, 0.38], [0, Y0 + 0.36, 0]); b.p('cyl', 0x6a3a1a, [0.28, 0.1, 0.28], [0, Y0 + 0.7, 0]);
  for (let i = 0; i < 4; i++) b.p('cyl', 0xffd34d, [0.15, 0.03, 0.15], [-0.05 + (i % 2) * 0.1, Y0 + 0.78 + i * 0.03, 0.03 * i], { rx: 0.3 });
  b.p('cyl', 0xffee77, [0.14, 0.02, 0.14], [0, Y0 + 1.0, 0], { glow: true, float: true, rx: Math.PI / 2 });
};


// ---- thornwall: tall gnarled tree-warden. Faces +x; long axis (roots) runs along local x, which is the line of its 2-hex footprint.
PIECE_TOP.thornwall = 2.3;
/** One tapered root segment from point P going out at horizontal angle phi and elevation e (radians), length L, base radius rad. */
function rootSeg(b, col, P, phi, e, L, rad) {
  const ce = Math.cos(e), d = [Math.cos(phi) * ce, Math.sin(e), Math.sin(phi) * ce];
  b.p('cone', col, [rad, L, rad], [P[0] + d[0] * L / 2, P[1] + d[1] * L / 2, P[2] + d[2] * L / 2], { ry: -phi, rz: -(Math.PI / 2 - e) });
  return [P[0] + d[0] * L, P[1] + d[1] * L, P[2] + d[2] * L];
}
PIECE_MODELS.thornwall = (b, def) => {
  const bark = 0x5a3e26, dark = 0x3a2616, light = 0x7a5634, leaf = 0x1f5a2a, leaf2 = 0x2f7a30, eye = 0xd8ff3a;
  // roots: along +/-x (long), plus shorter splayed ones; rise and then grip down like toes
  const roots = [[0.28, 1.5], [-0.28, 1.5], [Math.PI - 0.28, 1.5], [Math.PI + 0.28, 1.5], [1.15, 0.9], [-1.15, 0.9], [Math.PI - 1.15, 0.9], [Math.PI + 1.15, 0.9]];
  roots.forEach(([phi, L], i) => {
    const c = i % 2 ? dark : bark, start = [Math.cos(phi) * 0.18, Y0 + 0.3, Math.sin(phi) * 0.18];
    const mid = rootSeg(b, c, start, phi, 0.38, L * 0.5, 0.26);
    const end = rootSeg(b, tint(c, 1.15), mid, phi + (i % 2 ? 0.12 : -0.12), -0.42, L * 0.55, 0.17);
    b.p('cone', light, [0.05, 0.16, 0.05], [end[0], end[1] + 0.02, end[2]], { ry: -phi, rz: -(Math.PI / 2 + 0.6) }); // claw tip
    rootSeg(b, dark, [Math.cos(phi) * 0.2, Y0 + 0.22, Math.sin(phi) * 0.2], phi, 0.05, L * 0.4, 0.3); // thick buttress hugging the ground
  });
  // trunk: wide flared base, ridged
  b.p('tcone', bark, [0.5, 0.5, 0.5], [0, Y0 + 0.25, 0]);
  b.p('tcone', bark, [0.42, 1.5, 0.42], [0, Y0 + 0.9, 0]);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.2, rr = 0.36 - (i % 2) * 0.04; b.p('box', i % 2 ? dark : light, [0.07, 1.3 - (i % 3) * 0.15, 0.09], [Math.cos(a) * rr, Y0 + 0.82 + (i % 3) * 0.05, Math.sin(a) * rr], { ry: -a, rz: 0.05 }); }
  b.p('tcone', tint(bark, 0.8), [0.3, 0.3, 0.3], [0, Y0 + 1.7, 0]); // neck knot below the crown
  // face on +x: brow, glowing eyes, mouth hollow
  b.p('box', dark, [0.1, 0.07, 0.4], [0.27, Y0 + 1.33, 0], { rz: -0.15 });
  for (const s of [-1, 1]) b.p('box', eye, [0.05, 0.07, 0.1], [0.3, Y0 + 1.26, s * 0.13], { glow: true });
  b.p('box', 0x1a0e06, [0.06, 0.07, 0.2], [0.31, Y0 + 1.06, 0]);
  // thorny branch arms
  for (const s of [-1, 1]) {
    const e = 0.45, rx = s * (Math.PI / 2 - e), L = 1.05, cy = Y0 + 1.15 + Math.sin(e) * L / 2, cz = s * (0.2 + Math.cos(e) * L / 2);
    b.p('cone', bark, [0.1, L, 0.1], [0.05, cy, cz], { rx }); // base wide, apex pointing outward and up
    for (let k = 0; k < 4; k++) { const t = 0.3 + k * 0.17, px = (k % 2 ? 0.12 : -0.02), py = Y0 + 1.15 + Math.sin(e) * L * t + 0.06, pz = s * (0.2 + Math.cos(e) * L * t); b.p('cone', 0xcfe28a, [0.04, 0.22, 0.04], [px, py + 0.08, pz], { rz: k % 2 ? -0.7 : 0.7, rx: s * -0.3 }); }
    b.p('sph', leaf2, [0.2, 0.15, 0.2], [0.05, Y0 + 1.15 + Math.sin(e) * L + 0.05, s * (0.2 + Math.cos(e) * L)]); // leaf tuft at the tip
    const e2 = 0.9, L2 = 0.5, bx = [0.05, Y0 + 1.15 + Math.sin(e) * L * 0.6, s * (0.2 + Math.cos(e) * L * 0.6)];
    b.p('cone', dark, [0.06, L2, 0.06], [bx[0] + 0.12, bx[1] + L2 / 2 * Math.sin(e2) + 0.02, bx[2] + s * L2 / 2 * Math.cos(e2) * 0.3], { rz: -0.6, rx: s * -0.2 }); // twig
  }
  // leafy crown (tops out ~2.0 + above ground)
  b.p('sph', leaf, [0.7, 0.42, 0.7], [0, Y0 + 1.85, 0]);
  for (const [x, y, z, r, c] of [[-0.35, 1.75, 0.3, 0.38, leaf2], [-0.3, 1.8, -0.35, 0.36, leaf2], [0.3, 1.7, -0.3, 0.32, leaf], [0.32, 1.72, 0.32, 0.32, leaf2], [0, 2.05, 0, 0.4, leaf], [-0.1, 2.12, 0.15, 0.24, 0x3f9a3a]]) b.p('sph', c, [r, r * 0.75, r], [x, Y0 + y, z]);
  for (let i = 0; i < 5; i++) { const a = i * 1.2566 + 0.4; b.p('cone', 0xcfe28a, [0.05, 0.26, 0.05], [Math.cos(a) * 0.62, Y0 + 1.6, Math.sin(a) * 0.62], { rz: -Math.cos(a) * 1.0, rx: Math.sin(a) * 1.0 }); }
  b.p('sph', eye, [0.05, 0.05, 0.05], [-0.2, Y0 + 2.0, 0.45], { glow: true, float: true }); b.p('sph', eye, [0.04, 0.04, 0.04], [0.15, Y0 + 2.15, -0.4], { glow: true, float: true }); // drifting spores
};

// combined pieces: fall back to generic by kind + decorations (tags/tier); a few get their own special touches
const SPECIAL = {
  dragonbow: (b) => { b.p('cone', 0xcc3322, [0.1, 0.4, 0.1], [0, Y0 + 1.6, -0.2], { rz: 0.3 }); b.p('cone', 0xcc3322, [0.1, 0.4, 0.1], [0, Y0 + 1.6, 0.2], { rz: 0.3 }); },
  tempest: (b) => { b.p('tor', 0xbbf0ff, [0.5, 0.5, 0.5], [0, Y0 + 1.4, 0], { glow: true, float: true }); },
  steam_vent: (b) => { b.p('sph', 0xe8eef5, [0.2, 0.2, 0.2], [0, Y0 + 0.8, 0], { glow: true, float: true }); b.p('sph', 0xe8eef5, [0.14, 0.14, 0.14], [0.2, Y0 + 1.1, 0.1], { glow: true, float: true }); },
  forge: (b) => { b.p('box', 0x3a2a22, [0.3, 0.7, 0.3], [-0.3, Y0 + 1.0, 0]); b.p('box', 0xff7722, [0.5, 0.12, 0.5], [0.0, Y0 + 0.83, 0], { glow: true }); b.p('box', 0x6a6a72, [0.3, 0.14, 0.5], [0.3, Y0 + 0.88, 0]); },
  chrono_mage: (b) => { b.p('tor', 0x99ffee, [0.6, 0.6, 0.6], [0, Y0 + 1.1, 0], { glow: true, float: true, rz: 0.4 }); b.p('oct', 0x99ffee, [0.14, 0.22, 0.14], [0, Y0 + 1.1, 0], { glow: true, float: true }); },
  archangel: (b) => { for (const s of [-1, 1]) b.p('box', 0xfff8cc, [0.05, 0.9, 0.5], [-0.3, Y0 + 1.3, s * 0.55], { rx: s * 0.5, rz: 0.2, glow: true }); },
  phoenix_bow: (b) => { for (const s of [-1, 1]) b.p('box', 0xff8833, [0.05, 0.7, 0.5], [-0.3, Y0 + 1.3, s * 0.55], { rx: s * 0.5, rz: 0.2, glow: true }); },
  storm_pit: (b) => { b.p('tor', 0xfff27a, [0.9, 0.9, 0.9], [0, Y0 + 0.2, 0], { glow: true }); b.p('tor', 0x99aaff, [0.55, 0.55, 0.55], [0, Y0 + 0.5, 0], { glow: true, float: true }); },
  sanctuary: (b) => { for (const s of [-1, 1]) b.p('box', 0xeef4ff, [0.08, 0.9, 0.08], [0.0, Y0 + 0.45, s * 0.4]); b.p('pyr', 0xffdd66, [0.5, 0.35, 0.5], [0, Y0 + 1.3, 0]); },
  juggernaut: (b) => { b.p('box', 0x555566, [0.9, 0.5, 1.4], [0, Y0 + 0.9, 0]); },
  razor_gate: (b) => { for (let i = -2; i <= 2; i++) b.p('cone', 0xdd3344, [0.07, 0.3, 0.07], [0, Y0 + 1.25, i * 0.3]); },
  iron_gate: (b) => { b.p('box', 0xaabbcc, [0.3, 0.5, 0.2], [0, Y0 + 1.1, 0]); },
  spike_wall: (b) => { for (let i = -2; i <= 2; i++) b.p('cone', 0xdd4444, [0.07, 0.3, 0.07], [0.25, Y0 + 0.7, i * 0.3], { rz: -1.2 }); },
};
// Heroes & items that already have a specific builder keep it; otherwise generic + decor + special.
export function installCombined(pieces) {
  for (const id in pieces) {
    if (PIECE_MODELS[id]) continue;
    const sp = SPECIAL[id];
    PIECE_MODELS[id] = (b, def) => { genericPiece(b, def); if (sp) sp(b, def); decorate(b, def); };
  }
}
