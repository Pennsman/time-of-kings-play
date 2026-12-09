// Time of Kings: shared behaviour factories and visual helpers for piece definitions (pieces.js, pieces2.js). No DOM/three.

export const rate = (p, base) => base / (1 + (p.buffs.rate || 0));
export const rng = (p) => 1 + (p.buffs.range || 0);

/** Proximity trap / minefield: when a ground enemy is within `trigger`, burst `boom` radius for stat dmg. */
export function mines({ mul = 1, trigger = 0.9, boom = 1.6, every = 0.5, charges = Infinity, recharge = 5, status = null, color = 0xffaa33 }) {
  return (g, p, dt) => {
    const m = p.mem;
    if (m.ch == null) { m.ch = charges; m.cd = 0; m.rt = 0; }
    m.cd -= dt;
    if (m.ch < charges) { m.rt += dt; if (m.rt >= recharge) { m.rt = 0; m.ch++; } }
    if (m.cd > 0 || m.ch <= 0) return;
    const tr = trigger * rng(p);
    let hit = false;
    for (const e of g.run.enemies) { if (e.dead || e.fly) continue; if (Math.hypot(e.x - p.x, e.z - p.z) - e.radius <= tr) { hit = true; break; } }
    if (!hit) return;
    m.cd = rate(p, every); m.ch -= 1;
    const R = boom * rng(p), d = g.stat(p, 'dmg') * mul;
    g.emit({ type: 'boom', x: p.x, z: p.z, r: R, color });
    for (const e of g.enemiesNear(p.x, p.z, R)) { if (e.fly) continue; g.damageEnemy(e, d, p, { color }); if (status && !e.dead) g.applyStatus(e, status); }
  };
}

/** Pulsing area: every `every` s hits (optional dmg) and applies a status to enemies within stats.range. */
export function aura({ every = 0.5, status = null, dmg = false, color = 0x88ccff, pulse = true, flyers = true }) {
  return (g, p, dt) => {
    const m = p.mem; m.cd = (m.cd ?? 0) - dt; if (m.cd > 0) return;
    const R = g.stat(p, 'range'), list = g.enemiesNear(p.x, p.z, R).filter(e => flyers || !e.fly);
    if (!list.length) { m.cd = 0.1; return; }
    m.cd = rate(p, every);
    const d = dmg ? g.stat(p, 'dmg') : 0;
    if (pulse) g.emit({ type: 'nova', x: p.x, z: p.z, r: R, color });
    for (const e of list) { if (d) g.damageEnemy(e, d, p, { color }); if (!e.dead && status) g.applyStatus(e, status); }
  };
}

/** Lightning: every `every` s strike the nearest enemy in stats.range, forking to `forks` neighbours at 60% dmg. */
export function strike({ every = 3, forks = 0, color = 0xfff27a, mul = 1 }) {
  return (g, p, dt) => {
    const m = p.mem; m.cd = (m.cd ?? 1) - dt; if (m.cd > 0) return;
    const t = g.nearestEnemy(p.x, p.z, g.stat(p, 'range')); if (!t) { m.cd = 0.15; return; }
    m.cd = rate(p, every);
    if (!p.def.attack && !g.spendMana(p)) return;
    const d = g.stat(p, 'dmg') * mul, seen = new Set([t]);
    g.emit({ type: 'zap', x: t.x, z: t.z, color }); g.damageEnemy(t, d, p, { color, pierceArmor: true });
    let cur = t;
    for (let i = 0; i < forks; i++) {
      let nx = null, nd = 3; for (const e of g.run.enemies) { if (e.dead || seen.has(e)) continue; const dd = Math.hypot(e.x - cur.x, e.z - cur.z); if (dd < nd) { nd = dd; nx = e; } }
      if (!nx) break; seen.add(nx); cur = nx; g.emit({ type: 'zap', x: nx.x, z: nx.z, color }); g.damageEnemy(nx, d * 0.6, p, { color, pierceArmor: true });
    }
  };
}

/** Retaliate + damage reduction when this piece is hit. */
export function thorns({ reduce = 0, mulDmg = 0.8, flat = 3 }) {
  return (g, p, src, dmg) => {
    if (src && src.def && src.maxHp !== undefined && !src.dead && !src.def.noThorns) g.damageEnemy(src, dmg * mulDmg + flat * (1 + 0.5 * (p.lvl - 1)), p, { color: 0x66cc44 });
    return dmg * (1 - reduce);
  };
}

export const merge = (...fs) => (g, p, dt) => { for (const f of fs) f(g, p, dt); };
export const pulseHeal = ({ every = 2, amt = 6 }) => (g, p, dt) => {
  const m = p.mem; m.cd = (m.cd ?? 0) - dt; if (m.cd > 0) return; m.cd = rate(p, every); const a = amt * (1 + 0.5 * (p.lvl - 1));
  for (const n of g.neighbors(p)) if (n.hp < n.maxHp) { g.healPiece(n, a); g.emit({ type: 'heal', x: n.x, z: n.z }); }
};

export const V = (shape, color, accent, h = 1, r = 0.45) => ({ shape, color, accent, h, r });
export const def = (id, name, icon, tier, kind, desc, vis, rest) => ({ id, name, icon, tier, kind, desc, vis, ...rest });
export const base = (cost) => ({ shop: true, cost: Math.round(cost * 1.5) }); // costs are 1.5x the original tuning

// ---- v2 helpers: dynamic buffs, souls, hooks (all defensive: the sim may lack a helper) ----
/** Set a dynamic percent buff `key` on piece p that survives recompute(): re-applied from `want` each call. `tag` separates sources. */
export function growBuff(p, key, want, tag = 'g', owner = p) {
  const m = owner.mem; const slot = m['_gb' + tag + p.uid] || (m['_gb' + tag + p.uid] = { ref: null, a: 0 });
  if (slot.ref !== p.buffs) { slot.ref = p.buffs; slot.a = 0; }
  p.buffs[key] = (p.buffs[key] || 0) - slot.a + want; slot.a = want;
}
/** Dynamic buff on every neighbour of `o`. */
export function nbrBuff(g, o, key, want, tag = 'n') { for (const n of g.neighbors(o)) growBuff(n, key, want, tag, o); }
export const addGold = (g, n) => { if (g.addGold) g.addGold(n); else { g.meta.gold += n; g.run.loot += n; } };
export const healKing = (g, n) => { if (g.healKing) g.healKing(n); else { const k = g.run.king; k.hp = Math.min(k.maxHp, k.hp + n); } };
export const rand = (g) => (g.rand ? g.rand() : 0.5);
export const addSouls = (g, n = 1) => { g.souls = (g.souls || 0) + n; };
export const distP = (p, e) => Math.hypot(e.x - p.x, e.z - p.z);
export const lv = (p, base) => base * (1 + 0.5 * (p.lvl - 1));
/** Re-entrancy guard for hooks that deal damage themselves. */
export const guard = (o, fn) => { const m = o.mem; if (m.busy) return; m.busy = true; try { fn(); } finally { m.busy = false; } };
/** Kill hook: souls gathered by a piece for any enemy dying within `r` of it (counts into o.mem.souls). */
export const soulKill = (r = 6) => (g, o, e) => { if (distP(o, e) <= r) o.mem.souls = (o.mem.souls || 0) + 1; };
/** Tick hook: damage buff from own souls (+ optional global g.souls share). */
export const soulPower = ({ per = 0.02, gper = 0, max = 0.6 }) => (g, o) => growBuff(o, 'dmg', Math.min(max, per * (o.mem.souls || 0) + gper * (g.souls || 0)), 'soul');
/** A timed area pulse that damages (stat dmg * mul) and applies a status. */
export function pulse({ every = 2, mul = 1, status = null, color = 0xaa66ff, first = 2, flyers = true, heal = 0 }) {
  return (g, p, dt) => {
    const m = p.mem; m.pc = (m.pc ?? first) - dt; if (m.pc > 0) return;
    const R = g.stat(p, 'range'), list = g.enemiesNear(p.x, p.z, R).filter(e => flyers || !e.fly);
    if (!list.length) { m.pc = 0.2; return; }
    m.pc = rate(p, every); const d = g.stat(p, 'dmg') * mul;
    g.emit({ type: 'nova', x: p.x, z: p.z, r: R, color });
    for (const e of list) { if (d) g.damageEnemy(e, d, p, { color }); if (!e.dead && status) g.applyStatus?.(e, status); }
    if (heal) g.healPiece(p, heal);
  };
}
