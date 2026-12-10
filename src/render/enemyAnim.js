// Enemy drawing and animation (plus the small walk/swing motion for player heroes).
// Nothing here touches the simulation: animation state is read off what the sim already tracks.
//   walk        position changes between frames
//   attack      the live enemy's cooldown counting down (wind-up) and jumping back up (strike)
//   abilities   the live enemy's ability timers (summon, stomp), or the rally 'nova' event
//   fuse        how close a suicide bomber is to its target
//   death       an enemy id that stops appearing in the frame
import * as THREE from 'three';
import { enemyRig, rigShader, MAT_ENEMY, MAT_ENEMY_GLOW, RIG_TIME } from './enemyModels.js?v=45ef186';
import { smearMaterial } from './timeSmear.js?v=45ef186';

const CAP = 320, CORPSE_CAP = 48, WINDUP = 0.4;
const SUMMON_MAX = { warlock: 5, necromancer: 6 };
const STOMPERS = { colossus: true, ogre: true };
const RALLY = { captain: 0xffd34d, shieldbearer: 0x8fd0ff };
const SUMMON_COLOR = { warlock: 0x66ff88, necromancer: 0x66ffcc };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (dt, rate) => 1 - Math.exp(-dt * rate);
const _o = new THREE.Object3D(), _c = new THREE.Color();
const MAT_ENEMY_SMEAR = smearMaterial(rigShader, 'tok-enemy-smear');
_o.rotation.order = 'YXZ'; // yaw first, then roll (x) and pitch (z) in the model's own frame

/** Attack curve after a hit lands: snaps from the wound-up pose to full extension, holds, recovers. */
function strikeCurve(t, from) {
  if (t < 0.08) return from + (-1 - from) * (t / 0.08);
  if (t < 0.2) return -1;
  return -1 + (t - 0.2) / 0.28;
}
const STRIKE_LEN = 0.48;

export class EnemyView {
  constructor(scene3d) {
    this.s3 = scene3d; this.game = scene3d.game;
    this.types = new Map(); this.states = new Map(); this.corpses = []; this.live = new Map();
    this.run = null; this.stamp = 0;
  }

  _type(defId) {
    let t = this.types.get(defId); if (t) return t;
    const def = this.game.data.enemies[defId] || { id: defId }, rig = enemyRig(def);
    const anim = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); anim.setUsage(THREE.DynamicDrawUsage);
    const color = () => { const a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3); a.setUsage(THREE.DynamicDrawUsage); return a; };
    const mk = (geo, mat) => {
      if (!geo) return null;
      const g = geo.clone(); g.setAttribute('aAnim', anim);
      const m = new THREE.InstancedMesh(g, mat, CAP);
      m.instanceColor = color(); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.visible = false;
      this.s3.scene.add(m); return m;
    };
    t = { id: defId, def, gait: rig.gait, top: rig.top, hover: def.fly || def.ai === 'flyer' ? 0.85 : 0, solid: mk(rig.solid, MAT_ENEMY), glow: mk(rig.glow, MAT_ENEMY_GLOW), smear: null, anim, n: 0 };
    if (t.solid) { // the time-stretch twin rides on the same instances
      const m = new THREE.InstancedMesh(t.solid.geometry, MAT_ENEMY_SMEAR, CAP);
      m.instanceMatrix = t.solid.instanceMatrix; m.instanceColor = t.solid.instanceColor; m.frustumCulled = false; m.count = 0; m.visible = false; m.renderOrder = 4;
      this.s3.scene.add(m); t.smear = m;
    }
    this.types.set(defId, t); return t;
  }

  /** Write one instance using the transform currently in _o. */
  _put(t, col, glow, phase, walk, att, cast) {
    if (t.n >= CAP) return;
    const i = t.n++; _o.updateMatrix();
    if (t.solid) { t.solid.setMatrixAt(i, _o.matrix); t.solid.setColorAt(i, col); }
    if (t.glow) { t.glow.setMatrixAt(i, _o.matrix); t.glow.setColorAt(i, _c.setRGB(glow, glow, glow)); }
    const a = t.anim.array; a[i * 4] = phase; a[i * 4 + 1] = walk; a[i * 4 + 2] = att; a[i * 4 + 3] = cast;
  }

  _newState(v, t) {
    return {
      type: t, x: v.x, z: v.z, hp: v.hp, face: v.face, phase: (v.id * 2.39) % 6.283, walk: 0, still: 9, rate: 0,
      cd: null, strike: -1, from: 0, att: 0, cast: 0, hold: 0, flash: 0, flinch: 0, squash: 0, fuse: 0, tick: 0,
      born: -9, summons: null, stomp: null, blinked: null, dist: 0, stamp: 0,
    };
  }

  /** Distance still to run before a suicide enemy reaches whatever it is going for. */
  _fuseGap(v) {
    let gap = Math.hypot(v.x, v.z) - 1.4;
    for (const p of this.game.run.pieces) { const d = Math.hypot(p.x - v.x, p.z - v.z) - 1.2; if (d < gap) gap = d; }
    return gap;
  }

  _think(s, v, L, dt, events) {
    const t = s.type, def = t.def, gait = t.gait, T = this.s3.time;
    const stun = !!v.stun, slow = !!v.slow;
    // ---- walking
    let d = Math.hypot(v.x - s.x, v.z - s.z); if (d > 1.2) d = 0; // blink / rewind jump
    s.still = d > 1e-4 ? 0 : s.still + dt;
    const moving = s.still < 0.09 && !stun;
    s.rate += ((moving ? Math.min(4, d / dt) : 0) - s.rate) * ease(dt, 8);
    s.walk += ((moving ? 1 : 0) - s.walk) * ease(dt, 12);
    if (gait.fly) s.phase += stun ? dt * 1.5 : dt * gait.flap * (slow ? 0.55 : 1);
    else s.phase += dt * Math.min(22, s.rate * gait.stride);
    s.x = v.x; s.z = v.z;
    let df = v.face - s.face; df = Math.atan2(Math.sin(df), Math.cos(df)); s.face += df * ease(dt, 14);
    // ---- damage
    const drop = s.hp - v.hp; s.hp = v.hp;
    s.flash = Math.max(0, s.flash - dt * 6); s.flinch = Math.max(0, s.flinch - dt * 6);
    if (drop > 0.01) { s.flash = 1; if (drop > Math.max(1.5, v.maxHp * 0.04)) s.flinch = 1; }
    s.squash = Math.max(0, s.squash - dt * 3.5);

    let wind = 0, cast = 0;
    if (L) {
      // ---- attacks: the cooldown jumps back up the instant a blow lands
      if (!def.suicide) {
        const cd = L.cd;
        if (s.cd !== null && cd > s.cd + 0.15 && cd > 0.5 / (def.rate || 1)) { s.strike = 0; s.from = Math.max(s.att, 0.7); }
        s.cd = cd;
        const engaged = def.ai === 'ranged' ? Math.hypot(v.x, v.z) < (def.range || 6) + 0.9 : s.walk < 0.5;
        if (!stun && engaged && cd > 0 && cd < WINDUP) wind = 1 - cd / WINDUP;
      }
      const mem = L.mem || {};
      if (def.id === 'assassin') { if (s.blinked === false && mem.blinked) s.born = T; s.blinked = !!mem.blinked; }
      if (SUMMON_MAX[def.id]) {
        const n = mem.n || 0;
        if (s.summons !== null && n > s.summons) s.hold = 0.7;
        else if (mem.sum !== undefined && mem.sum < 1.1 && n < SUMMON_MAX[def.id]) cast = clamp(1.1 - mem.sum, 0, 1);
        s.summons = n;
      }
      if (STOMPERS[def.id] && mem.st !== undefined) {
        if (s.stomp !== null && mem.st > s.stomp + 2) { s.strike = 0; s.from = 1; s.cast = 0; s.squash = 1; this.s3.shake(def.id === 'colossus' ? 0.2 : 0.1); }
        else if (mem.st < 0.9 && !stun && (def.id === 'colossus' || this.game.run.pieces.some(p => Math.hypot(p.x - v.x, p.z - v.z) < 2.4))) cast = clamp((0.9 - mem.st) / 0.6, 0, 1);
        s.stomp = mem.st;
      }
    }
    if (RALLY[def.id] && events) for (const ev of events) if (ev.type === 'nova' && ev.color === RALLY[def.id] && Math.hypot(ev.x - v.x, ev.z - v.z) < 0.6) s.hold = 0.45;
    if (s.hold > 0) { s.hold -= dt; cast = 1; }
    if (stun) cast = 0;
    s.cast += (cast - s.cast) * ease(dt, cast > s.cast ? 14 : 8);
    if (def.suicide) {
      s.fuse = L ? clamp(1 - this._fuseGap(v) / 2.6, 0, 1) : 0;
      s.cast = s.fuse; if (s.fuse > 0) s.tick += dt * (6 + s.fuse * 26);
    }
    // ---- arm pose
    if (s.strike >= 0 && !stun && L) {
      s.strike += dt;
      if (s.strike >= STRIKE_LEN) { s.strike = -1; s.att = 0; } else s.att = strikeCurve(s.strike, s.from);
    } else { s.strike = -1; s.att += (wind - s.att) * ease(dt, 14); }
  }

  _draw(s, v, dt) {
    const t = s.type, gait = t.gait, def = t.def, T = this.s3.time, fly = t.hover > 0;
    const up = Math.max(0, s.att), down = Math.max(0, -s.att), stun = !!v.stun;
    const dist = Math.hypot(v.x, v.z), f0 = clamp((15.6 - dist) / 5.5, 0, 1), fade = f0 * f0 * (3 - 2 * f0), dark = 0.08 + 0.92 * fade;

    let y = t.hover;
    if (fly) y += Math.sin(T * 2.4 + v.id * 1.3) * gait.bob - down * 0.28 + up * 0.12;
    else y += Math.abs(Math.sin(s.phase)) * gait.bob * s.walk;
    const lunge = down * gait.lunge - up * 0.05;
    const wobble = stun ? Math.sin(T * 9 + v.id) * 0.14 : 0;
    const pitch = -gait.lean * s.walk + up * gait.pitch * 0.5 - down * gait.pitch + s.flinch * (gait.heavy ? 0.06 : 0.22) + (gait.heavy ? s.cast * 0.14 : 0);
    const roll = Math.sin(s.phase) * (fly ? gait.roll * 0.3 : gait.roll * s.walk) + wobble;
    let sy = 1 - s.squash * 0.16 + (fly || s.walk > 0.1 ? 0 : Math.sin(T * 2.2 + v.id) * 0.015), sxz = 1 + s.squash * 0.1;
    if (s.fuse > 0.05) { const k = Math.sin(s.tick) * 0.07 * s.fuse; sxz += s.fuse * 0.08 + k; sy += s.fuse * 0.04 - k; }

    // rising out of the ground (summoned) or popping into view (blink)
    const age = (T - s.born) / 0.5;
    if (age >= 0 && age < 1) { const k = 1 - (1 - age) * (1 - age); y -= (1 - k) * t.top * (fly ? 0.4 : 0.8); sxz *= 0.55 + 0.45 * k; sy *= 0.7 + 0.3 * k + Math.sin(age * Math.PI) * 0.2; }

    _o.position.set(v.x + Math.cos(s.face) * lunge, y, v.z + Math.sin(s.face) * lunge);
    _o.rotation.set(roll, -s.face + wobble * 0.8, pitch);
    _o.scale.set(sxz, sy, sxz);

    const hit = s.flash;
    let r = 1 + hit * 1.6, g = 1 + hit * 0.9, b = 1 + hit * 0.9;
    if (v.curse) { r *= 0.85; g *= 0.65; b *= 1.3; }
    if (v.bleed > 0) { r *= 1.2; g *= 0.75; b *= 0.75; }
    if (v.poison > 0) { r *= 0.75; g *= 1.2; b *= 0.75; }
    if (v.burn) { const k = 0.5 + 0.5 * Math.sin(T * 17 + v.id); r *= 1.2 + k * 0.3; g *= 0.95; b *= 0.7; }
    if (v.slow) { r *= 0.75; g *= 0.95; b *= 1.4; }
    if (stun) { r *= 1.3; g *= 1.25; b *= 0.7; }
    if (s.fuse > 0.05 && Math.sin(s.tick) > 0.2) { r *= 1 + s.fuse * 1.8; g *= 1 + s.fuse * 0.5; }
    _c2.setRGB(dark * r, dark * g, dark * b);
    this._put(t, _c2, 0.3 + 0.7 * fade, s.phase, gait.fly ? 1 : s.walk, s.att, s.cast);

    const fx = this.s3.fx;
    if (stun && Math.random() < dt * 5) fx.rise(v.x, y + t.top + 0.1, v.z, 0xffe860, { size: 0.07, vy: 0.2, life: 0.4, spread: 0.45 });
    if (s.cast > 0.35 && SUMMON_COLOR[def.id] && Math.random() < dt * 22) { const a = Math.random() * 6.283; fx.rise(v.x + Math.cos(a) * 0.9, 0.05, v.z + Math.sin(a) * 0.9, SUMMON_COLOR[def.id], { size: 0.09, vy: 1.5, life: 0.7, spread: 0.1 }); }
    return fade;
  }

  _drawCorpse(c) {
    const s = c.s, t = s.type, gait = t.gait, u = c.t / c.dur, fall = Math.min(1, u * 1.7), late = clamp((u - 0.65) / 0.35, 0, 1);
    let y = 0, pitch = 0, roll = 0, yaw = -s.face, sx = 1, sy = 1;
    if (t.id === 'wraith') { y = t.hover + u * 0.9; sx = 1 - u; sy = 1 + u * 0.6; yaw += u * 4; }
    else if (t.hover > 0) { y = t.hover * (1 - u * u) - late * 0.2; roll = u * 3.5; pitch = -u * 1.2; sx = sy = 1 - late * 0.6; }
    else if (gait.heavy) { y = -u * u * t.top * 0.45; sy = 1 - u * 0.55; sx = 1 + u * 0.12; pitch = Math.sin(c.t * 34) * 0.05 * (1 - u) - u * 0.35; }
    else { pitch = fall * fall * 1.5; roll = fall * (c.side * 0.35); y = Math.sin(fall * Math.PI) * 0.22 - late * 0.35; sx = sy = 1 - late * 0.45; }
    _o.position.set(s.x, y, s.z); _o.rotation.set(roll, yaw, pitch); _o.scale.set(Math.max(0.01, sx), Math.max(0.01, sy), Math.max(0.01, sx));
    const k = Math.max(0.15, 1 - u * 0.8), flash = Math.max(0, 1 - c.t * 8);
    _c2.setRGB(k + flash * 1.8, k * 0.85 + flash, k * 0.85 + flash);
    this._put(t, _c2, Math.max(0, 1 - u * 1.4), s.phase, 0, 0.8 * (1 - u), 0);
  }

  /** Draw every enemy in `view`. events = this frame's sim events (null while rewinding). */
  sync(view, dt, rewinding, events) {
    const game = this.game, T = this.s3.time;
    const fresh = game.run !== this.run;
    if (fresh) { this.run = game.run; this.states.clear(); this.corpses.length = 0; }
    if (rewinding) this.corpses.length = 0;
    RIG_TIME.value = T;
    this.live.clear(); if (!rewinding) for (const e of game.run.enemies) this.live.set(e.id, e);
    for (const t of this.types.values()) t.n = 0;
    const stamp = ++this.stamp, blobs = this.s3.blobs, bars = this.s3.bars; let nb = 0;
    const blob = (x, z, rad) => { if (nb >= blobs.instanceMatrix.count) return; _o.position.set(x, 0.03, z); _o.rotation.set(0, 0, 0); _o.scale.set(rad, 1, rad); _o.updateMatrix(); blobs.setMatrixAt(nb++, _o.matrix); };

    for (const v of view.enemies) {
      const t = this._type(v.def); if (t.n >= CAP) continue;
      let s = this.states.get(v.id);
      if (!s) { s = this._newState(v, t); this.states.set(v.id, s); if (!fresh && !rewinding && Math.hypot(v.x, v.z) < 12.5) s.born = T; }
      s.stamp = stamp;
      this._think(s, v, this.live.get(v.id), dt, events);
      const fade = this._draw(s, v, dt);
      const def = t.def, rad = (def.radius ?? 0.35) * 1.5 * (t.hover > 0 ? 0.7 : 1);
      blob(v.x, v.z, rad);
      if (v.hp < v.maxHp * 0.999 && bars.length < bars.cap) bars.push({ x: v.x, y: t.hover + t.top + 0.2, z: v.z, w: Math.max(0.55, (def.radius ?? 0.35) * 1.8), f: Math.max(0, v.hp / v.maxHp), c: 0xff5a4a, c2: 0xff5a4a, a: fade });
    }

    // whoever vanished since last frame just died
    for (const [id, s] of this.states) {
      if (s.stamp === stamp) continue;
      this.states.delete(id);
      if (rewinding || !events) continue;
      // a bomber that reached its target blew up (the boom effect covers it); one that was shot down falls
      if (s.type.def.suicide && !events.some(ev => ev.type === 'die' && ev.def === s.type.id && Math.hypot(ev.x - s.x, ev.z - s.z) < 1.5)) continue;
      if (this.corpses.length >= CORPSE_CAP) this.corpses.shift();
      this.corpses.push({ s, t: 0, dur: s.type.gait.heavy ? (s.type.id === 'colossus' ? 1.6 : 1.1) : 0.65, side: id % 2 ? 1 : -1 });
    }
    let w = 0;
    for (const c of this.corpses) {
      c.t += dt; if (c.t >= c.dur) continue;
      this.corpses[w++] = c; this._drawCorpse(c);
      blob(c.s.x, c.s.z, (c.s.type.def.radius ?? 0.35) * 1.5 * (1 - c.t / c.dur));
    }
    this.corpses.length = w;

    blobs.count = nb; blobs.instanceMatrix.needsUpdate = true;
    for (const t of this.types.values()) {
      for (const m of [t.solid, t.glow]) if (m) { m.count = t.n; m.visible = t.n > 0; if (t.n) { upload(m.instanceMatrix, t.n * 16); upload(m.instanceColor, t.n * 3); } }
      if (t.smear) { t.smear.count = t.n; t.smear.visible = t.n > 0; }
      if (t.n) upload(t.anim, t.n * 4);
    }
  }
}
const _c2 = new THREE.Color();
/** Re-upload only the instances in use. */
function upload(attr, count) { attr.clearUpdateRanges(); attr.addUpdateRange(0, count); attr.needsUpdate = true; }

/**
 * Walk bob and attack motion for a player hero. u = the piece group's userData, m = its model, p = the live
 * runtime piece (or undefined), yaw = the facing the scene already smoothed, moved = distance it travelled this frame.
 */
export function animateHero(game, u, m, p, yaw, moved, dt) {
  const melee = u.def.attack?.type === 'melee';
  u.still = moved > 0.004 ? 0 : (u.still ?? 9) + dt;
  u.walk = (u.walk || 0) + ((u.still < 0.09 ? 1 : 0) - (u.walk || 0)) * ease(dt, 12);
  u.phase = (u.phase || 0) + dt * 12 * u.walk;
  if (p && game.run.t > 0 && u.def.attack && u.def.attack.type !== 'heal') {
    if (u.cd != null && p.cd > u.cd + 0.12 && p.cd > 0.4 / Math.max(0.05, game.stat(p, 'rate') || 1)) u.swing = 0;
    u.cd = p.cd;
  } else u.cd = null;
  let k = 0; // +1 drawn back, -1 followed through
  if (u.swing != null) {
    u.swing += dt;
    const s = u.swing;
    if (s >= 0.36) u.swing = null;
    else if (s < 0.06) k = s / 0.06;
    else if (s < 0.13) k = 1 - 2 * (s - 0.06) / 0.07;
    else k = -1 + (s - 0.13) / 0.23;
  }
  const hit = Math.max(0, -k), back = Math.max(0, k);
  const twist = melee ? hit * 0.75 - back * 0.55 : 0;
  const lunge = melee ? hit * 0.24 - back * 0.07 : -hit * 0.09;
  const pitch = melee ? back * 0.1 - hit * 0.16 : hit * 0.08;
  m.rotation.order = 'YXZ';
  m.rotation.set(Math.sin(u.phase) * 0.09 * u.walk, yaw + twist, pitch - 0.06 * u.walk);
  m.position.set(Math.cos(yaw) * lunge, Math.abs(Math.sin(u.phase)) * 0.13 * u.walk, -Math.sin(yaw) * lunge);
}
