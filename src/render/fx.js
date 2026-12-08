// Pooled additive effects: sparks/puffs/flashes (particles), rings, slash arcs and beams.
import * as THREE from 'three';

const _o = new THREE.Object3D(), _c = new THREE.Color(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _x = new THREE.Vector3(1, 0, 0);

class Pool {
  constructor(geo, cap, parent) {
    const mat = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = 5;
    parent.add(this.mesh);
    this.cap = cap; this.items = [];
  }
  add(it) { if (this.items.length >= this.cap) this.items.shift(); it.age = 0; this.items.push(it); return it; }
  update(dt, draw) {
    const a = this.items; let w = 0, n = 0;
    for (let i = 0; i < a.length; i++) { const it = a[i]; it.age += dt; if (it.age >= it.life) continue; a[w++] = it; draw(it, it.age / it.life, n++); }
    a.length = w; this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true;
  }
  put(i, o, r, g, b) { o.updateMatrix(); this.mesh.setMatrixAt(i, o.matrix); const c = this.mesh.instanceColor.array; c[i * 3] = r; c[i * 3 + 1] = g; c[i * 3 + 2] = b; }
}

export class FX {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group);
    this.parts = new Pool(new THREE.IcosahedronGeometry(1, 0), 900, this.group);
    this.rings = new Pool(new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2), 120, this.group);
    this.arcs = new Pool(new THREE.RingGeometry(0.45, 1, 24, 1, -0.9, 1.8).rotateX(-Math.PI / 2), 48, this.group);
    this.beams = new Pool(new THREE.BoxGeometry(1, 1, 1), 400, this.group);
  }
  /** burst of sparks. o: {n, speed, up, size, life, grav, grow, spread} */
  spark(x, y, z, color, o = {}) {
    _c.set(color ?? 0xffffff);
    const n = o.n ?? 5, sp = o.speed ?? 3, up = o.up ?? 2.5;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = sp * (0.4 + Math.random() * 0.8);
      this.parts.add({ x: x + (Math.random() - 0.5) * (o.spread ?? 0.2), y, z: z + (Math.random() - 0.5) * (o.spread ?? 0.2), vx: Math.cos(a) * s, vy: up * (0.3 + Math.random()), vz: Math.sin(a) * s, grav: o.grav ?? 9, s0: o.size ?? 0.08, s1: (o.size ?? 0.08) * (o.grow ?? 0.2), life: (o.life ?? 0.45) * (0.7 + Math.random() * 0.6), r: _c.r, g: _c.g, b: _c.b, spin: 6 + Math.random() * 6, drag: 0.5 });
    }
  }
  /** soft puff/flash that grows and fades */
  puff(x, y, z, color, size, life = 0.5, rise = 0.5) {
    _c.set(color ?? 0xffffff);
    this.parts.add({ x, y, z, vx: 0, vy: rise, vz: 0, grav: 0, s0: size * 0.2, s1: size * 0.5, life, r: _c.r * 0.45, g: _c.g * 0.45, b: _c.b * 0.45, spin: 1, drag: 1 });
  }
  /** particles that float upward (heal, upgrade stars, embers) */
  rise(x, y, z, color, o = {}) {
    _c.set(color);
    this.parts.add({ x: x + (Math.random() - 0.5) * (o.spread ?? 0.7), y, z: z + (Math.random() - 0.5) * (o.spread ?? 0.7), vx: (Math.random() - 0.5) * 0.3, vy: o.vy ?? 1.6, vz: (Math.random() - 0.5) * 0.3, grav: o.grav ?? 0, s0: o.size ?? 0.1, s1: (o.size ?? 0.1) * (o.grow ?? 0.3), life: (o.life ?? 0.9) * (0.7 + Math.random() * 0.6), r: _c.r, g: _c.g, b: _c.b, spin: 3, drag: 0.2 });
  }
  ring(x, z, r0, r1, color, life = 0.45, y = 0.08) {
    _c.set(color ?? 0xffffff); this.rings.add({ x, y, z, r0, r1, life, r: _c.r, g: _c.g, b: _c.b });
  }
  arc(x, z, face, range, color, life = 0.22) {
    _c.set(color ?? 0xffffff); this.arcs.add({ x, z, face, range, life, r: _c.r, g: _c.g, b: _c.b });
  }
  beam(ax, ay, az, bx, by, bz, color, life = 0.2, w = 0.07) {
    _c.set(color ?? 0xffffff); this.beams.add({ ax, ay, az, bx, by, bz, life, w, r: _c.r, g: _c.g, b: _c.b });
  }
  /** jagged bolt between two points */
  bolt(ax, ay, az, bx, by, bz, color, life = 0.22, w = 0.07, segs = 6, jit = 0.25) {
    let px = ax, py = ay, pz = az;
    for (let i = 1; i <= segs; i++) {
      const t = i / segs, last = i === segs;
      const nx = last ? bx : ax + (bx - ax) * t + (Math.random() - 0.5) * jit * 2, ny = last ? by : ay + (by - ay) * t, nz = last ? bz : az + (bz - az) * t + (Math.random() - 0.5) * jit * 2;
      this.beam(px, py, pz, nx, ny, nz, color, life, w); px = nx; py = ny; pz = nz;
    }
  }

  update(dt) {
    dt = Math.min(dt, 0.05);
    this.parts.update(dt, (p, u, i) => {
      p.vy -= p.grav * dt; const d = Math.max(0, 1 - p.drag * dt); p.vx *= d; p.vz *= d;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.03 && p.grav > 0) { p.y = 0.03; p.vy *= -0.3; }
      const s = p.s0 + (p.s1 - p.s0) * u, f = (1 - u) * (1 - u) * 0.9 + 0.1 * (1 - u);
      _o.position.set(p.x, p.y, p.z); _o.rotation.set(p.age * p.spin, p.age * p.spin * 1.3, 0); _o.scale.setScalar(Math.max(0.001, s));
      this.parts.put(i, _o, p.r * f, p.g * f, p.b * f);
    });
    this.rings.update(dt, (p, u, i) => {
      const e = 1 - (1 - u) * (1 - u), r = p.r0 + (p.r1 - p.r0) * e, f = (1 - u);
      _o.position.set(p.x, p.y, p.z); _o.rotation.set(0, 0, 0); _o.scale.set(r, 1, r);
      this.rings.put(i, _o, p.r * f, p.g * f, p.b * f);
    });
    this.arcs.update(dt, (p, u, i) => {
      const r = p.range * (0.75 + 0.35 * u), f = 1 - u;
      _o.position.set(p.x, 0.5, p.z); _o.rotation.set(0, -p.face, 0); _o.scale.set(r, 1, r);
      this.arcs.put(i, _o, p.r * f, p.g * f, p.b * f);
    });
    this.beams.update(dt, (p, u, i) => {
      _v.set(p.bx - p.ax, p.by - p.ay, p.bz - p.az); const len = Math.max(0.001, _v.length()); _v.multiplyScalar(1 / len);
      _q.setFromUnitVectors(_x, _v); const f = 1 - u;
      _o.position.set((p.ax + p.bx) / 2, (p.ay + p.by) / 2, (p.az + p.bz) / 2); _o.quaternion.copy(_q); _o.scale.set(len, p.w * (0.4 + 0.6 * f), p.w * (0.4 + 0.6 * f));
      this.beams.put(i, _o, p.r * f, p.g * f, p.b * f); _o.quaternion.identity();
    });
  }
}
