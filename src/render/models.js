// Time of Kings: procedural low-poly models (three primitives only, merged with vertex colours).
// Models face +x. Y is up. Units: world units (a hex cell has radius 1).
import * as THREE from 'three';

const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
  tcone: new THREE.CylinderGeometry(0.6, 1, 1, 10),
  cone: new THREE.ConeGeometry(1, 1, 10),
  sph: new THREE.IcosahedronGeometry(1, 1),
  oct: new THREE.OctahedronGeometry(1, 0),
  pyr: new THREE.ConeGeometry(1, 1, 4).rotateY(Math.PI / 4),
  prism: new THREE.CylinderGeometry(1, 1, 1, 3),
  hex: new THREE.CylinderGeometry(1, 1, 1, 6),
  tor: new THREE.TorusGeometry(1, 0.17, 5, 16).rotateX(Math.PI / 2),
  wedge: (() => { const g = new THREE.CylinderGeometry(1, 1, 1, 3).rotateZ(Math.PI / 2); return g; })(),
};
for (const k in GEO) { GEO[k].deleteAttribute('uv'); }

export const tint = (hex, f) => { const c = new THREE.Color(hex); if (f >= 1) c.lerp(new THREE.Color(1, 1, 1), Math.min(1, f - 1)); else c.multiplyScalar(f); return c.getHex(); };
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

/** Collects primitives into up to 4 merged geometries: [solid, glow, floatSolid, floatGlow]. */
export class Builder {
  constructor() { this.acc = [[], [], [], []]; }
  /** p(shape, color, [sx,sy,sz], [x,y,z], {rx,ry,rz,glow,float}) ; y is the CENTRE of the primitive. */
  p(shape, color, s, pos = [0, 0, 0], o = {}) {
    const src = GEO[shape];
    const g = src.index ? src.toNonIndexed() : src.clone();
    _m.compose(_p.set(pos[0], pos[1], pos[2]), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0)), _s.set(s[0], s[1], s[2]));
    g.applyMatrix4(_m);
    const n = g.attributes.position.count, arr = new Float32Array(n * 3), pa = g.attributes.position;
    _c.set(color);
    for (let i = 0; i < n; i++) {
      let f = 1;
      if (!o.glow) f = 0.7 + 0.3 * Math.min(1, Math.max(0, pa.getY(i) / 1.3));
      arr[i * 3] = _c.r * f; arr[i * 3 + 1] = _c.g * f; arr[i * 3 + 2] = _c.b * f;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    this.acc[(o.glow ? 1 : 0) + (o.float ? 2 : 0)].push(g);
    return this;
  }
  /** returns 4 geometries (null when empty) */
  build() {
    return this.acc.map((list) => {
      if (!list.length) return null;
      let total = 0; for (const g of list) total += g.attributes.position.count;
      const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
      let o = 0;
      for (const g of list) {
        const n = g.attributes.position.count;
        pos.set(g.attributes.position.array, o * 3); col.set(g.attributes.color.array, o * 3);
        if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
        o += n; g.dispose();
      }
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      out.setAttribute('color', new THREE.BufferAttribute(col, 3));
      out.computeBoundingSphere();
      return out;
    });
  }
}

export const MAT_SOLID = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.78, metalness: 0.06 });
export const MAT_GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

// ------------------------------------------------------------------ enemies
const vis = (def) => def.vis || {};
const FALLBACK_ENEMY = { vis: { shape: 'cylinder', color: 0xaa3322, accent: 0xffcc66, h: 0.9, r: 0.3 } };

function humanoid(b, def, o = {}) {
  const v = vis(def), h = v.h ?? 0.9, r = v.r ?? 0.3, col = v.color ?? 0xaa3322, acc = v.accent ?? 0xffcc66;
  const lean = o.lean || 0;
  b.p('box', tint(col, 0.6), [r * 0.55, h * 0.32, r * 0.5], [0, h * 0.16, -r * 0.42]);
  b.p('box', tint(col, 0.6), [r * 0.55, h * 0.32, r * 0.5], [0, h * 0.16, r * 0.42]);
  b.p('tcone', col, [r * 0.95, h * 0.46, r * 0.95], [lean * 0.3, h * 0.5, 0], { rz: -lean });
  b.p('sph', mix(col, 0xe8c4a0, 0.65), [r * 0.55, r * 0.55, r * 0.55], [lean, h * 0.86, 0]);
  b.p('sph', 0xffffff, [0.05, 0.05, 0.05], [lean + r * 0.5, h * 0.89, -r * 0.2], { glow: true });
  b.p('sph', 0xffffff, [0.05, 0.05, 0.05], [lean + r * 0.5, h * 0.89, r * 0.2], { glow: true });
}

const ENEMY_MODELS = {
  raider(b, def) {
    const v = vis(def), h = v.h, r = v.r, col = v.color, acc = v.accent;
    humanoid(b, def);
    b.p('tcone', tint(col, 0.7), [r * 0.62, h * 0.18, r * 0.62], [0, h * 0.99, 0]); // helmet
    b.p('box', acc, [r * 0.12, h * 0.1, r * 0.2], [r * 0.5, h * 0.92, 0]);
    b.p('box', 0xcfd3da, [r * 1.5, r * 0.14, r * 0.14], [r * 1.25, h * 0.55, r * 0.8]); // sword
    b.p('box', acc, [r * 0.12, r * 0.4, r * 0.12], [r * 0.5, h * 0.55, r * 0.8]);
    b.p('cyl', tint(col, 0.8), [r * 0.55, r * 0.1, r * 0.55], [r * 0.45, h * 0.52, -r * 0.8], { rz: Math.PI / 2 }); // buckler
  },
  slinger(b, def) {
    const v = vis(def), h = v.h, r = v.r, col = v.color, acc = v.accent;
    b.p('cone', col, [r * 1.1, h * 0.75, r * 1.1], [0, h * 0.375, 0]); // robe
    b.p('sph', mix(col, 0xe8c4a0, 0.7), [r * 0.5, r * 0.5, r * 0.5], [0, h * 0.82, 0]);
    b.p('cone', acc, [r * 0.68, h * 0.28, r * 0.68], [-r * 0.08, h * 1.0, 0], { rz: 0.15 }); // hood
    b.p('tor', tint(acc, 1.2), [r * 0.7, r * 0.7, r * 0.7], [r * 0.7, h * 0.5, r * 0.5], { rz: Math.PI / 2 }); // sling loop
    b.p('sph', 0x9a9a9a, [r * 0.2, r * 0.2, r * 0.2], [r * 1.2, h * 0.5, r * 0.5]);
    b.p('box', acc, [r * 0.5, r * 0.4, r * 0.3], [-r * 0.7, h * 0.4, 0]); // satchel
  },
  brute(b, def) {
    const v = vis(def), h = v.h, r = v.r, col = v.color, acc = v.accent;
    b.p('box', tint(col, 0.6), [r * 0.7, h * 0.3, r * 0.6], [0, h * 0.15, -r * 0.5]);
    b.p('box', tint(col, 0.6), [r * 0.7, h * 0.3, r * 0.6], [0, h * 0.15, r * 0.5]);
    b.p('box', col, [r * 1.5, h * 0.5, r * 2.0], [0, h * 0.55, 0]); // wide torso
    b.p('box', tint(col, 0.75), [r * 1.62, h * 0.12, r * 2.1], [0, h * 0.33, 0]); // belt
    b.p('sph', mix(col, 0xd8b090, 0.6), [r * 0.42, r * 0.42, r * 0.42], [r * 0.2, h * 0.92, 0]);
    b.p('sph', tint(col, 0.8), [r * 0.55, r * 0.5, r * 0.55], [0, h * 0.82, -r * 1.05]); // shoulder pads
    b.p('sph', tint(col, 0.8), [r * 0.55, r * 0.5, r * 0.55], [0, h * 0.82, r * 1.05]);
    b.p('cone', acc, [r * 0.14, r * 0.35, r * 0.14], [0, h * 1.02, -r * 1.05]);
    b.p('cone', acc, [r * 0.14, r * 0.35, r * 0.14], [0, h * 1.02, r * 1.05]);
    b.p('box', 0x5a4030, [r * 0.14, h * 0.7, r * 0.14], [r * 0.9, h * 0.6, r * 1.15], { rz: 0.3 }); // axe haft
    b.p('wedge', acc, [r * 0.12, r * 0.9, r * 0.9], [r * 1.18, h * 0.98, r * 1.15], { ry: 0 }); // blade
  },
  assassin(b, def) {
    const v = vis(def), h = v.h, r = v.r, col = v.color, acc = v.accent;
    b.p('box', tint(col, 0.6), [r * 0.5, h * 0.34, r * 0.45], [-r * 0.15, h * 0.17, -r * 0.4], { rz: 0.12 });
    b.p('box', tint(col, 0.6), [r * 0.5, h * 0.34, r * 0.45], [r * 0.25, h * 0.17, r * 0.4], { rz: -0.12 });
    b.p('prism', col, [r * 0.95, h * 0.5, r * 0.8], [r * 0.15, h * 0.57, 0], { rz: -0.35, ry: Math.PI / 2 }); // leaning torso
    b.p('sph', col, [r * 0.55, r * 0.5, r * 0.55], [r * 0.45, h * 0.88, 0]);
    b.p('cone', tint(col, 0.8), [r * 0.55, h * 0.2, r * 0.55], [r * 0.35, h * 1.04, 0], { rz: 0.3 }); // hood tip
    b.p('box', acc, [r * 0.12, r * 0.12, r * 0.5], [r * 0.82, h * 0.88, 0], { glow: true }); // glowing eye band
    b.p('box', acc, [r * 1.6, r * 0.14, r * 0.1], [-r * 1.0, h * 0.7, 0], { rz: 0.15 }); // scarf trail
    b.p('box', 0xdde2ea, [r * 1.1, r * 0.1, r * 0.1], [r * 1.0, h * 0.5, -r * 0.7]); // daggers
    b.p('box', 0xdde2ea, [r * 1.1, r * 0.1, r * 0.1], [r * 1.0, h * 0.5, r * 0.7]);
  },
  mage(b, def) {
    const v = vis(def), h = v.h, r = v.r, col = v.color, acc = v.accent;
    b.p('cone', col, [r * 1.2, h * 0.65, r * 1.2], [0, h * 0.33, 0]);
    b.p('sph', mix(col, 0xe8c4a0, 0.7), [r * 0.48, r * 0.48, r * 0.48], [0, h * 0.7, 0]);
    b.p('cone', tint(col, 0.75), [r * 1.0, h * 0.1, r * 1.0], [0, h * 0.78, 0]); // brim
    b.p('cone', tint(col, 0.9), [r * 0.55, h * 0.4, r * 0.55], [-r * 0.1, h * 1.0, 0], { rz: 0.2 }); // pointy hat
    b.p('box', 0x6a4a2a, [r * 0.1, h * 1.0, r * 0.1], [r * 0.9, h * 0.5, r * 0.8]); // staff
    b.p('sph', acc, [r * 0.3, r * 0.3, r * 0.3], [r * 0.9, h * 1.05, r * 0.8], { glow: true });
    b.p('oct', acc, [r * 0.12, r * 0.4, r * 0.12], [0, h * 0.72, -r * 0.1], { glow: true, ry: 0 });
  },
  sapper(b, def) {
    const v = vis(def), h = v.h, r = v.r, col = v.color, acc = v.accent;
    b.p('box', tint(col, 0.7), [r * 0.4, h * 0.3, r * 0.35], [0, h * 0.15, -r * 0.45]);
    b.p('box', tint(col, 0.7), [r * 0.4, h * 0.3, r * 0.35], [0, h * 0.15, r * 0.45]);
    b.p('sph', col, [r * 1.15, r * 1.1, r * 1.15], [0, h * 0.55, 0]); // round bomb body
    b.p('tor', 0x8a6a3a, [r * 1.2, r * 1.2, r * 1.2], [0, h * 0.55, 0], { rz: Math.PI / 2 }); // strap
    b.p('cyl', 0x2a2a2a, [r * 0.3, r * 0.2, r * 0.3], [0, h * 0.55 + r * 1.1, 0]); // cap
    b.p('box', 0x8a6a3a, [r * 0.06, r * 0.5, r * 0.06], [0, h * 0.55 + r * 1.4, 0]);
    b.p('sph', acc, [r * 0.28, r * 0.28, r * 0.28], [0, h * 0.55 + r * 1.75, 0], { glow: true }); // lit fuse
    b.p('sph', mix(col, 0xe8c4a0, 0.6), [r * 0.35, r * 0.35, r * 0.35], [r * 0.8, h * 0.6, 0]); // little face
    b.p('sph', acc, [0.05, 0.05, 0.05], [r * 1.1, h * 0.63, -r * 0.14], { glow: true });
    b.p('sph', acc, [0.05, 0.05, 0.05], [r * 1.1, h * 0.63, r * 0.14], { glow: true });
  },
  wraith(b, def) {
    const v = vis(def), h = v.h, r = v.r, col = v.color, acc = v.accent;
    b.p('sph', col, [r * 0.95, r * 0.9, r * 0.95], [0, h * 0.6, 0]);
    b.p('cone', tint(col, 0.85), [r * 0.9, h * 0.8, r * 0.9], [-r * 0.2, h * 0.1, 0], { rx: Math.PI, rz: 0.4 }); // tapered tail
    b.p('cone', tint(col, 0.7), [r * 0.45, h * 0.55, r * 0.3], [-r * 1.0, h * 0.1, -r * 0.5], { rx: Math.PI, rz: 0.9 });
    b.p('cone', tint(col, 0.7), [r * 0.45, h * 0.55, r * 0.3], [-r * 1.0, h * 0.1, r * 0.5], { rx: Math.PI, rz: 0.9 });
    b.p('sph', 0x203040, [r * 0.18, r * 0.28, r * 0.12], [r * 0.82, h * 0.66, -r * 0.3]); // hollow eyes
    b.p('sph', 0x203040, [r * 0.18, r * 0.28, r * 0.12], [r * 0.82, h * 0.66, r * 0.3]);
    b.p('sph', acc, [0.05, 0.05, 0.05], [r * 0.95, h * 0.66, -r * 0.3], { glow: true });
    b.p('sph', acc, [0.05, 0.05, 0.05], [r * 0.95, h * 0.66, r * 0.3], { glow: true });
    b.p('oct', acc, [r * 0.18, r * 0.18, r * 0.18], [0, h * 1.2, 0], { glow: true });
  },
  captain(b, def) {
    const v = vis(def), h = v.h, r = v.r, col = v.color, acc = v.accent;
    b.p('box', tint(col, 0.6), [r * 0.6, h * 0.3, r * 0.5], [0, h * 0.15, -r * 0.5]);
    b.p('box', tint(col, 0.6), [r * 0.6, h * 0.3, r * 0.5], [0, h * 0.15, r * 0.5]);
    b.p('tcone', col, [r * 1.1, h * 0.5, r * 1.1], [0, h * 0.55, 0]);
    b.p('box', acc, [r * 0.3, h * 0.42, r * 0.1], [r * 0.9, h * 0.58, 0], { glow: false }); // gold chest strap
    b.p('sph', mix(col, 0xe8c4a0, 0.65), [r * 0.48, r * 0.48, r * 0.48], [0, h * 0.9, 0]);
    b.p('tcone', 0xb8c0cc, [r * 0.58, h * 0.2, r * 0.58], [0, h * 1.0, 0]); // helm
    b.p('box', acc, [r * 0.9, r * 0.5, r * 0.08], [-r * 0.1, h * 1.18, 0]); // crest plume
    b.p('box', acc, [r * 0.15, h * 0.24, r * 0.5], [0, h * 1.12, 0]);
    b.p('box', tint(col, 0.5), [r * 0.15, h * 0.6, r * 0.8], [-r * 0.65, h * 0.55, 0], { rz: 0.1 }); // cape
    b.p('box', tint(col, 1.25), [r * 0.12, h * 0.46, r * 0.8], [r * 0.85, h * 0.55, -r * 1.0]); // tower shield
    b.p('sph', acc, [r * 0.18, r * 0.18, r * 0.18], [r * 0.95, h * 0.58, -r * 1.0], { glow: true });
    b.p('box', 0xe0e4ea, [r * 1.5, r * 0.12, r * 0.12], [r * 1.3, h * 0.6, r * 0.9]); // sword
    b.p('box', acc, [r * 0.1, r * 0.4, r * 0.1], [r * 0.55, h * 0.6, r * 0.9]);
  },
  warlock(b, def) {
    const v = vis(def), h = v.h, r = v.r, col = v.color, acc = v.accent;
    b.p('prism', col, [r * 1.15, h * 0.7, r * 1.15], [0, h * 0.35, 0], { ry: Math.PI / 6 });
    b.p('prism', tint(col, 0.65), [r * 1.25, h * 0.1, r * 1.25], [0, h * 0.06, 0], { ry: Math.PI / 6 });
    b.p('sph', 0x1c1024, [r * 0.55, r * 0.58, r * 0.55], [0, h * 0.8, 0]);
    b.p('cone', tint(col, 0.8), [r * 0.7, h * 0.32, r * 0.7], [-r * 0.1, h * 1.0, 0], { rz: 0.12 }); // cowl
    b.p('cone', acc, [r * 0.1, r * 0.4, r * 0.1], [0, h * 1.12, -r * 0.5], { rz: 0.5 }); // horns
    b.p('cone', acc, [r * 0.1, r * 0.4, r * 0.1], [0, h * 1.12, r * 0.5], { rz: 0.5 });
    b.p('sph', acc, [0.06, 0.06, 0.06], [r * 0.5, h * 0.82, -r * 0.2], { glow: true });
    b.p('sph', acc, [0.06, 0.06, 0.06], [r * 0.5, h * 0.82, r * 0.2], { glow: true });
    b.p('box', 0x3a2a1a, [r * 0.1, h * 1.05, r * 0.1], [r * 0.9, h * 0.52, r * 0.9]); // staff
    b.p('oct', acc, [r * 0.3, r * 0.4, r * 0.3], [r * 0.9, h * 1.15, r * 0.9], { glow: true });
    for (let i = 0; i < 3; i++) { const a = i * 2.094; b.p('sph', acc, [r * 0.14, r * 0.14, r * 0.14], [Math.cos(a) * r * 1.1, h * 0.95, Math.sin(a) * r * 1.1], { glow: true }); }
  },
  colossus(b, def) {
    const v = vis(def), h = v.h, r = v.r, col = v.color, acc = v.accent;
    b.p('box', tint(col, 0.65), [r * 0.7, h * 0.34, r * 0.7], [0, h * 0.17, -r * 0.5]);
    b.p('box', tint(col, 0.65), [r * 0.7, h * 0.34, r * 0.7], [0, h * 0.17, r * 0.5]);
    b.p('box', col, [r * 1.3, h * 0.42, r * 1.8], [0, h * 0.54, 0]); // chest
    b.p('box', tint(col, 0.85), [r * 1.0, h * 0.2, r * 1.1], [0, h * 0.8, 0]);
    b.p('box', tint(col, 1.1), [r * 0.55, h * 0.18, r * 0.55], [r * 0.15, h * 0.97, 0]); // head
    b.p('box', acc, [r * 0.06, h * 0.04, r * 0.4], [r * 0.45, h * 0.98, 0], { glow: true }); // eye slit
    b.p('sph', tint(col, 0.9), [r * 0.55, r * 0.5, r * 0.5], [0, h * 0.8, -r * 1.2]);
    b.p('sph', tint(col, 0.9), [r * 0.55, r * 0.5, r * 0.5], [0, h * 0.8, r * 1.2]);
    b.p('box', tint(col, 0.8), [r * 0.45, h * 0.4, r * 0.4], [r * 0.3, h * 0.45, -r * 1.3]); // arms
    b.p('box', tint(col, 0.8), [r * 0.45, h * 0.4, r * 0.4], [r * 0.3, h * 0.45, r * 1.3]);
    b.p('sph', tint(col, 1.0), [r * 0.5, r * 0.45, r * 0.5], [r * 0.45, h * 0.2, -r * 1.3]); // fists
    b.p('sph', tint(col, 1.0), [r * 0.5, r * 0.45, r * 0.5], [r * 0.45, h * 0.2, r * 1.3]);
    for (let i = 0; i < 4; i++) b.p('box', acc, [r * 0.05, h * 0.12, r * 0.04], [r * 0.66, h * (0.45 + i * 0.1), (i - 1.5) * r * 0.22], { glow: true, rz: 0.3 }); // glowing cracks
    b.p('cone', 0x3a3640, [r * 0.15, h * 0.16, r * 0.15], [-r * 0.3, h * 1.0, -r * 0.8]); // rock spikes
    b.p('cone', 0x3a3640, [r * 0.15, h * 0.16, r * 0.15], [-r * 0.3, h * 1.0, r * 0.8]);
  },
};

/** Generic fallback from def.vis for unknown enemy ids. */
function genericEnemy(b, def) {
  const v = vis(def), h = v.h ?? 0.9, r = v.r ?? 0.3, col = v.color ?? 0x999999, acc = v.accent ?? 0xffffff;
  if (def.ai === 'flyer' || def.fly) return ENEMY_MODELS.wraith(b, def);
  if (def.suicide) return ENEMY_MODELS.sapper(b, def);
  humanoid(b, def, { lean: def.ai === 'dash' ? 0.2 : 0 });
  if (def.ai === 'ranged') { b.p('box', 0x5a4030, [r * 0.1, h, r * 0.1], [r * 0.8, h * 0.5, r * 0.7]); b.p('sph', acc, [r * 0.25, r * 0.25, r * 0.25], [r * 0.8, h * 1.05, r * 0.7], { glow: true }); }
  else b.p('box', 0xcfd3da, [r * 1.3, r * 0.14, r * 0.14], [r * 1.1, h * 0.55, r * 0.8]);
  if ((def.armor || 0) > 0 || (def.shield || 0) > 0) b.p('box', tint(col, 1.3), [r * 0.12, h * 0.45, r * 0.8], [r * 0.7, h * 0.55, -r * 0.9]);
  if ((def.tier || 1) >= 8) { b.p('cone', acc, [r * 0.12, r * 0.4, r * 0.12], [0, h * 1.15, -r * 0.4]); b.p('cone', acc, [r * 0.12, r * 0.4, r * 0.12], [0, h * 1.15, r * 0.4]); }
}

/** -> { solid, glow } BufferGeometries for an enemy def (cached by caller). */
export function buildEnemyGeometry(def) {
  def = def || FALLBACK_ENEMY;
  const b = new Builder();
  (ENEMY_MODELS[def.id] || genericEnemy)(b, def);
  const [solid, glow, fs, fg] = b.build();
  return { solid: solid || fs, glow: glow || fg };
}
export const enemyTopY = (def) => ((def?.vis?.h ?? 0.9) * (['wraith'].includes(def?.id) ? 1.25 : 1.1));
export const enemyHover = (def) => (def?.fly || def?.ai === 'flyer' ? 0.85 : 0);

// ------------------------------------------------------------------ king
/** Neutral (no king chosen) look. */
export const KING_NEUTRAL = { id: null, color: 0x8a2438, accent: 0xe8b54a, crown: 'crown' };
/** Fallback visuals when data/kings.js has nothing for an id. */
export const KING_FALLBACK = {
  warlord: { color: 0x9a2a22, accent: 0xff7a3a, crown: 'horns' },
  thorn: { color: 0x2f7a3a, accent: 0xb8e060, crown: 'spikes' },
  storm: { color: 0x2a5ac8, accent: 0x9fe8ff, crown: 'halo' },
  plague: { color: 0x6a8a1e, accent: 0xd8e84a, crown: 'skull' },
  gambler: { color: 0xb8860b, accent: 0xffd34d, crown: 'coins' },
  necro: { color: 0x5a2a8a, accent: 0xc08aff, crown: 'skull' },
};
const hexOr = (v, d) => (typeof v === 'number' ? v : typeof v === 'string' ? new THREE.Color(v).getHex() : d);

/** Headgear on the king's head (head centre x=-0.02, y=1.34). Distinct silhouette per kind. */
function kingCrown(b, kind, col, acc) {
  const X = -0.02, band = 1.52, bone = 0xe8e2d0, dark = 0x2a2228;
  switch (kind) {
    case 'horns': {
      b.p('cyl', dark, [0.24, 0.09, 0.24], [X, band, 0]); b.p('box', acc, [0.26, 0.04, 0.26], [X, band + 0.05, 0], { ry: 0.4 });
      for (const s of [-1, 1]) {
        b.p('cone', bone, [0.11, 0.36, 0.11], [X, band + 0.14, s * 0.3], { rx: s * 0.9 });
        b.p('cone', bone, [0.08, 0.36, 0.08], [X, band + 0.42, s * 0.47], { rx: s * 0.3 });
        b.p('cone', acc, [0.04, 0.2, 0.04], [X, band + 0.7, s * 0.52], { rx: s * -0.15, glow: true });
      }
      break;
    }
    case 'spikes': {
      b.p('cyl', dark, [0.23, 0.1, 0.23], [X, band, 0]);
      for (let i = 0; i < 9; i++) { const a = i * 0.698, tall = i % 2 ? 0.28 : 0.46; b.p('cone', i % 2 ? col : acc, [0.05, tall, 0.05], [X + Math.cos(a) * 0.2, band + 0.05 + tall / 2, Math.sin(a) * 0.2], { rz: -Math.cos(a) * 0.55, rx: Math.sin(a) * 0.55 }); }
      b.p('cone', acc, [0.06, 0.5, 0.06], [X, band + 0.35, 0], { glow: true });
      break;
    }
    case 'halo': {
      b.p('cyl', tint(acc, 0.7), [0.2, 0.07, 0.2], [X, band - 0.02, 0]);
      b.p('tor', acc, [0.56, 0.56, 0.56], [X + 0.1, band + 0.66, 0], { glow: true, float: true, rz: 0.55 });
      b.p('tor', 0xffffff, [0.4, 0.4, 0.4], [X + 0.1, band + 0.66, 0], { glow: true, float: true, rz: 0.55 });
      for (const s of [-1, 1]) b.p('oct', acc, [0.07, 0.2, 0.07], [X + 0.05, band + 0.3, s * 0.5], { glow: true, float: true });
      break;
    }
    case 'coins': {
      b.p('cyl', 0x8a5a14, [0.23, 0.08, 0.23], [X, band, 0]);
      const stacks = [[0, 0, 5], [0.16, 0.08, 3], [-0.16, 0.08, 4], [0.05, -0.17, 3], [-0.05, 0.17, 4], [0.14, -0.1, 2], [-0.15, -0.1, 3]];
      for (const [dx, dz, n] of stacks) for (let k = 0; k < n; k++) b.p('cyl', k % 2 ? 0xffe27a : acc, [0.085, 0.025, 0.085], [X + dx, band + 0.07 + k * 0.045, dz], { rz: k * 0.04 });
      b.p('cyl', 0xffee99, [0.2, 0.035, 0.2], [X, band + 0.5, 0], { glow: true, float: true, rx: Math.PI / 2 });
      break;
    }
    case 'skull': {
      b.p('cyl', dark, [0.23, 0.08, 0.23], [X, band, 0]);
      b.p('sph', bone, [0.2, 0.19, 0.2], [X, band + 0.2, 0]);
      b.p('box', bone, [0.12, 0.07, 0.14], [X + 0.1, band + 0.07, 0]);
      for (const s of [-1, 1]) { b.p('box', dark, [0.05, 0.07, 0.07], [X + 0.17, band + 0.22, s * 0.075]); b.p('sph', acc, [0.025, 0.025, 0.025], [X + 0.2, band + 0.22, s * 0.075], { glow: true }); }
      for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.5; b.p('cone', bone, [0.04, 0.2, 0.04], [X + Math.cos(a) * 0.22, band + 0.12, Math.sin(a) * 0.22], { rz: -Math.cos(a) * 0.6, rx: Math.sin(a) * 0.6 }); }
      b.p('oct', acc, [0.06, 0.1, 0.06], [X, band + 0.55, 0], { glow: true, float: true });
      break;
    }
    default: { // 'crown'
      b.p('cyl', acc, [0.23, 0.12, 0.23], [X, band, 0]);
      for (let i = 0; i < 5; i++) { const a = i * 1.2566; b.p('cone', acc, [0.05, 0.14, 0.05], [X + Math.cos(a) * 0.2, 1.65, Math.sin(a) * 0.2]); }
      b.p('sph', 0xff5566, [0.06, 0.06, 0.06], [0.2, 1.54, 0], { glow: true });
      b.p('sph', 0x66ddff, [0.05, 0.05, 0.05], [X, 1.73, 0], { glow: true, float: true });
    }
  }
}

/** Throne model. kdef = {color, accent, crown} (null = neutral). */
export function buildKing(kdef = null) {
  const k = kdef ? { ...KING_NEUTRAL, ...KING_FALLBACK[kdef.id], ...Object.fromEntries(Object.entries(kdef).filter(([, v]) => v != null)) } : KING_NEUTRAL;
  const col = hexOr(k.color, KING_NEUTRAL.color), acc = hexOr(k.accent, KING_NEUTRAL.accent), crown = k.crown || 'crown';
  const b = new Builder();
  const gold = kdef ? acc : 0xe8b54a, stone = kdef ? mix(0x6a5a7a, col, 0.22) : 0x6a5a7a, red = col;
  b.p('hex', mix(0x4a3c58, col, kdef ? 0.15 : 0), [0.78, 0.22, 0.78], [0, 0.11, 0], { ry: 0 });
  b.p('hex', stone, [0.6, 0.12, 0.6], [0, 0.28, 0]);
  b.p('box', tint(stone, 0.9), [0.8, 0.14, 0.7], [-0.1, 0.42, 0]); // seat
  b.p('box', stone, [0.18, 1.5, 0.78], [-0.45, 0.95, 0]); // backrest
  b.p('pyr', gold, [0.3, 0.42, 0.3], [-0.45, 1.9, 0]);
  b.p('pyr', gold, [0.12, 0.3, 0.12], [-0.45, 1.75, -0.36]);
  b.p('pyr', gold, [0.12, 0.3, 0.12], [-0.45, 1.75, 0.36]);
  b.p('box', gold, [0.2, 0.06, 0.82], [-0.45, 1.67, 0]);
  b.p('box', tint(stone, 1.1), [0.7, 0.28, 0.14], [-0.05, 0.62, -0.46]); // armrests
  b.p('box', tint(stone, 1.1), [0.7, 0.28, 0.14], [-0.05, 0.62, 0.46]);
  b.p('sph', gold, [0.12, 0.12, 0.12], [0.3, 0.8, -0.46]);
  b.p('sph', gold, [0.12, 0.12, 0.12], [0.3, 0.8, 0.46]);
  b.p('tcone', red, [0.38, 0.62, 0.34], [-0.05, 0.85, 0]); // robe
  b.p('box', kdef ? tint(col, 1.55) : 0xf0e6d2, [0.1, 0.55, 0.5], [0.15, 0.85, 0]); // front panel (ermine when neutral)
  if (kdef) for (const s of [-1, 1]) b.p('sph', tint(col, 0.75), [0.15, 0.13, 0.15], [-0.02, 1.1, s * 0.3]); // pauldrons
  b.p('sph', 0xe8c4a0, [0.2, 0.2, 0.2], [-0.02, 1.34, 0]);
  kingCrown(b, kdef ? crown : 'crown', col, acc);
  const [solid, glow, fs, fg] = b.build();
  const g = new THREE.Group();
  if (solid) { const m = new THREE.Mesh(solid, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6, metalness: 0.25 })); m.castShadow = true; g.add(m); g.userData.solid = m; }
  if (glow) g.add(new THREE.Mesh(glow, MAT_GLOW));
  const fl = new THREE.Group(); fl.name = 'float'; g.add(fl); g.userData.float = fl;
  const fsm = fs && new THREE.Mesh(fs, g.userData.solid ? g.userData.solid.material : MAT_SOLID); if (fsm) fl.add(fsm);
  if (fg) fl.add(new THREE.Mesh(fg, MAT_GLOW));
  g.userData.solidMat = g.userData.solid?.material;
  g.userData.king = { color: col, accent: acc, crown };
  return g;
}
export function disposeKing(g) { g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.material !== MAT_GLOW && o.material !== MAT_SOLID) o.material.dispose?.(); } }); }

// ------------------------------------------------------------------ pieces
export const TIER_COL = [0, 0xb9b9c8, 0x6fd38a, 0x59a8ff, 0xc277ff, 0xffb23d];
const KIND_BASE = { hero: 0x4a4258, wall: 0x5a5560, trap: 0x3a3438, aura: 0x3a4a60, buff: 0x4a3c5e, turret: 0x4a4a42, item: 0x4d4540 };

function heroFigure(b, def) {
  const v = vis(def), col = v.color ?? 0x4a9, acc = v.accent ?? 0xfc3, h = v.h ?? 1.0, r = v.r ?? 0.42;
  b.p('box', tint(col, 0.6), [0.16, h * 0.3, 0.14], [0, 0.12 + h * 0.15, -0.14]);
  b.p('box', tint(col, 0.6), [0.16, h * 0.3, 0.14], [0, 0.12 + h * 0.15, 0.14]);
  b.p('tcone', col, [r * 0.7, h * 0.42, r * 0.7], [0, 0.12 + h * 0.5, 0]);
  b.p('box', acc, [r * 0.8, 0.05, r * 0.8], [0, 0.12 + h * 0.34, 0]); // belt
  b.p('sph', mix(col, 0xf0cfa8, 0.7), [r * 0.38, r * 0.38, r * 0.38], [0, 0.12 + h * 0.84, 0]);
  b.p('box', tint(col, 1.2), [r * 0.1, r * 0.55, r * 0.1], [0, 0.12 + h * 0.72, 0]); // spare
  b.p('sph', col, [r * 0.18, r * 0.18, r * 0.18], [0, 0.12 + h * 0.67, -r * 0.62]); // shoulders
  b.p('sph', col, [r * 0.18, r * 0.18, r * 0.18], [0, 0.12 + h * 0.67, r * 0.62]);
  return { col, acc, h, r, y0: 0.12 };
}
function heroWeapon(b, def, k) {
  const { col, acc, h, r, y0 } = k, A = def.attack || {}, type = A.type;
  const hy = y0 + h * 0.55;
  if (type === 'melee') {
    b.p('box', 0xdde2ea, [r * 1.5, 0.07, 0.09], [r * 1.15, hy, r * 0.6]);
    b.p('box', acc, [0.07, 0.3, 0.07], [r * 0.45, hy, r * 0.6]);
    if ((A.cleave || 1) > 1) b.p('box', 0xdde2ea, [r * 1.2, 0.06, 0.08], [r * 1.0, hy + 0.12, -r * 0.1], { ry: -0.5 });
    b.p('cyl', tint(col, 1.15), [r * 0.55, 0.05, r * 0.55], [r * 0.4, hy - 0.05, -r * 0.65], { rz: Math.PI / 2 }); // shield
  } else if (type === 'shot') {
    b.p('box', 0x7a5a30, [0.06, r * 1.4, 0.06], [r * 0.7, hy, r * 0.5], { rx: 0 }); // bow
    b.p('box', 0x7a5a30, [0.06, r * 0.5, 0.06], [r * 0.58, hy + r * 0.62, r * 0.5], { rz: 0.5 });
    b.p('box', 0x7a5a30, [0.06, r * 0.5, 0.06], [r * 0.58, hy - r * 0.62, r * 0.5], { rz: -0.5 });
    b.p('box', 0xeeeeee, [r * 1.1, 0.02, 0.02], [r * 0.8, hy, r * 0.5]);
    b.p('box', 0x6a4a28, [r * 0.3, r * 0.5, r * 0.2], [-r * 0.4, hy, 0], { rz: 0.3 }); // quiver
  } else if (type === 'lob' || type === 'chain' || type === 'nova') {
    b.p('box', 0x6a4a2a, [0.07, h * 1.0, 0.07], [r * 0.7, y0 + h * 0.5, r * 0.55]);
    b.p('oct', acc, [r * 0.22, r * 0.3, r * 0.22], [r * 0.7, y0 + h * 1.08, r * 0.55], { glow: true });
    b.p('cone', tint(col, 0.9), [r * 0.5, h * 0.28, r * 0.5], [0, y0 + h * 1.12, 0], { rz: 0.1 }); // hat
  } else if (type === 'heal') {
    b.p('box', 0xf2e6c0, [0.07, h * 0.95, 0.07], [r * 0.7, y0 + h * 0.48, r * 0.55]);
    b.p('box', acc, [0.26, 0.07, 0.07], [r * 0.7, y0 + h * 1.0, r * 0.55], { glow: true });
    b.p('box', acc, [0.07, 0.26, 0.07], [r * 0.7, y0 + h * 1.0, r * 0.55], { glow: true });
    b.p('tor', acc, [r * 0.4, r * 0.4, r * 0.4], [0, y0 + h * 1.08, 0], { glow: true });
  } else {
    b.p('box', 0xdde2ea, [r * 1.4, 0.06, 0.07], [r * 1.0, hy, r * 0.6]);
    b.p('box', acc, [0.08, 0.2, 0.08], [r * 0.4, hy, r * 0.6]);
  }
  if (def.id === 'lancer' || (type === 'melee' && (def.stats?.range || 0) >= 2.2)) { // long pole arm
    b.p('box', 0x7a5a30, [r * 3.0, 0.06, 0.06], [r * 1.6, hy + 0.1, -r * 0.4]);
    b.p('cone', 0xdde2ea, [0.09, 0.3, 0.09], [r * 3.2, hy + 0.1, -r * 0.4], { rz: -Math.PI / 2 });
  }
}

function itemShape(b, def, y0 = 0.12) {
  const v = vis(def), col = v.color ?? 0x999999, acc = v.accent ?? 0xffffff, h = v.h ?? 0.8, r = v.r ?? 0.4;
  switch (v.shape) {
    case 'box': b.p('box', col, [r * 1.5, h, r * 1.5], [0, y0 + h / 2, 0]); b.p('box', acc, [r * 1.6, h * 0.12, r * 1.6], [0, y0 + h * 0.9, 0]); break;
    case 'cylinder': b.p('tcone', col, [r, h, r], [0, y0 + h / 2, 0]); b.p('cyl', acc, [r * 1.05, h * 0.1, r * 1.05], [0, y0 + h, 0]); break;
    case 'cone': b.p('cone', col, [r, h, r], [0, y0 + h / 2, 0]); b.p('sph', acc, [r * 0.2, r * 0.2, r * 0.2], [0, y0 + h, 0], { glow: true }); break;
    case 'sphere': b.p('sph', col, [r, r, r], [0, y0 + r, 0]); b.p('tor', acc, [r * 1.05, r * 1.05, r * 1.05], [0, y0 + r, 0]); break;
    case 'pyramid': b.p('pyr', col, [r * 1.1, h, r * 1.1], [0, y0 + h / 2, 0]); b.p('oct', acc, [r * 0.2, r * 0.2, r * 0.2], [0, y0 + h * 1.0, 0], { glow: true }); break;
    case 'prism': b.p('prism', col, [r * 1.1, h, r * 1.1], [0, y0 + h / 2, 0], { rz: 0, ry: 0 }); b.p('oct', acc, [r * 0.22, r * 0.3, r * 0.22], [0, y0 + h + 0.15, 0], { glow: true, float: true }); break;
    case 'orb': b.p('cyl', 0x3a3448, [r * 0.55, 0.2, r * 0.55], [0, y0 + 0.1, 0]); b.p('sph', col, [r * 0.8, r * 0.8, r * 0.8], [0, y0 + 0.28 + r * 0.8, 0], { glow: true, float: true }); b.p('tor', acc, [r * 1.1, r * 1.1, r * 1.1], [0, y0 + 0.28 + r * 0.8, 0], { glow: true, float: true }); break;
    case 'wall': b.p('box', col, [r * 2.2, h, r * 1.0], [0, y0 + h / 2, 0], { ry: Math.PI / 2 }); for (let i = -1; i <= 1; i++) b.p('box', tint(col, 1.15), [r * 0.5, h * 0.25, r * 0.5], [0, y0 + h + h * 0.1, i * r * 0.8]); break;
    default: b.p('box', col, [r * 1.4, h, r * 1.4], [0, y0 + h / 2, 0]);
  }
}

const PIECE_MODELS = {};
/** Per-kind generic builder, specialised by def.vis / def.attack. */
function genericPiece(b, def) {
  const v = vis(def), col = v.color ?? 0x999999, acc = v.accent ?? 0xffffff, h = v.h ?? 0.8, r = v.r ?? 0.4, kind = def.kind;
  if (kind === 'hero') { const k = heroFigure(b, def); heroWeapon(b, def, k); return; }
  if (kind === 'wall') {
    b.p('box', col, [r * 2.6, h, r * 1.3], [0, 0.12 + h / 2, 0], { ry: Math.PI / 2 });
    for (let i = -1; i <= 1; i++) b.p('box', tint(col, 1.2), [r * 0.55, h * 0.28, r * 0.55], [0, 0.12 + h + h * 0.1, i * r * 0.95]);
    b.p('box', acc, [r * 2.7, h * 0.08, r * 1.4], [0, 0.12 + h * 0.5, 0], { ry: Math.PI / 2 });
    return;
  }
  if (kind === 'trap') {
    b.p('cyl', tint(col, 0.6), [r * 1.6, 0.06, r * 1.6], [0, 0.14, 0]);
    for (let i = 0; i < 7; i++) { const a = i * 0.8976 + 0.3, d = i === 0 ? 0 : r * 0.95; b.p('cone', col, [0.1, h * 0.7, 0.1], [Math.cos(a) * (i ? d : 0), 0.14 + h * 0.35, Math.sin(a) * (i ? d : 0)], { rx: 0 }); }
    b.p('cone', acc, [0.06, h * 0.4, 0.06], [0, 0.14 + h * 0.5, 0], { glow: true });
    return;
  }
  if (kind === 'aura') {
    b.p('cyl', tint(col, 0.7), [0.09, h * 1.0, 0.09], [0, 0.12 + h * 0.5, 0]);
    b.p('tcone', tint(col, 0.6), [0.28, 0.14, 0.28], [0, 0.18, 0]);
    b.p('tor', acc, [r * 1.1, r * 1.1, r * 1.1], [0, 0.12 + h * 0.85, 0], { glow: true, float: true });
    b.p('sph', col, [r * 0.35, r * 0.35, r * 0.35], [0, 0.12 + h * 1.0, 0], { glow: true, float: true });
    return;
  }
  if (kind === 'buff') {
    b.p('box', 0x3a3448, [r * 0.9, 0.18, r * 0.9], [0, 0.2, 0]);
    b.p('oct', col, [r * 0.75, r * 1.05, r * 0.75], [0, 0.2 + r * 1.2, 0], { glow: true, float: true });
    b.p('oct', acc, [r * 0.3, r * 0.4, r * 0.3], [0, 0.2 + r * 1.2, 0], { glow: true, float: true });
    return;
  }
  if (kind === 'turret') {
    b.p('cyl', tint(col, 0.7), [r * 0.9, 0.25, r * 0.9], [0, 0.25, 0]);
    b.p('box', col, [r * 1.2, h * 0.5, r * 1.2], [0, 0.4 + h * 0.25, 0]);
    b.p('cyl', tint(col, 1.2), [0.12, r * 1.5, 0.12], [r * 0.7, 0.4 + h * 0.5, 0], { rz: Math.PI / 2 });
    b.p('sph', acc, [0.1, 0.1, 0.1], [r * 1.45, 0.4 + h * 0.5, 0], { glow: true });
    return;
  }
  itemShape(b, def);
}

/** Build a piece model group. lvl adds level marks. */
export const UNKNOWN_PIECE = { id: '?unknown', kind: 'item', tier: 1, tags: [], unknown: true, vis: { shape: 'box', color: 0x8a2a8a, accent: 0xff66ff, h: 0.7, r: 0.4 } };
export function buildPiece(def, lvl = 1, ghost = false) {
  if (!def) def = UNKNOWN_PIECE;
  const b = new Builder();
  const v = vis(def), acc = v.accent ?? 0xffffff;
  const base = KIND_BASE[def.kind] || 0x4a4258;
  // pedestal + facing chevron
  b.p('hex', base, [0.82, 0.12, 0.82], [0, 0.06, 0], { ry: 0 });
  b.p('hex', tint(base, 1.5), [0.7, 0.03, 0.7], [0, 0.125, 0]);
  b.p('prism', acc, [0.11, 0.05, 0.11], [0.72, 0.15, 0], { ry: -Math.PI / 2 + Math.PI, rz: 0 });
  const tier = def.tier || 1;
  for (let i = 0; i < Math.min(4, tier - 1); i++) { const a = Math.PI + (i - (Math.min(4, tier - 1) - 1) / 2) * 0.36; b.p('oct', TIER_COL[Math.min(5, tier)], [0.06, 0.08, 0.06], [Math.cos(a) * 0.74, 0.17, Math.sin(a) * 0.74], { glow: true }); }
  try { (PIECE_MODELS[def.id] || genericPiece)(b, def); } catch (err) { console.warn('piece model failed', def.id, err); b.p('box', 0x8a2a8a, [0.5, 0.6, 0.5], [0, 0.45, 0]); }
  if (def.unknown || !def.vis) { b.p('oct', 0xff66ff, [0.14, 0.22, 0.14], [0, 1.1, 0], { glow: true, float: true }); b.p('tor', 0xff66ff, [0.4, 0.4, 0.4], [0, 1.1, 0], { glow: true, float: true }); } // "?" marker: missing def or vis
  // level marks: lvl 2 = 2 silver pips + silver pedestal top, lvl 3 = 3 gold pips + gold pedestal top
  if (lvl >= 2) {
    const pc = lvl >= 3 ? 0xffd34d : 0xdfe6f0;
    b.p('hex', pc, [0.74, 0.03, 0.74], [0, 0.13, 0], { glow: true });
    for (let i = 0; i < lvl; i++) { const a = (i - (lvl - 1) / 2) * 0.28; b.p('oct', pc, [0.09, 0.13, 0.04], [-0.6, 0.42, a * 1.6], { glow: true, float: true }); }
  }
  const [solid, glow, fs, fg] = b.build();
  const g = new THREE.Group();
  const mk = (geo, mat, cast) => { if (!geo) return null; const m = new THREE.Mesh(geo, mat); m.castShadow = cast && !ghost; return m; };
  const matS = ghost ? ghostMat(MAT_SOLID) : MAT_SOLID, matG = ghost ? ghostMat(MAT_GLOW) : MAT_GLOW;
  const s = mk(solid, matS, true), gl = mk(glow, matG, false), f1 = mk(fs, matS, true), f2 = mk(fg, matG, false);
  for (const m of [s, gl]) if (m) g.add(m);
  const fl = new THREE.Group(); fl.name = 'float';
  for (const m of [f1, f2]) if (m) fl.add(m);
  g.add(fl);
  g.userData.float = fl;
  return g;
}
function ghostMat(m) { const c = m.clone(); c.transparent = true; c.opacity = 0.55; c.depthWrite = false; return c; }

/** Models taller than vis.h suggests register their real top here. */
export const PIECE_TOP = {};
export function pieceTop(def) { return PIECE_TOP[def?.id] ?? ((def?.vis?.h ?? 0.8) + (def?.kind === 'hero' ? 0.5 : 0.35)); }
export { PIECE_MODELS, ENEMY_MODELS, genericPiece };
