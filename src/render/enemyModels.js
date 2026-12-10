// Rigged low-poly enemy models. Every enemy type is ONE solid + ONE glow geometry (drawn instanced), and the
// limbs are animated in the vertex shader: each vertex knows which part it belongs to, that part's pivot and
// how far it moves. Per instance we only send four numbers: aAnim = (walk phase, walk amount, attack, cast).
//   attack: 0 at rest, +1 fully wound up, -1 at the moment of impact.
//   cast:   0..1 for special actions (rally, summon, slam windup, fuse about to blow).
// Models face +x, Y is up. +z is the weapon hand.
import * as THREE from 'three';

// ------------------------------------------------------------------ shader rig
export const RIG_TIME = { value: 0 };

const DECL = /* glsl */`
attribute vec4 aPivot;
attribute vec4 aMove;
attribute vec4 aAnim;
uniform float uTime;
vec3 rigMove(vec3 v) {
  float kind = aPivot.w;
  if (kind < 0.5) return v;
  vec3 q = v - aPivot.xyz;
  float ph = aAnim.x, walk = aAnim.y, up = max(aAnim.z, 0.0), down = max(-aAnim.z, 0.0), act = aAnim.w;
  if (kind < 1.5) { // swing (about z): walk, wind-up, strike, cast angles
    float a = sin(ph) * aMove.x * walk + up * aMove.y + down * aMove.z + act * aMove.w;
    float c = cos(a), s = sin(a);
    q.xy = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
  } else if (kind < 2.5) { // wing (about x): sign of aMove.x is the side
    float side = sign(aMove.x);
    float a = -side * (sin(ph) * abs(aMove.x) + aMove.y + up * aMove.z + act * aMove.w);
    float c = cos(a), s = sin(a);
    q.yz = vec2(c * q.y - s * q.z, s * q.y + c * q.z);
  } else if (kind < 3.5) { // slide: walk bob, pull back, thrust forward, cast lift
    q.x += down * aMove.z - up * aMove.y;
    q.y += abs(sin(ph)) * aMove.x * walk + act * aMove.w;
  } else if (kind < 4.5) { // orbit (about y): spin speed, bob, cast spread, cast lift
    float a = uTime * aMove.x + ph * 0.15;
    float c = cos(a), s = sin(a);
    q.xz = vec2(c * q.x - s * q.z, s * q.x + c * q.z) * (1.0 + act * aMove.z);
    q.y += sin(uTime * 3.0 + ph) * aMove.y + act * aMove.w;
  } else if (kind < 5.5) { // pulse (scale): amount, speed, wind-up swell, cast swell
    q *= 1.0 + sin(uTime * aMove.y + ph) * aMove.x + up * aMove.z + act * aMove.w * (1.0 + 0.25 * sin(uTime * 26.0));
  } else { // sway (about y): amount, speed, phase
    float a = sin(uTime * aMove.y + ph * 0.5 + aMove.z) * aMove.x;
    float c = cos(a), s = sin(a);
    q.xz = vec2(c * q.x - s * q.z, s * q.x + c * q.z);
  }
  return aPivot.xyz + q;
}
`;
/** Teach a shader to pose the rig. */
export function rigShader(sh) {
  sh.uniforms.uTime = RIG_TIME;
  sh.vertexShader = DECL + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed = rigMove(transformed);');
}
function rigged(mat, key) {
  mat.onBeforeCompile = rigShader;
  mat.customProgramCacheKey = () => key;
  return mat;
}
export const MAT_ENEMY = rigged(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.75, metalness: 0.1 }), 'tok-enemy-solid');
export const MAT_ENEMY_GLOW = rigged(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), 'tok-enemy-glow');

// ------------------------------------------------------------------ geometry builder
const SH = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 7),
  tcone: new THREE.CylinderGeometry(0.65, 1, 1, 7),
  cone: new THREE.ConeGeometry(1, 1, 6),
  ball: new THREE.IcosahedronGeometry(1, 0),
  sph: new THREE.IcosahedronGeometry(1, 1),
  oct: new THREE.OctahedronGeometry(1, 0),
  pyr: new THREE.ConeGeometry(1, 1, 4).rotateY(Math.PI / 4),
  prism: new THREE.CylinderGeometry(1, 1, 1, 3),
  tor: new THREE.TorusGeometry(1, 0.17, 4, 12).rotateX(Math.PI / 2),
};
for (const k in SH) { const g = SH[k].index ? SH[k].toNonIndexed() : SH[k]; g.deleteAttribute('uv'); SH[k] = g; }

const UP = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const STATIC = { at: [0, 0, 0], k: 0, m: [0, 0, 0, 0] };

class Rig {
  constructor() { this.solid = []; this.glow = []; this.cur = STATIC; }
  /** Everything added inside fn moves with this part. */
  part(spec, fn) { const prev = this.cur; this.cur = spec; fn(); this.cur = prev; }
  p(shape, color, s, pos, o = {}) {
    const g = SH[shape].clone();
    _m.compose(_p.set(pos[0], pos[1], pos[2]), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0)), _s.set(s[0], s[1], s[2]));
    g.applyMatrix4(_m);
    (o.glow ? this.glow : this.solid).push({ g, color, glow: !!o.glow, spec: this.cur });
  }
  ball(c, r, pos, o) { this.p('ball', c, [r, r, r], pos, o); }
  box(c, s, pos, o) { this.p('box', c, s, pos, o); }
  /** A cylinder / cone / box running from point a to point c with radius r. */
  limb(color, a, c, r, shape = 'cyl', o = {}) {
    _d.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    const len = _d.length(); _q.setFromUnitVectors(UP, _d.normalize()); const e = new THREE.Euler().setFromQuaternion(_q);
    const k = shape === 'box' ? 2 * r : r;
    this.p(shape, color, [k, len, k], [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], { ...o, rx: e.x, ry: e.y, rz: e.z });
  }
  merge(list) {
    if (!list.length) return null;
    let n = 0; for (const x of list) n += x.g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), piv = new Float32Array(n * 4), mov = new Float32Array(n * 4);
    let o = 0;
    for (const { g, color, glow, spec } of list) {
      const c = g.attributes.position.count, pa = g.attributes.position;
      pos.set(pa.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
      _c.set(color);
      for (let i = 0; i < c; i++) {
        const f = glow ? 1 : 0.72 + 0.28 * Math.min(1, Math.max(0, pa.getY(i) / 1.3)), j = o + i;
        col[j * 3] = _c.r * f; col[j * 3 + 1] = _c.g * f; col[j * 3 + 2] = _c.b * f;
        piv[j * 4] = spec.at[0]; piv[j * 4 + 1] = spec.at[1]; piv[j * 4 + 2] = spec.at[2]; piv[j * 4 + 3] = spec.k;
        for (let m = 0; m < 4; m++) mov[j * 4 + m] = spec.m[m] || 0;
      }
      o += c; g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.setAttribute('aPivot', new THREE.BufferAttribute(piv, 4));
    out.setAttribute('aMove', new THREE.BufferAttribute(mov, 4));
    return out;
  }
}

// part specs. at = pivot.
const swing = (at, walk = 0, windup = 0, strike = 0, cast = 0) => ({ at, k: 1, m: [walk, windup, strike, cast] });
const wing = (at, side, amp, rest = 0, windup = 0, cast = 0) => ({ at, k: 2, m: [side * amp, rest, windup, cast] });
const slide = (bob = 0, back = 0, thrust = 0, lift = 0) => ({ at: [0, 0, 0], k: 3, m: [bob, back, thrust, lift] });
const orbit = (at, speed, bob = 0, spread = 0, lift = 0) => ({ at, k: 4, m: [speed, bob, spread, lift] });
const pulse = (at, amt, speed, windup = 0, cast = 0) => ({ at, k: 5, m: [amt, speed, windup, cast] });
const sway = (at, amt, speed, phase = 0) => ({ at, k: 6, m: [amt, speed, phase, 0] });

// ------------------------------------------------------------------ shared pieces
const STEEL = 0xb9c0cc, IRON = 0x565b66, DARK = 0x1d1a22, WOOD = 0x6e4a2a, WOOD2 = 0x46301a, BONE = 0xd9d0b4, ROPE = 0xb99a66,
  EYE = 0xff3a22, FIRE = 0xff7a1a, FIRE2 = 0xffd34d, BLOOD = 0x9a1a1a;
const G = { glow: true };

/** Two legs that swing from the hips in opposite phase. */
function legs(r, { hip, z, rad, col, boot, amp = 0.75, x = 0 }) {
  for (const s of [-1, 1]) r.part(swing([x, hip, s * z], s * amp), () => {
    r.limb(col, [x, hip + rad * 0.4, s * z], [x + 0.02, rad * 0.8, s * z * 1.1], rad);
    r.box(boot, [rad * 3.1, rad * 1.5, rad * 2.2], [x + rad * 0.8, rad * 0.75, s * z * 1.1]);
  });
}
/** Hostile glowing eyes on the front of a head. */
function eyes(r, x, y, gap, size = 0.032, col = EYE) { for (const s of [-1, 1]) r.box(col, [size, size * 0.8, size * 1.5], [x, y, s * gap], G); }
function skull(r, [x, y, z], s, eye) {
  r.p('sph', BONE, [s, s, s], [x, y, z]);
  r.box(BONE, [s * 0.9, s * 0.55, s * 1.1], [x + s * 0.3, y - s * 0.8, z]);
  for (const d of [-1, 1]) { r.ball(DARK, s * 0.3, [x + s * 0.8, y + s * 0.05, z + d * s * 0.38]); r.ball(eye, s * 0.16, [x + s * 1.04, y + s * 0.05, z + d * s * 0.38], G); }
}

// ------------------------------------------------------------------ the enemies
const MODELS = {
  /** Small goblin foot soldier: jagged cleaver, plank buckler, spiked cap. */
  raider(r) {
    const red = 0xaa3322, skin = 0x8a9a4a;
    legs(r, { hip: 0.3, z: 0.1, rad: 0.065, col: 0x4a2a20, boot: DARK, amp: 0.9 });
    r.p('tcone', red, [0.21, 0.32, 0.23], [0.02, 0.43, 0], { rz: -0.12 });
    r.box(0xffcc66, [0.34, 0.05, 0.38], [0.02, 0.33, 0]);
    r.p('sph', skin, [0.17, 0.15, 0.17], [0.08, 0.71, 0]);
    for (const s of [-1, 1]) r.limb(skin, [0.04, 0.73, s * 0.13], [-0.08, 0.84, s * 0.34], 0.055, 'cone');
    r.p('tcone', IRON, [0.17, 0.12, 0.17], [0.05, 0.84, 0]);
    r.p('cone', STEEL, [0.045, 0.16, 0.045], [0.04, 0.96, 0]);
    eyes(r, 0.23, 0.72, 0.065);
    r.part(swing([0.02, 0.55, 0.23], 0.15, 1.5, -0.95, 0), () => {
      r.limb(skin, [0.02, 0.55, 0.23], [0.2, 0.43, 0.32], 0.055);
      r.limb(WOOD2, [0.16, 0.4, 0.32], [0.27, 0.48, 0.32], 0.03);
      r.box(STEEL, [0.12, 0.4, 0.035], [0.38, 0.67, 0.32], { rz: -0.45 });
      r.p('cone', STEEL, [0.07, 0.13, 0.03], [0.49, 0.9, 0.32], { rz: -0.45 });
      r.box(BLOOD, [0.035, 0.3, 0.045], [0.43, 0.7, 0.32], { rz: -0.45 });
    });
    r.part(swing([0.02, 0.55, -0.23], -0.2, -0.3, 0.2, 0), () => {
      r.limb(skin, [0.02, 0.55, -0.23], [0.2, 0.46, -0.3], 0.055);
      r.p('cyl', WOOD, [0.17, 0.06, 0.17], [0.26, 0.47, -0.3], { rz: Math.PI / 2 });
      r.ball(STEEL, 0.05, [0.3, 0.47, -0.3]);
    });
  },

  /** Skinny hooded skirmisher whirling a big stone over its head. */
  slinger(r) {
    const col = 0xc98a2b, dk = 0x5a3a12, skin = 0x9a9a5a;
    legs(r, { hip: 0.32, z: 0.09, rad: 0.05, col: dk, boot: WOOD2, amp: 0.85 });
    r.p('cone', col, [0.24, 0.48, 0.24], [0, 0.46, 0]);
    r.ball(skin, 0.13, [0.05, 0.72, 0]);
    r.p('sph', dk, [0.16, 0.15, 0.17], [-0.01, 0.77, 0]);
    r.limb(dk, [-0.07, 0.82, 0], [-0.32, 0.9, 0], 0.11, 'cone');
    eyes(r, 0.175, 0.72, 0.05);
    r.box(BLOOD, [0.08, 0.5, 0.06], [0.14, 0.48, 0], { rx: 0.65 });
    r.p('sph', ROPE, [0.14, 0.15, 0.12], [-0.08, 0.36, -0.22]); // bag of stones
    for (const [x, y] of [[-0.12, 0.49], [-0.02, 0.5], [-0.07, 0.55]]) r.ball(0x9a9a9a, 0.055, [x, y, -0.22]);
    r.limb(skin, [0, 0.56, -0.17], [0.2, 0.44, -0.24], 0.04);
    // throwing arm: raised high; the stone whirls around the fist and flies forward on release
    r.part(swing([0, 0.6, 0.17], 0.08, 0.35, -0.7, 0), () => {
      r.limb(skin, [0, 0.6, 0.17], [0.04, 0.96, 0.24], 0.045);
      r.ball(skin, 0.06, [0.04, 0.98, 0.24]);
    });
    r.part(orbit([0.04, 1.02, 0.12], 11, 0.015), () => {
      r.limb(ROPE, [0.04, 1.02, 0.12], [0.36, 1.07, 0.12], 0.014);
      r.p('ball', 0xb4b0a8, [0.1, 0.09, 0.1], [0.39, 1.07, 0.12]);
      r.limb(ROPE, [0.04, 1.02, 0.12], [-0.12, 1.0, 0.03], 0.01);
    });
  },

  /** Huge plated bruiser: tiny head, spiked shoulders, giant double axe. */
  brute(r) {
    const col = 0x6b2d2d, skin = 0xa07058;
    legs(r, { hip: 0.46, z: 0.24, rad: 0.15, col: 0x3a1c1c, boot: IRON, amp: 0.55 });
    r.p('tcone', col, [0.34, 0.2, 0.42], [0, 0.5, 0]);
    r.box(DARK, [0.56, 0.1, 0.76], [0, 0.56, 0]);
    r.box(0xd8b050, [0.06, 0.12, 0.16], [0.3, 0.56, 0]);
    r.box(col, [0.58, 0.46, 0.9], [0.02, 0.86, 0]);
    r.box(IRON, [0.1, 0.34, 0.6], [0.31, 0.9, 0]);
    for (const s of [-1, 1]) r.box(STEEL, [0.04, 0.05, 0.5], [0.37, 0.9 + s * 0.1, 0]);
    r.ball(skin, 0.19, [0.2, 1.17, 0]);
    r.p('sph', IRON, [0.2, 0.15, 0.21], [0.17, 1.26, 0]);
    for (const s of [-1, 1]) r.limb(BONE, [0.2, 1.25, s * 0.17], [0.3, 1.46, s * 0.33], 0.06, 'cone');
    eyes(r, 0.39, 1.18, 0.07, 0.04);
    for (const s of [-1, 1]) {
      r.p('sph', IRON, [0.27, 0.21, 0.27], [-0.02, 1.12, s * 0.55]);
      for (const dx of [-0.12, 0.1]) r.limb(STEEL, [dx - 0.02, 1.26, s * 0.58], [dx - 0.04, 1.52, s * 0.68], 0.06, 'cone');
    }
    r.part(swing([0, 1.05, 0.58], 0.18, 1.35, -1.05, 0), () => {
      r.limb(skin, [0, 1.05, 0.6], [0.34, 0.7, 0.7], 0.14);
      r.ball(skin, 0.15, [0.38, 0.68, 0.7]);
      r.limb(WOOD, [0.28, 0.38, 0.72], [0.66, 1.42, 0.72], 0.055);
      for (const d of [-1, 1]) r.p('prism', STEEL, [0.32, 0.08, 0.32], [0.62 + d * 0.22, 1.32 - d * 0.08, 0.72], { rx: Math.PI / 2, ry: d > 0 ? Math.PI / 2 : -Math.PI / 2 });
      r.box(BLOOD, [0.08, 0.4, 0.09], [0.99, 1.16, 0.72], { rz: 0.36 });
      r.p('cone', STEEL, [0.07, 0.22, 0.07], [0.7, 1.52, 0.72], { rz: -0.36 });
    });
    r.part(swing([0, 1.05, -0.58], -0.35, -0.25, 0.4, 0), () => {
      r.limb(skin, [0, 1.05, -0.6], [0.22, 0.62, -0.68], 0.14);
      r.p('sph', IRON, [0.18, 0.18, 0.18], [0.25, 0.55, -0.68]);
    });
  },

  /** Lean, hunched, hooded; twin glowing daggers and a long trailing scarf. */
  assassin(r) {
    const col = 0x2a2a3e, pink = 0xe0409a;
    legs(r, { hip: 0.38, z: 0.1, rad: 0.05, col: 0x1c1c2a, boot: DARK, amp: 1.15 });
    r.limb(col, [-0.08, 0.34, 0], [0.18, 0.7, 0], 0.14, 'tcone');
    r.box(pink, [0.06, 0.34, 0.06], [0.18, 0.53, 0], { rz: -0.65, rx: 0.6 });
    r.ball(0x3a3a54, 0.15, [0.27, 0.8, 0]);
    r.limb(col, [0.25, 0.86, 0], [-0.02, 1.04, 0], 0.14, 'cone');
    r.box(pink, [0.05, 0.045, 0.2], [0.41, 0.81, 0], G);
    for (const s of [-1, 1]) r.part(sway([0.1, 0.72, s * 0.05], 0.3, 7, s), () => {
      r.limb(pink, [0.1, 0.72, s * 0.05], [-0.55, 0.78 + s * 0.05, s * 0.14], 0.03, 'box');
      r.limb(pink, [-0.55, 0.78 + s * 0.05, s * 0.14], [-0.82, 0.68, s * 0.22], 0.045, 'cone');
    });
    for (const s of [-1, 1]) r.part(swing([0.14, 0.66, s * 0.16], s * 0.45, s > 0 ? 1.7 : -0.7, s > 0 ? -0.5 : 0.7, 0), () => {
      r.limb(col, [0.14, 0.66, s * 0.16], [0.3, 0.46, s * 0.3], 0.045);
      r.ball(DARK, 0.055, [0.32, 0.45, s * 0.3]);
      r.box(STEEL, [0.05, 0.05, 0.14], [0.37, 0.46, s * 0.3]);
      r.limb(0xf0f4ff, [0.38, 0.46, s * 0.3], [0.78, 0.6, s * 0.32], 0.05, 'cone');
      r.limb(pink, [0.4, 0.445, s * 0.3], [0.68, 0.54, s * 0.315], 0.012, 'box', G);
    });
  },

  /** Fire caster: wide robe, huge crooked hat, staff topped with a burning orb. */
  mage(r) {
    const col = 0x7a3fd1, dk = 0x3e2070;
    legs(r, { hip: 0.22, z: 0.1, rad: 0.05, col: dk, boot: DARK, amp: 0.7 });
    r.p('tcone', col, [0.36, 0.6, 0.36], [0, 0.45, 0]);
    r.p('tor', FIRE, [0.34, 0.3, 0.34], [0, 0.19, 0]);
    r.box(0xffcc66, [0.5, 0.06, 0.5], [0, 0.62, 0], { ry: 0.78 });
    r.ball(0x9a8a9a, 0.15, [0.05, 0.88, 0]);
    r.limb(0xd8d4e0, [0.15, 0.84, 0], [0.22, 0.58, 0], 0.09, 'cone'); // beard
    eyes(r, 0.195, 0.91, 0.055, 0.03, FIRE2);
    r.p('cyl', dk, [0.38, 0.04, 0.38], [0, 0.99, 0]);
    r.p('tcone', col, [0.23, 0.26, 0.23], [-0.02, 1.13, 0], { rz: 0.1 });
    r.limb(col, [-0.04, 1.23, 0], [-0.24, 1.55, 0], 0.15, 'cone');
    r.p('tor', FIRE, [0.23, 0.3, 0.23], [0, 1.04, 0]);
    r.part(swing([0.04, 0.7, 0.3], 0.1, 0.6, -0.75, 0), () => {
      r.limb(col, [-0.02, 0.74, 0.2], [0.26, 0.64, 0.38], 0.08);
      r.ball(0x9a8a9a, 0.065, [0.28, 0.63, 0.39]);
      r.limb(WOOD, [0.22, 0.12, 0.4], [0.38, 1.24, 0.4], 0.035);
      for (const d of [-1, 1]) r.limb(WOOD2, [0.38, 1.2, 0.4], [0.39 + d * 0.13, 1.38, 0.4], 0.025);
      r.ball(FIRE, 0.14, [0.4, 1.42, 0.4], G);
      r.p('cone', FIRE2, [0.08, 0.24, 0.08], [0.4, 1.58, 0.4], G);
    });
    r.part(swing([0, 0.72, -0.22], -0.2, 1.1, 0.2, 1.4), () => {
      r.limb(col, [0, 0.74, -0.2], [0.26, 0.6, -0.34], 0.08);
      r.ball(FIRE, 0.07, [0.34, 0.6, -0.36], G);
    });
    r.part(orbit([0, 0.72, 0], 2.6, 0.08, 0.3, 0.3), () => { for (let i = 0; i < 3; i++) { const a = i * 2.094; r.p('oct', FIRE2, [0.045, 0.08, 0.045], [Math.cos(a) * 0.52, 0.72, Math.sin(a) * 0.52], G); } });
  },

  /** A scrawny runner crushed under an enormous lit bomb. */
  sapper(r) {
    const skin = 0x8a9a4a, orange = 0xff8a1a;
    legs(r, { hip: 0.24, z: 0.11, rad: 0.055, col: 0x4a3020, boot: DARK, amp: 1.1 });
    r.limb(0x7a3020, [-0.04, 0.22, 0], [0.14, 0.44, 0], 0.13, 'tcone');
    r.ball(skin, 0.13, [0.27, 0.5, 0]);
    r.box(0x7a3020, [0.18, 0.07, 0.25], [0.26, 0.6, 0]);
    for (const s of [-1, 1]) r.limb(skin, [0.22, 0.52, s * 0.1], [0.12, 0.6, s * 0.28], 0.04, 'cone');
    eyes(r, 0.395, 0.51, 0.052, 0.035, FIRE2);
    for (const s of [-1, 1]) r.limb(skin, [0.1, 0.4, s * 0.13], [-0.02, 0.68, s * 0.33], 0.045); // arms hoisting the bomb
    r.part(pulse([-0.12, 0.8, 0], 0.025, 7, 0, 0.28), () => {
      r.p('sph', 0x34323a, [0.36, 0.36, 0.36], [-0.12, 0.82, 0]);
      r.p('tor', 0x8a6a3a, [0.37, 0.45, 0.37], [-0.12, 0.82, 0]);
      r.p('tor', 0x8a6a3a, [0.37, 0.45, 0.37], [-0.12, 0.82, 0], { rx: Math.PI / 2 });
      r.box(BLOOD, [0.04, 0.15, 0.15], [0.23, 0.9, 0], { rx: 0.78, rz: 0.2 });
      r.p('cyl', IRON, [0.11, 0.1, 0.11], [-0.12, 1.19, 0]);
      r.limb(ROPE, [-0.12, 1.22, 0], [-0.26, 1.38, 0], 0.025);
    });
    r.part(pulse([-0.27, 1.41, 0], 0.4, 23, 0, 0.9), () => { r.ball(FIRE2, 0.085, [-0.27, 1.41, 0], G); r.p('oct', orange, [0.17, 0.04, 0.04], [-0.27, 1.41, 0], G); r.p('oct', orange, [0.04, 0.17, 0.04], [-0.27, 1.41, 0], G); r.p('oct', orange, [0.04, 0.04, 0.17], [-0.27, 1.41, 0], G); });
  },

  /** Hooded flying ghost: ragged wings, trailing tail, long claws. */
  wraith(r) {
    const col = 0x8fd8e8, dk = 0x4a8aa0, glow = 0xd8ffff;
    r.p('sph', col, [0.27, 0.25, 0.27], [0, 0.72, 0]);
    r.p('sph', dk, [0.25, 0.24, 0.26], [0.06, 0.98, 0]);
    r.limb(dk, [0, 1.08, 0], [-0.32, 1.22, 0], 0.17, 'cone');
    r.p('ball', DARK, [0.13, 0.16, 0.18], [0.23, 0.96, 0]);
    eyes(r, 0.36, 0.99, 0.07, 0.05, glow);
    r.part(sway([-0.05, 0.6, 0], 0.4, 4, 0), () => { r.limb(col, [0, 0.66, 0], [-0.4, 0.18, 0], 0.22, 'cone'); r.limb(dk, [-0.3, 0.36, 0], [-0.72, 0.14, 0], 0.09, 'cone'); });
    for (const s of [-1, 1]) {
      r.part(sway([-0.1, 0.64, s * 0.12], 0.55, 5, s * 1.7), () => r.limb(dk, [-0.1, 0.64, s * 0.12], [-0.55, 0.28, s * 0.3], 0.1, 'cone'));
      r.part(wing([-0.1, 0.82, s * 0.2], s, 0.55, 0.15), () => {
        for (let i = 0; i < 3; i++) r.limb(i % 2 ? col : dk, [-0.1, 0.82 - i * 0.05, s * 0.2], [-0.25 - i * 0.13, 1.08 - i * 0.26, s * (0.82 - i * 0.08)], 0.12 - i * 0.015, 'cone');
      });
      r.part(swing([0.05, 0.78, s * 0.26], 0.1 * s, 1.5, -0.55, 0), () => {
        r.limb(col, [0.05, 0.78, s * 0.26], [0.38, 0.66, s * 0.36], 0.065);
        r.ball(col, 0.075, [0.4, 0.65, s * 0.36]);
        for (let i = -1; i <= 1; i++) r.limb(glow, [0.42, 0.65, s * 0.36 + i * 0.06], [0.66, 0.55 + Math.abs(i) * 0.02, s * 0.36 + i * 0.11], 0.028, 'cone', G);
      });
    }
    r.part(orbit([0, 1.34, 0], 2, 0.05), () => r.p('oct', glow, [0.07, 0.1, 0.07], [0.12, 1.34, 0], G));
  },

  /** Tall officer: gold-plumed helm, war banner on his back, long sword and kite shield. */
  captain(r) {
    const blue = 0x2f5d8a, gold = 0xffd34d, cloth = 0xa8242c;
    legs(r, { hip: 0.55, z: 0.18, rad: 0.11, col: IRON, boot: DARK, amp: 0.65 });
    r.p('tcone', blue, [0.28, 0.24, 0.33], [0, 0.62, 0]);
    r.box(blue, [0.42, 0.46, 0.58], [0, 0.94, 0]);
    r.box(STEEL, [0.08, 0.32, 0.4], [0.22, 0.99, 0]);
    r.box(gold, [0.1, 0.32, 0.07], [0.23, 0.99, 0]);
    r.box(gold, [0.45, 0.08, 0.61], [0, 0.74, 0]);
    r.ball(0xc09078, 0.17, [0.04, 1.34, 0]);
    r.p('sph', STEEL, [0.2, 0.18, 0.2], [0.01, 1.42, 0]);
    r.box(STEEL, [0.05, 0.18, 0.05], [0.2, 1.36, 0]);
    eyes(r, 0.2, 1.36, 0.07);
    r.limb(gold, [0.04, 1.58, 0], [-0.38, 1.7, 0], 0.11, 'cone');
    r.ball(gold, 0.11, [0.02, 1.62, 0]);
    for (const s of [-1, 1]) { r.p('sph', STEEL, [0.2, 0.15, 0.2], [0, 1.16, s * 0.38]); r.p('tor', gold, [0.17, 0.2, 0.17], [0, 1.1, s * 0.39]); }
    r.part(swing([-0.22, 1.15, 0], -0.12), () => r.box(cloth, [0.05, 0.82, 0.62], [-0.34, 0.76, 0], { rz: -0.28 }));
    r.part(slide(0.03, 0, 0, 0.28), () => { // banner
      r.limb(WOOD, [-0.3, 0.8, -0.1], [-0.36, 2.15, -0.1], 0.028);
      r.ball(gold, 0.07, [-0.36, 2.18, -0.1], G);
      r.box(cloth, [0.04, 0.4, 0.44], [-0.35, 1.88, 0.14]);
      r.box(gold, [0.055, 0.14, 0.14], [-0.35, 1.9, 0.14], { rx: 0.78 });
      for (const d of [0.02, 0.26]) r.p('cone', cloth, [0.02, 0.18, 0.09], [-0.35, 1.6, d], { rx: Math.PI });
    });
    r.part(swing([0, 1.1, 0.4], 0.15, 1.25, -1.0, 1.2), () => {
      r.limb(blue, [0, 1.1, 0.4], [0.28, 0.84, 0.46], 0.09);
      r.ball(STEEL, 0.1, [0.3, 0.83, 0.46]);
      r.box(gold, [0.08, 0.07, 0.26], [0.36, 0.89, 0.46], { rz: -0.6 });
      r.limb(0xe8ecf4, [0.37, 0.9, 0.46], [0.76, 1.46, 0.46], 0.055, 'box');
      r.limb(0xe8ecf4, [0.76, 1.46, 0.46], [0.86, 1.6, 0.46], 0.08, 'cone');
    });
    r.part(swing([0, 1.1, -0.4], -0.12, -0.15, 0.15, 0), () => {
      r.limb(blue, [0, 1.1, -0.4], [0.26, 0.86, -0.46], 0.09);
      r.box(0x3d74a8, [0.08, 0.44, 0.44], [0.36, 0.92, -0.48]);
      r.p('pyr', 0x3d74a8, [0.06, 0.32, 0.31], [0.36, 0.54, -0.48], { rx: Math.PI });
      r.box(gold, [0.1, 0.5, 0.08], [0.37, 0.88, -0.48]);
      r.box(gold, [0.1, 0.08, 0.34], [0.37, 0.96, -0.48]);
    });
  },

  /** Horned summoner in a violet robe, green crystal staff, orbiting hex lights. */
  warlock(r) {
    const col = 0x4b1a66, dk = 0x2a0e3a, green = 0x66ff88;
    legs(r, { hip: 0.26, z: 0.13, rad: 0.065, col: dk, boot: DARK, amp: 0.65 });
    r.p('tcone', col, [0.46, 0.82, 0.46], [0, 0.6, 0]);
    r.p('tor', green, [0.45, 0.3, 0.45], [0, 0.24, 0], G);
    r.box(dk, [0.1, 0.72, 0.18], [0.32, 0.6, 0], { rz: 0.17 });
    r.p('sph', dk, [0.24, 0.24, 0.25], [0, 1.16, 0]);
    r.p('ball', 0x08040c, [0.13, 0.15, 0.17], [0.15, 1.15, 0]);
    eyes(r, 0.285, 1.18, 0.065, 0.045, green);
    for (const s of [-1, 1]) {
      r.limb(BONE, [-0.02, 1.28, s * 0.17], [-0.06, 1.5, s * 0.4], 0.085, 'cone');
      r.limb(BONE, [-0.06, 1.47, s * 0.37], [0.12, 1.74, s * 0.38], 0.05, 'cone');
      r.limb(dk, [-0.06, 0.98, s * 0.22], [-0.2, 1.38, s * 0.42], 0.13, 'cone'); // high collar
    }
    r.part(swing([0.02, 0.92, 0.36], 0.1, 0.65, -0.7, 0.35), () => {
      r.limb(col, [-0.02, 0.96, 0.26], [0.28, 0.78, 0.46], 0.1);
      r.ball(0x8a9a8a, 0.07, [0.31, 0.77, 0.47]);
      r.limb(WOOD2, [0.26, 0.1, 0.48], [0.4, 1.5, 0.48], 0.04);
      r.p('oct', green, [0.14, 0.27, 0.14], [0.43, 1.76, 0.48], G);
      for (const d of [-1, 1]) r.limb(BONE, [0.4, 1.48, 0.48], [0.43 + d * 0.17, 1.74, 0.48], 0.045, 'cone');
    });
    r.part(swing([0, 0.96, -0.28], -0.2, 0.5, 0, 1.75), () => {
      r.limb(col, [0, 0.98, -0.26], [0.3, 0.8, -0.44], 0.1);
      r.ball(0x8a9a8a, 0.07, [0.33, 0.8, -0.45]);
      r.ball(green, 0.09, [0.4, 0.88, -0.46], G);
    });
    r.part(orbit([0, 0.95, 0], 1.8, 0.1, 0.45, 0.4), () => { for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.6; r.ball(green, 0.08, [Math.cos(a) * 0.68, 0.95, Math.sin(a) * 0.68], G); } });
  },

  /** Boss: a walking mountain with a molten core and boulder fists. */
  colossus(r) {
    const stone = 0x6a6470, dk = 0x45404c, lava = 0xff5522, hot = 0xffb040;
    for (const s of [-1, 1]) r.part(swing([0, 0.95, s * 0.42], s * 0.42), () => {
      r.p('tcone', dk, [0.26, 0.55, 0.26], [0, 0.78, s * 0.42], { rx: Math.PI });
      r.p('ball', stone, [0.38, 0.36, 0.34], [0.04, 0.34, s * 0.48]);
      r.box(dk, [0.66, 0.2, 0.46], [0.12, 0.1, s * 0.48]);
      r.box(lava, [0.06, 0.24, 0.05], [0.37, 0.46, s * 0.46], { glow: true, rz: 0.4 });
    });
    r.p('ball', dk, [0.46, 0.36, 0.56], [0, 1.05, 0]);
    r.p('ball', stone, [0.7, 0.66, 0.92], [0, 1.65, 0]);
    r.box(stone, [0.7, 0.5, 1.3], [-0.08, 1.9, 0], { rz: 0.12 });
    r.part(pulse([0.6, 1.62, 0], 0.09, 3.5, 0.12, 0.45), () => { r.p('oct', lava, [0.16, 0.32, 0.27], [0.62, 1.62, 0], G); r.p('oct', hot, [0.19, 0.17, 0.14], [0.65, 1.62, 0], G); });
    for (const [y, z, a] of [[1.95, 0.35, 0.8], [1.9, -0.4, -0.7], [1.3, 0.34, -0.9], [1.28, -0.28, 0.6], [1.72, 0.55, -0.2], [1.62, -0.58, 0.3]]) r.box(lava, [0.08, 0.34, 0.055], [0.52, y, z], { glow: true, rx: a });
    r.p('ball', 0x7e7886, [0.3, 0.28, 0.32], [0.38, 2.34, 0]);
    r.box(dk, [0.24, 0.1, 0.5], [0.58, 2.42, 0]);
    r.box(hot, [0.06, 0.07, 0.34], [0.66, 2.32, 0], G);
    r.box(dk, [0.28, 0.14, 0.38], [0.52, 2.13, 0]);
    for (let i = 0; i < 5; i++) { const z = (i - 2) * 0.17; r.limb(dk, [0.34, 2.52, z], [0.28 - Math.abs(i - 2) * 0.04, 2.92 - Math.abs(i - 2) * 0.13, z * 1.4], 0.1, 'cone'); } // stone crown
    for (const [x, z, h] of [[-0.45, 0.45, 0.65], [-0.5, -0.4, 0.55], [-0.55, 0.05, 0.8]]) { r.limb(dk, [x, 2.0, z], [x - 0.35, 2.0 + h, z * 1.25], 0.2, 'cone'); r.limb(lava, [x - 0.27, 2.0 + h * 0.76, z * 1.19], [x - 0.37, 2.04 + h, z * 1.26], 0.05, 'cone', G); }
    for (const s of [-1, 1]) {
      r.p('ball', stone, [0.46, 0.4, 0.42], [-0.04, 2.12, s * 1.0]);
      r.limb(dk, [-0.1, 2.38, s * 1.05], [-0.18, 2.78, s * 1.28], 0.17, 'cone');
      r.part(swing([0, 2.05, s * 1.08], s * -0.3, s > 0 ? 1.7 : 0.7, s > 0 ? -0.35 : 0.2, 2.35), () => {
        r.limb(dk, [0, 2.0, s * 1.14], [0.18, 1.4, s * 1.28], 0.2);
        r.p('ball', stone, [0.28, 0.34, 0.28], [0.26, 1.2, s * 1.3]);
        r.p('ball', 0x7e7886, [0.46, 0.4, 0.4], [0.42, 0.74, s * 1.3]);
        r.p('tor', lava, [0.28, 0.4, 0.28], [0.34, 1.03, s * 1.3], { glow: true, rz: -0.3 });
        for (let i = -1; i <= 1; i++) r.ball(dk, 0.13, [0.78, 0.68, s * 1.3 + i * 0.2]);
      });
    }
  },

  /** A wall that walks: enormous tower shield with a glowing ward rune. */
  shieldbearer(r) {
    const teal = 0x3b6a7a, pale = 0xcfe8f0, ward = 0x8fd0ff;
    legs(r, { hip: 0.36, z: 0.19, rad: 0.12, col: IRON, boot: DARK, amp: 0.55, x: -0.1 });
    r.p('tcone', teal, [0.3, 0.2, 0.36], [-0.1, 0.42, 0]);
    r.box(teal, [0.42, 0.44, 0.64], [-0.1, 0.72, 0]);
    r.p('cyl', STEEL, [0.2, 0.28, 0.2], [-0.08, 1.12, 0]);
    r.p('sph', STEEL, [0.2, 0.12, 0.2], [-0.08, 1.26, 0]);
    r.box(DARK, [0.05, 0.06, 0.28], [0.11, 1.16, 0]);
    eyes(r, 0.13, 1.16, 0.07);
    r.box(BLOOD, [0.34, 0.1, 0.06], [-0.14, 1.4, 0], { rz: 0.15 });
    for (const s of [-1, 1]) r.p('sph', IRON, [0.2, 0.16, 0.2], [-0.1, 0.94, s * 0.4]);
    r.part(swing([-0.1, 0.9, 0.44], 0.2, 1.3, -0.8, 0.9), () => { // mace
      r.limb(teal, [-0.1, 0.9, 0.44], [0.08, 0.64, 0.56], 0.09);
      r.limb(WOOD, [0.02, 0.56, 0.57], [0.24, 1.06, 0.57], 0.045);
      r.ball(IRON, 0.14, [0.27, 1.12, 0.57]);
      for (const [dx, dy, dz] of [[1, 0.2, 0], [-1, 0.2, 0], [0.2, 1, 0], [0, 0.1, 1], [0, 0.1, -1]]) r.limb(STEEL, [0.27, 1.12, 0.57], [0.27 + dx * 0.22, 1.12 + dy * 0.22, 0.57 + dz * 0.22], 0.045, 'cone');
    });
    r.part(slide(0.035, 0.14, 0.26, 0.32), () => { // the shield
      r.box(teal, [0.12, 1.04, 0.88], [0.36, 0.64, -0.06]);
      for (const y of [0.14, 1.14]) r.box(pale, [0.15, 0.09, 0.94], [0.36, y, -0.06]);
      for (const z of [-0.5, 0.38]) r.box(pale, [0.15, 1.04, 0.08], [0.36, 0.64, z]);
      r.p('oct', ward, [0.08, 0.28, 0.2], [0.43, 0.66, -0.06], G);
      r.box(ward, [0.03, 0.06, 0.62], [0.43, 0.66, -0.06], G);
      for (const y of [0.3, 0.98]) for (const z of [-0.36, 0.24]) r.ball(STEEL, 0.045, [0.43, y, z]);
      for (const z of [-0.36, -0.06, 0.24]) r.limb(STEEL, [0.36, 1.18, z], [0.36, 1.34, z], 0.05, 'cone');
    });
  },

  /** A patched balloon with bat wings hauling a lit bomb. */
  bomber(r) {
    const hide = 0x9a4630, dk = 0x6a2c20, fuse = 0xffaa33;
    r.p('sph', hide, [0.4, 0.4, 0.4], [0, 1.12, 0]);
    r.p('tor', 0xd8a050, [0.405, 0.3, 0.405], [0, 1.12, 0]);
    r.p('tor', dk, [0.4, 0.3, 0.4], [0, 1.12, 0], { rx: Math.PI / 2 });
    r.p('cone', dk, [0.13, 0.15, 0.13], [0, 0.72, 0], { rx: Math.PI });
    eyes(r, 0.395, 1.2, 0.12, 0.07, FIRE2);
    r.box(DARK, [0.05, 0.05, 0.24], [0.39, 1.04, 0]);
    for (const s of [-1, 1]) {
      r.limb(DARK, [0, 0.92, s * 0.3], [0, 1.4, s * 0.5], 0.04, 'cone');
      r.part(wing([-0.04, 1.2, s * 0.34], s, 0.75, 0.1, 0, 0.3), () => {
        const root = [-0.04, 1.2, s * 0.34], elbow = [-0.1, 1.45, s * 0.7];
        r.limb(DARK, root, elbow, 0.04);
        for (const tip of [[-0.12, 1.36, s * 1.05], [-0.2, 1.06, s * 0.92], [-0.18, 0.96, s * 0.64]]) { r.limb(DARK, elbow, tip, 0.025); r.limb(dk, root, tip, 0.09, 'cone'); }
      });
    }
    r.part(sway([0, 0.72, 0], 0.35, 3, 0), () => {
      for (const s of [-1, 1]) r.limb(ROPE, [s * 0.14, 0.8, 0], [s * 0.1, 0.46, 0], 0.014);
    });
    r.part(pulse([0, 0.3, 0], 0.02, 8, 0, 0.35), () => {
      r.p('sph', 0x2c2a32, [0.25, 0.25, 0.25], [0, 0.28, 0]);
      r.p('tor', IRON, [0.255, 0.4, 0.255], [0, 0.28, 0]);
      r.box(BONE, [0.04, 0.07, 0.17], [0.25, 0.3, 0]);
      r.p('cyl', IRON, [0.08, 0.07, 0.08], [0.1, 0.5, 0.06], { rz: -0.5 });
    });
    r.part(pulse([0.19, 0.58, 0.07], 0.45, 24, 0, 1), () => { r.ball(FIRE2, 0.07, [0.19, 0.58, 0.07], G); r.p('oct', fuse, [0.14, 0.035, 0.035], [0.19, 0.58, 0.07], G); r.p('oct', fuse, [0.035, 0.14, 0.035], [0.19, 0.58, 0.07], G); });
  },

  /** Skull-faced raiser of the dead: bone ribs, soul scythe, drifting souls. */
  necromancer(r) {
    const robe = 0x2c2b3a, dk = 0x17161f, soul = 0x66ffcc;
    legs(r, { hip: 0.24, z: 0.12, rad: 0.045, col: BONE, boot: BONE, amp: 0.65 });
    r.p('tcone', robe, [0.4, 0.78, 0.4], [0, 0.58, 0]);
    for (let i = 0; i < 7; i++) { const a = i * 0.898; r.p('cone', dk, [0.09, 0.22, 0.09], [Math.cos(a) * 0.33, 0.17, Math.sin(a) * 0.33], { rx: Math.PI }); } // tattered hem
    for (let i = 0; i < 3; i++) r.box(BONE, [0.07, 0.045, 0.36 - i * 0.07], [0.27 + i * 0.025, 0.87 - i * 0.12, 0], { rz: 0.2 });
    skull(r, [0.04, 1.2, 0], 0.18, soul);
    r.p('sph', dk, [0.22, 0.22, 0.24], [-0.07, 1.24, 0]);
    for (const [z, h] of [[-0.19, 0.2], [-0.07, 0.3], [0.07, 0.3], [0.19, 0.2]]) r.limb(BONE, [-0.02, 1.37, z], [-0.06, 1.37 + h, z * 1.3], 0.04, 'cone');
    for (const s of [-1, 1]) { skull(r, [0, 1.0, s * 0.33], 0.1, soul); r.limb(BONE, [-0.08, 1.04, s * 0.33], [-0.3, 1.36, s * 0.44], 0.05, 'cone'); }
    r.part(swing([0.02, 0.92, 0.34], 0.1, 0.8, -0.8, 0.4), () => { // scythe
      r.limb(robe, [-0.02, 0.96, 0.24], [0.28, 0.76, 0.46], 0.085);
      r.ball(BONE, 0.065, [0.31, 0.75, 0.47]);
      r.limb(WOOD2, [0.24, 0.08, 0.49], [0.4, 1.68, 0.49], 0.035);
      r.limb(STEEL, [0.4, 1.66, 0.49], [0.76, 1.68, 0.36], 0.045, 'box');
      r.limb(STEEL, [0.74, 1.69, 0.37], [1.0, 1.28, 0.24], 0.1, 'cone');
      r.limb(soul, [0.46, 1.6, 0.46], [0.84, 1.52, 0.32], 0.018, 'box', G);
      r.ball(soul, 0.08, [0.4, 1.7, 0.49], G);
    });
    r.part(swing([0, 0.94, -0.26], -0.2, 0.5, 0, 1.8), () => {
      r.limb(robe, [0, 0.96, -0.24], [0.3, 0.8, -0.42], 0.085);
      r.ball(BONE, 0.065, [0.33, 0.8, -0.43]);
      for (let i = -1; i <= 1; i++) r.limb(BONE, [0.34, 0.8, -0.43], [0.48, 0.86, -0.43 + i * 0.09], 0.022, 'cone');
      r.ball(soul, 0.07, [0.44, 0.94, -0.44], G);
    });
    r.part(orbit([0, 0.75, 0], -1.5, 0.12, 0.35, 0.6), () => { for (let i = 0; i < 3; i++) { const a = i * 2.094; const x = Math.cos(a) * 0.65, z = Math.sin(a) * 0.65; r.ball(soul, 0.065, [x, 0.75, z], G); r.p('cone', soul, [0.04, 0.2, 0.04], [x, 0.61, z], { glow: true, rx: Math.PI }); } });
  },

  /** Fat tan siege giant with tusks and a studded tree-trunk club. */
  ogre(r) {
    const skin = 0xa87a4e, dk = 0x7a5432, hide = 0x5a3a24;
    legs(r, { hip: 0.62, z: 0.3, rad: 0.2, col: dk, boot: hide, amp: 0.45 });
    r.p('tcone', hide, [0.5, 0.34, 0.56], [0, 0.66, 0]);
    for (const z of [-0.28, 0, 0.28]) r.p('cone', hide, [0.15, 0.34, 0.15], [0.42, 0.52, z], { rx: Math.PI });
    r.p('sph', 0xc29a68, [0.55, 0.48, 0.58], [0.1, 0.98, 0]); // belly
    r.p('sph', skin, [0.52, 0.42, 0.7], [-0.08, 1.34, 0]);
    r.box(hide, [0.1, 0.9, 0.13], [0.42, 1.24, 0], { rx: 0.8, rz: 0.28 });
    r.ball(0x8a8a90, 0.11, [0.52, 0.76, 0]);
    r.p('sph', skin, [0.26, 0.24, 0.27], [0.36, 1.7, 0]);
    r.box(dk, [0.3, 0.16, 0.34], [0.46, 1.58, 0]);
    r.box(dk, [0.12, 0.07, 0.38], [0.58, 1.79, 0]);
    for (const s of [-1, 1]) { r.limb(BONE, [0.58, 1.58, s * 0.13], [0.7, 1.82, s * 0.19], 0.055, 'cone'); r.limb(skin, [0.3, 1.72, s * 0.22], [0.2, 1.84, s * 0.46], 0.08, 'cone'); }
    eyes(r, 0.62, 1.72, 0.09, 0.05);
    r.ball(DARK, 0.1, [0.3, 1.94, 0]); // topknot
    r.limb(DARK, [0.28, 1.94, 0], [0.02, 2.04, 0], 0.07, 'cone');
    r.p('sph', IRON, [0.32, 0.25, 0.32], [-0.1, 1.62, -0.66]);
    for (const dx of [-0.2, 0.04]) r.limb(BONE, [dx, 1.8, -0.7], [dx - 0.06, 2.08, -0.84], 0.07, 'cone');
    r.part(swing([0, 1.5, 0.7], 0.18, 1.5, -0.95, 2.1), () => { // club
      r.limb(skin, [0, 1.52, 0.68], [0.28, 1.08, 0.9], 0.19);
      r.ball(skin, 0.2, [0.34, 1.02, 0.92]);
      r.limb(WOOD2, [0.2, 0.84, 0.92], [0.56, 1.32, 0.92], 0.09);
      r.limb(WOOD, [0.52, 1.26, 0.92], [0.98, 1.88, 0.92], 0.2);
      r.p('ball', WOOD, [0.28, 0.28, 0.28], [1.0, 1.9, 0.92]);
      for (const [dx, dy, dz] of [[0.8, -0.6, 0], [-0.8, 0.6, 0], [0.55, 0.75, 0], [0, 0, 1], [0, 0, -1], [0.5, 0, 0.8]]) r.limb(STEEL, [1.0 + dx * 0.22, 1.9 + dy * 0.22, 0.92 + dz * 0.22], [1.0 + dx * 0.46, 1.9 + dy * 0.46, 0.92 + dz * 0.46], 0.065, 'cone');
    });
    r.part(swing([0, 1.5, -0.7], -0.3, -0.3, 0.3, 2.3), () => {
      r.limb(skin, [0, 1.52, -0.68], [0.22, 0.98, -0.86], 0.19);
      r.p('sph', skin, [0.24, 0.23, 0.24], [0.26, 0.88, -0.88]);
      r.p('tor', IRON, [0.2, 0.5, 0.2], [0.2, 1.08, -0.84], { rz: -0.35 });
    });
  },
};

/**
 * How each type carries itself. stride = walk cycles (radians) per world unit travelled; bob/roll/lean move the
 * whole body while walking; lunge = how far it throws itself forward on a hit; pitch = body tilt on a hit.
 */
export const GAIT = {
  raider: { stride: 8, bob: 0.07, roll: 0.07, lean: 0.1, lunge: 0.14, pitch: 0.22 },
  slinger: { stride: 8, bob: 0.06, roll: 0.05, lean: 0.06, lunge: 0.08, pitch: 0.2 },
  brute: { stride: 6, bob: 0.07, roll: 0.1, lean: 0.06, lunge: 0.2, pitch: 0.26 },
  assassin: { stride: 6, bob: 0.08, roll: 0.03, lean: 0.24, lunge: 0.28, pitch: 0.2 },
  mage: { stride: 8, bob: 0.04, roll: 0.05, lean: 0.03, lunge: 0.04, pitch: 0.14 },
  sapper: { stride: 8, bob: 0.1, roll: 0.14, lean: 0.14, lunge: 0, pitch: 0 },
  wraith: { fly: true, flap: 6, bob: 0.12, roll: 0.08, lean: 0.14, lunge: 0.25, pitch: 0.3 },
  captain: { stride: 6, bob: 0.05, roll: 0.04, lean: 0.04, lunge: 0.16, pitch: 0.18 },
  warlock: { stride: 6, bob: 0.04, roll: 0.04, lean: 0.03, lunge: 0.04, pitch: 0.12 },
  colossus: { stride: 3.6, bob: 0.13, roll: 0.07, lean: 0.03, lunge: 0.3, pitch: 0.24, heavy: true },
  shieldbearer: { stride: 7, bob: 0.04, roll: 0.06, lean: 0.05, lunge: 0.18, pitch: 0.12 },
  bomber: { fly: true, flap: 11, bob: 0.1, roll: 0.12, lean: 0.12, lunge: 0, pitch: 0 },
  necromancer: { stride: 7, bob: 0.04, roll: 0.05, lean: 0.04, lunge: 0.04, pitch: 0.12 },
  ogre: { stride: 4.4, bob: 0.11, roll: 0.12, lean: 0.05, lunge: 0.22, pitch: 0.28, heavy: true },
};

const cache = new Map();
/** -> { solid, glow, gait, top } for an enemy def. Unknown ids borrow the closest existing model. */
export function enemyRig(def) {
  let id = def?.id;
  if (!MODELS[id]) id = def?.fly ? 'wraith' : def?.suicide ? 'sapper' : def?.ai === 'ranged' ? 'slinger' : 'raider';
  let out = cache.get(id); if (out) return out;
  const r = new Rig(); MODELS[id](r);
  const solid = r.merge(r.solid), glow = r.merge(r.glow);
  let top = 0; for (const g of [solid, glow]) if (g) { g.computeBoundingBox(); top = Math.max(top, g.boundingBox.max.y); }
  out = { solid, glow, gait: GAIT[id], top };
  cache.set(id, out); return out;
}
