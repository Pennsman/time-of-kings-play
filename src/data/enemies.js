// Time of Kings: the 10 enemy types (tier 1..10). Deterministic only: no Math.random / Date.
import * as H from '../sim/hex.js?v=2804bbf';

const PIECE_R = 0.72; // mirrors sim.js

/** Explode a sapper at its current position: hurts pieces nearby (most on the one it hit) and the king if close. */
function sapperBlast(g, e, hitPiece) {
  const def = e.def, r = def.splash || 1.7;
  for (const q of g.piecesNear(e.x, e.z, r)) g.damagePiece(q, q === hitPiece ? def.dmg * def.vsPieces : def.dmg * def.vsPieces * 0.5, e);
  if (Math.hypot(e.x, e.z) <= r + 0.9) g.damageKing(def.dmg * 0.5, e);
  g.emit({ type: 'boom', x: e.x, z: e.z, r, color: def.vis.color });
  e.dead = true;
}

export const enemies = {
  raider: {
    id: 'raider', name: 'Raider', tier: 1, icon: '🗡️',
    vis: { shape: 'cylinder', color: 0xaa3322, accent: 0xffcc66, h: 0.9, r: 0.3 },
    hp: 20, speed: 1.6, dmg: 5, rate: 1, radius: 0.35, bounty: 2, ai: 'melee', windup: 0.6,
    desc: 'Cheap foot soldier. Marches straight at the king and hacks at anything in the way.',
  },

  slinger: {
    id: 'slinger', name: 'Slinger', tier: 2, icon: '🪃',
    vis: { shape: 'cone', color: 0xc98a2b, accent: 0x5a3a12, h: 0.85, r: 0.3 },
    hp: 16, speed: 1.4, dmg: 4, rate: 0.9, range: 5, radius: 0.33, bounty: 3, ai: 'ranged', projSpeed: 10, projKind: 'bolt',
    desc: 'Stops at a distance and flings stones at the king (or the nearest piece).',
  },

  brute: {
    id: 'brute', name: 'Brute', tier: 3, icon: '🪓',
    vis: { shape: 'box', color: 0x6b2d2d, accent: 0xb0b0b0, h: 1.3, r: 0.55 },
    hp: 95, speed: 0.95, dmg: 12, rate: 0.7, radius: 0.55, bounty: 6, ai: 'melee', armor: 0.2, vsPieces: 1.6, windup: 1.0,
    desc: 'Slow armoured tank. Shrugs off light hits and smashes walls 60% harder.',
  },

  assassin: {
    id: 'assassin', name: 'Assassin', tier: 4, icon: '🥷',
    vis: { shape: 'prism', color: 0x2a2a3e, accent: 0xd33a8a, h: 0.95, r: 0.28 },
    hp: 28, speed: 3.0, dmg: 13, rate: 1.1, radius: 0.3, bounty: 8, ai: 'dash', windup: 0.3,
    desc: 'Ignores walls and blinks the last stretch to stab the king. Fragile: guard the king.',
    act(g, e) {
      const dk = Math.hypot(e.x, e.z);
      if (!e.mem.blinked && dk < 6) { // one blink forward, with a telegraph flash at the old position
        e.mem.blinked = true;
        g.emit({ type: 'nova', x: e.x, z: e.z, r: 0.8, color: 0xd33a8a });
        const k = Math.max(0, dk - 2.2) / (dk || 1);
        e.x -= e.x * k; e.z -= e.z * k;
        g.emit({ type: 'nova', x: e.x, z: e.z, r: 0.8, color: 0xd33a8a });
        e.cd = Math.max(e.cd, 0.35);
      }
      return false;
    },
  },

  mage: {
    id: 'mage', name: 'Mage', tier: 5, icon: '🧙',
    vis: { shape: 'cone', color: 0x7a3fd1, accent: 0x9ff, h: 1.2, r: 0.35 },
    hp: 42, speed: 1.2, dmg: 13, rate: 0.5, range: 6.5, radius: 0.35, bounty: 11, ai: 'ranged', splash: 1.5, projSpeed: 7, projKind: 'lob',
    desc: 'Lobs fireballs with splash damage: punishes clusters of pieces around the king.',
  },

  sapper: {
    id: 'sapper', name: 'Sapper', tier: 6, icon: '💣',
    vis: { shape: 'sphere', color: 0x3d3d3d, accent: 0xff8a1a, h: 0.7, r: 0.38 },
    hp: 34, speed: 2.3, dmg: 30, rate: 1, radius: 0.38, bounty: 12, ai: 'melee', suicide: true, splash: 1.7, vsPieces: 1.5, windup: 0.4,
    desc: 'Runs at the nearest piece (walls too) and blows up, damaging everything adjacent.',
    act(g, e) {
      const sp = e.def.speed * (e.slowUntil > g.run.t ? e.slowMul : 1);
      const dk = Math.hypot(e.x, e.z);
      let tgt = null, bd = 1e9;
      for (const p of g.run.pieces) { const d = Math.hypot(p.x - e.x, p.z - e.z); if (d < bd) { bd = d; tgt = p; } }
      const usePiece = !!tgt && bd < dk + 1.5; // prefer a piece unless the king is clearly closer
      const tx = usePiece ? tgt.x : 0, tz = usePiece ? tgt.z : 0;
      const hitR = (usePiece ? PIECE_R : 0.9) + e.radius + 0.1;
      const d = Math.hypot(tx - e.x, tz - e.z);
      e.face = Math.atan2(tz - e.z, tx - e.x);
      if (d <= hitR) { sapperBlast(g, e, usePiece ? tgt : null); return true; }
      const step = Math.min(d - hitR + 0.01, sp * (1 / 30));
      e.x += (tx - e.x) / d * step; e.z += (tz - e.z) / d * step;
      return true;
    },
  },

  wraith: {
    id: 'wraith', name: 'Wraith', tier: 7, icon: '👻',
    vis: { shape: 'orb', color: 0x8fd8e8, accent: 0xffffff, h: 1.1, r: 0.4 },
    hp: 60, speed: 2.0, dmg: 10, rate: 1.1, radius: 0.4, bounty: 14, ai: 'flyer', fly: true, windup: 0.5,
    desc: 'Flies over walls in a weaving path. Ground-only attackers cannot touch it.',
    act(g, e) {
      const dk = Math.hypot(e.x, e.z);
      if (dk > 2.5) { // weave sideways
        const w = Math.sin(g.run.t * 3.2 + e.id * 1.7) * 1.1 / 30;
        e.x += (-e.z / dk) * w; e.z += (e.x / dk) * w;
      }
      return false;
    },
  },

  captain: {
    id: 'captain', name: 'Captain', tier: 8, icon: '🛡️',
    vis: { shape: 'box', color: 0x2f5d8a, accent: 0xffd34d, h: 1.5, r: 0.5 },
    hp: 170, speed: 1.1, dmg: 14, rate: 0.9, radius: 0.5, bounty: 22, ai: 'melee', armor: 0.25, shield: 40, vsPieces: 1.3, windup: 0.8,
    desc: 'Armoured and shielded. Rallies every ally nearby: heals them and refreshes their shields.',
    act(g, e, dt) {
      e.mem.t = (e.mem.t || 0) - dt;
      if (e.mem.t <= 0) {
        e.mem.t = 1;
        let any = false;
        for (const a of g.enemiesNear(e.x, e.z, 3.5)) {
          if (a === e || a.dead) continue;
          a.hp = Math.min(a.maxHp, a.hp + 3 + a.maxHp * 0.02);
          a.shield = Math.min(14, a.shield + 7);
          any = true;
        }
        if (any) g.emit({ type: 'nova', x: e.x, z: e.z, r: 3.5, color: 0xffd34d });
      }
      return false;
    },
  },

  warlock: {
    id: 'warlock', name: 'Warlock', tier: 9, icon: '🔮',
    vis: { shape: 'prism', color: 0x4b1a66, accent: 0x66ff88, h: 1.5, r: 0.42 },
    hp: 130, speed: 1.0, dmg: 20, rate: 0.55, range: 7, radius: 0.42, bounty: 30, ai: 'ranged', splash: 1.0, projSpeed: 8, projKind: 'orb', armor: 0.1,
    desc: 'Casts hexed bolts from afar and every few seconds summons a pair of raiders at its feet.',
    act(g, e, dt) {
      e.mem.sum = (e.mem.sum ?? 3) - dt;
      if (e.mem.sum <= 0 && (e.mem.n || 0) < 5 && g.run.enemies.length < 180) {
        e.mem.sum = 6; e.mem.n = (e.mem.n || 0) + 1;
        const base = Math.atan2(e.z, e.x);
        for (let i = 0; i < 2; i++) {
          g.spawn({ t: 0, id: 'raider', ang: base });
          const s = g.run.enemies[g.run.enemies.length - 1];
          const a = base + (i ? 0.9 : -0.9);
          s.x = e.x + Math.cos(a) * 0.9; s.z = e.z + Math.sin(a) * 0.9; s.cd = 0.8;
        }
        g.emit({ type: 'boom', x: e.x, z: e.z, r: 1.4, color: 0x66ff88 });
      }
      return false;
    },
  },

  colossus: {
    id: 'colossus', name: 'Colossus', tier: 10, icon: '🗿',
    vis: { shape: 'box', color: 0x5a5560, accent: 0xff5522, h: 2.6, r: 0.95 },
    hp: 1100, speed: 0.7, dmg: 40, rate: 0.5, radius: 0.95, bounty: 140, ai: 'melee', armor: 0.3, splash: 2.2, vsPieces: 1.2, windup: 1.5,
    desc: 'Boss. Armoured giant whose stomps crack the ground: pieces in 3 cells take damage every few seconds.',
    act(g, e, dt) {
      e.mem.st = (e.mem.st ?? 4) - dt;
      if (e.mem.st <= 0) {
        e.mem.st = 4.5;
        for (const p of g.piecesNear(e.x, e.z, 2.6)) g.damagePiece(p, 22, e);
        if (Math.hypot(e.x, e.z) < 2.6 + 0.9) g.damageKing(10, e);
        g.emit({ type: 'nova', x: e.x, z: e.z, r: 2.6, color: 0xff5522 });
      }
      return false;
    },
  },

  // ---- v2 additions (tiers share numbers with older types of similar strength) ----
  shieldbearer: {
    id: 'shieldbearer', name: 'Shieldbearer', tier: 4, icon: '🔰',
    vis: { shape: 'box', color: 0x3b6a7a, accent: 0xcfe8f0, h: 1.2, r: 0.5 },
    hp: 90, speed: 1.1, dmg: 9, rate: 0.8, radius: 0.5, bounty: 10, ai: 'melee', armor: 0.15, shield: 25, vsPieces: 1.3, windup: 0.8,
    desc: 'Tower shield held high: every second it hands allies within 4 a shield (up to 18). Kill it first.',
    act(g, e, dt) {
      e.mem.t = (e.mem.t ?? 0.6) - dt;
      if (e.mem.t <= 0) {
        e.mem.t = 1.2; let any = false;
        for (const a of g.enemiesNear(e.x, e.z, 3.8)) { if (a === e || a.dead) continue; if (a.shield < 18) { a.shield = Math.min(18, a.shield + 8); any = true; } }
        if (any) g.emit({ type: 'nova', x: e.x, z: e.z, r: 3.8, color: 0x8fd0ff });
      }
      return false;
    },
  },

  bomber: {
    id: 'bomber', name: 'Bomber', tier: 6, icon: '🎈',
    vis: { shape: 'orb', color: 0x7a3a2a, accent: 0xffaa33, h: 1.2, r: 0.42 },
    hp: 40, speed: 2.0, dmg: 24, rate: 1, radius: 0.38, bounty: 13, ai: 'flyer', fly: true, suicide: true, splash: 1.9, vsPieces: 1.6, windup: 0.4,
    desc: 'Flying bomb. Soars over walls to the nearest piece (or the king) and bursts, hurting everything around it. Only ranged and anti-air hits can stop it.',
    act(g, e) {
      const dk = Math.hypot(e.x, e.z);
      let tgt = null, bd = 1e9;
      for (const p of g.run.pieces) { const d = Math.hypot(p.x - e.x, p.z - e.z); if (d < bd) { bd = d; tgt = p; } }
      const usePiece = !!tgt && bd < dk + 1.5;
      const tx = usePiece ? tgt.x : 0, tz = usePiece ? tgt.z : 0;
      const hitR = (usePiece ? PIECE_R : 0.9) + e.radius + 0.1;
      const d = Math.hypot(tx - e.x, tz - e.z), sp = e.def.speed * (e.slowUntil > g.run.t ? e.slowMul : 1);
      e.face = Math.atan2(tz - e.z, tx - e.x);
      if (d <= hitR) { sapperBlast(g, e, usePiece ? tgt : null); return true; }
      const step = Math.min(d - hitR + 0.01, sp * (1 / 30));
      e.x += (tx - e.x) / d * step; e.z += (tz - e.z) / d * step;
      return true;
    },
  },

  necromancer: {
    id: 'necromancer', name: 'Necromancer', tier: 8, icon: '☠️',
    vis: { shape: 'cone', color: 0x2c2b3a, accent: 0x66ffcc, h: 1.45, r: 0.4 },
    hp: 85, speed: 0.95, dmg: 12, rate: 0.5, range: 7, radius: 0.38, bounty: 24, ai: 'ranged', splash: 0.8, projSpeed: 8, projKind: 'orb', armor: 0.1,
    desc: 'Hangs back and hurls death bolts, raising a pair of weakened raiders from the ground every 7 seconds (up to 6 times).',
    act(g, e, dt) {
      e.mem.sum = (e.mem.sum ?? 4) - dt;
      if (e.mem.sum <= 0 && (e.mem.n || 0) < 6 && g.run.enemies.length < 180) {
        e.mem.sum = 7; e.mem.n = (e.mem.n || 0) + 1;
        const base = Math.atan2(e.z, e.x);
        for (let i = 0; i < 2; i++) {
          g.spawn({ t: 0, id: 'raider', ang: base, hpMul: 0.7 });
          const s = g.run.enemies[g.run.enemies.length - 1];
          const a = base + (i ? 1.1 : -1.1);
          s.x = e.x + Math.cos(a) * 0.9; s.z = e.z + Math.sin(a) * 0.9; s.cd = 0.8;
        }
        g.emit({ type: 'boom', x: e.x, z: e.z, r: 1.4, color: 0x66ffcc });
      }
      return false;
    },
  },

  ogre: {
    id: 'ogre', name: 'Ogre', tier: 9, icon: '👹',
    vis: { shape: 'box', color: 0x7a5a3a, accent: 0xd9b26f, h: 1.9, r: 0.7 },
    hp: 420, speed: 0.85, dmg: 26, rate: 0.6, radius: 0.72, bounty: 34, ai: 'melee', armor: 0.15, splash: 1.6, vsPieces: 2.2, windup: 1.2,
    desc: 'Siege brute. Smashes walls more than twice as hard as other foes and slams the ground every 6 seconds, cracking nearby pieces.',
    act(g, e, dt) {
      e.mem.st = (e.mem.st ?? 5) - dt;
      if (e.mem.st <= 0) {
        const near = g.piecesNear(e.x, e.z, 2.2);
        if (near.length) { e.mem.st = 6; for (const p of near) g.damagePiece(p, 14, e); g.emit({ type: 'nova', x: e.x, z: e.z, r: 2.2, color: 0xd9b26f }); } else e.mem.st = 0.5;
      }
      return false;
    },
  },
};

export const enemyOrder = Object.values(enemies).sort((a, b) => a.tier - b.tier).map(d => d.id);
