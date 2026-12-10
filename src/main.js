// Time of Kings: bootstrap, phase machine, fixed-step loop, rewind choreography, persistence.
import { Game, DT } from './sim/sim.js?v=51cd872';
import { loadProfile, CHESTS } from './sim/profile.js?v=51cd872';
import { data } from './data/index.js?v=51cd872';
import { Scene3D } from './render/scene.js?v=51cd872';
import { UI } from './ui/ui.js?v=51cd872';

const SAVE_KEY = 'timeofkings.v3';
const PROFILE_KEY = 'timeofkings.meta.v1'; // kings' levels, cards, chests: survives new games
const hasKings = () => Object.keys(data.kings || {}).length > 0 && typeof game.chooseKing === 'function';
const needKing = () => hasKings() && !game.meta.king;
const FAST = 3; // speed while the fast-forward button is held
const WIND_TIME = 2, UNWIND_TIME = 0.5; // hold Start this long to set time going; let go early and it runs back
const SLOW_TIME = 1.25, FELL_TIME = 1.6, HANG_TIME = 0.5; // tap -> halt, hang, then the rewind swings back

const canvas = document.getElementById('view');
let stored = null;
try { stored = JSON.parse(localStorage.getItem(PROFILE_KEY)); } catch { /* unreadable: start fresh */ }
const game = new Game(data, { profile: loadProfile(stored) });

// ---- load save (importMeta calls newRun; meta.shop is stored) ----
function sanitize(m) {
  const P = data.pieces;
  m.layout = (m.layout || []).filter((l) => P[l.id]);
  m.bench = [];
  if (Array.isArray(m.shop)) m.shop = m.shop.map((id) => (id && P[id] ? id : null)); else delete m.shop;
  if (!(m.round >= 1)) m.round = 1;
  const K = data.kings || {}, R = data.relics || {}, B = data.boons || {};
  if (m.king && !K[m.king]) m.king = null;
  m.relics = (m.relics || []).filter((r) => R[r.id]);
  m.boons = (m.boons || []).filter((b) => B[b.id]);
  if (m.offer) { const pool = m.offer.type === 'relic' ? R : B; m.offer.choices = (m.offer.choices || []).filter((id) => pool[id]); if (!m.offer.choices.length) m.offer = null; }
  return m;
}
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) { game.importMeta(sanitize(JSON.parse(raw))); if (!game.meta.shop.some(Boolean) && !game.meta.rolls) game.rollShop(); }
} catch (err) { console.warn('save ignored', err); }

const scene = new Scene3D(canvas, game);

// ---- state ----
let phase = 'plan';       // plan | winding | unwinding | run | paused | slowing | hang | rewinding
let speed = 1, acc = 0, last = performance.now();
let slowT = 0, slowDur = SLOW_TIME, fell = false, chargedShown = false;
let rewT = 0, rewDur = 2.2, rewFrames = [], saveT = 0, hangT = 0;
let windT = 0, windSnap = null, windFrames = [], windToasts = [], unwindT = 0, unwindFrom = 0;

// while Start is held the fight is not committed yet, so the save keeps the board as it was
function save() { try { localStorage.setItem(PROFILE_KEY, JSON.stringify(game.profile)); localStorage.setItem(SAVE_KEY, JSON.stringify(windSnap || game.exportMeta())); } catch { /* storage full or blocked */ } }

const ctrl = {
  save,
  /** Start is held down (true) or let go (false). Time speeds up for WIND_TIME, then the fight is locked in. */
  holdStart(on) {
    if (!on) { if (phase === 'winding') { phase = 'unwinding'; unwindT = 0; unwindFrom = windT / WIND_TIME; if (windT < 0.35) ui.toast('Hold Start for 2 seconds'); } return; }
    if (phase !== 'plan') return;
    if (needKing()) return ui.toast('Choose a king first', true);
    if (game.meta.offer) { ui.offerDismissed = false; return ui.toast('Pick your reward first', true); }
    windSnap = game.exportMeta(); windT = 0; windFrames = [game.frame()]; windToasts = []; acc = 0; chargedShown = false; phase = 'winding';
  },
  togglePause() { if (phase === 'run') phase = 'paused'; else if (phase === 'paused') phase = 'run'; },
  fast(on) { speed = on ? FAST : 1; },
  hourglass() {
    if (needKing() || (phase !== 'run' && phase !== 'paused') || !game.charged() || game.run.over) return;
    ui.cancelAll(); game.run.invuln = true; startSlow(false);
  },
  newGame() {
    const fresh = new Game(data).exportMeta();
    phase = 'plan'; acc = 0; chargedShown = false; fell = false;
    windSnap = null; windFrames = [];
    ui.cancelAll();
    game.importMeta(fresh);
    document.body.classList.remove('slowing', 'rewinding');
    ui.kingBanner = ''; ui.kingSel = null; ui.offerSig = ''; ui.sigs.own = '';
    save(); ui.toast('New game started');
  },
};

const ui = new UI({ game, scene, canvas, root: document.getElementById('ui'), ctrl });

// toast on combines (the sim emits 'combine' events when pieces merge)
const origEmit = game.emit.bind(game);
const news = (text) => { if (phase === 'winding') windToasts.push(text); else ui.toast(text); }; // held back until the fight is locked in
game.emit = (e) => {
  if (e && e.type === 'eat') { const l = game.meta.layout.find((x) => x.uid === e.uid); news(`${data.pieces[e.food]?.icon || ''} ${data.pieces[l?.id]?.name || 'A hero'} ate ${data.pieces[e.food]?.name || e.food}`); ui.refresh(true); }
  if (e && e.type === 'devour') { const d = data.pieces[e.id]; news(`👄 The king ate ${d?.icon || ''} ${d?.name || e.id}`); ui.refresh(true); }
  if (e && e.type === 'combine') { const d = data.pieces[e.id]; ui.toast(`✨ Combined: ${d?.icon || ''} ${d?.name || e.id}`); ui.refresh(true); }
  origEmit(e);
};

function lockIn() {
  phase = 'run'; windSnap = null; windFrames = [];
  ui.banner(`Round ${game.meta.round}`, '', 2400, `Survive ${game.target()} seconds`);
  for (const t of windToasts) ui.toast(t);
}

/** Start was released early: put the board back exactly as it was. */
function abortWind() {
  game.meta = windSnap; windSnap = null; windFrames = [];
  game.newRun(); phase = 'plan'; acc = 0;
  ui.cancelAll(); ui.sigs = {}; ui.refresh(true);
}

function startSlow(didFall) {
  fell = didFall; phase = 'slowing'; slowT = 0; slowDur = didFall ? FELL_TIME : SLOW_TIME;
  document.body.classList.add('slowing');
  if (didFall) ui.banner('THE KING FELL', 'bad', 2200, 'Everything unravels…');
  else ui.banner('⏳ Time bends…', '', 1400);
}

function startHang() {
  const fr = game.run.frames.slice(), cur = game.frame();
  if (!fr.length || fr[fr.length - 1].t < cur.t) fr.push(cur);
  rewFrames = fr; hangT = 0; phase = 'hang';
}
function startRewind() {
  rewT = 0; rewDur = Math.min(3.4, 1.7 + rewFrames.length / 400);
  phase = 'rewinding';
  document.body.classList.remove('slowing'); document.body.classList.add('rewinding');
}

function finishRewind() {
  const res = game.rewind();
  document.body.classList.remove('rewinding');
  phase = 'plan'; acc = 0; chargedShown = false;
  save();
  ui.cancelAll();
  if (res.reset) { ui.kingBanner = `The king fell in round ${res.reached}. Best: round ${res.best.round}. Choose a king to try again.`; ui.sigs.own = ''; ui.banner('THE KING IS DEAD', 'bad', 3200, `Round ${res.reached} · best ${res.best.round}`); }
  else if (game.meta.won) { ui.banner('VICTORY', 'good', 3200, 'The king endures'); ui.showVictory(); }
  else {
    const w = res.rewards;
    if (w) { for (const t of w.chests) ui.toast(`${CHESTS[t].icon} ${CHESTS[t].name} earned! Open it in the Royal Archive.`); if (w.levels) ui.toast('👑 Your king levelled up!'); }
    ui.banner(`Round ${game.meta.round}`, 'good', 2600, `Survive ${game.target()} seconds` + (res.healed ? ` · +${res.healed} health` : '') + (w ? ` · +1 👑 +${w.xp} XP` : '') + (res.combos.length ? ` · ${res.combos.length} fusion${res.combos.length > 1 ? 's' : ''}!` : ''));
  }
}

function frameAt(frames, p) {
  const n = frames.length, x = (1 - p) * (n - 1), i = Math.max(0, Math.min(n - 1, Math.floor(x))), f = x - i;
  const a = frames[i], b = frames[Math.min(n - 1, i + 1)];
  if (f < 0.01 || a === b) return a;
  const bm = new Map(b.enemies.map((e) => [e.id, e]));
  return {
    t: a.t + (b.t - a.t) * f, king: a.king, pieces: a.pieces, projs: f < 0.5 ? a.projs : b.projs,
    enemies: a.enemies.map((e) => { const o = bm.get(e.id); return o ? { ...e, x: e.x + (o.x - e.x) * f, z: e.z + (o.z - e.z) * f } : e; }),
  };
}

const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const easeCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2); // slow start, fast middle, soft landing

function stepSim(scale, dt) {
  acc += dt * speed * scale;
  let n = 0;
  while (acc >= DT && n++ < 14) {
    acc -= DT;
    if (game.run.over) { acc = 0; break; }
    game.step();
    if (!chargedShown && game.charged() && !game.run.over) { chargedShown = true; ui.banner('HOURGLASS CHARGED', 'good', 2400, 'Press ⏳ to travel on, or fight for more gold'); }
  }
  if (n >= 14) acc = 0;
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  let view, opts = { rewind: 0, rewinding: false };
  switch (phase) {
    case 'winding': {
      windT += dt; const x = Math.min(1, windT / WIND_TIME);
      stepSim(x * x, dt); // time eases from a standstill up to full speed
      view = game.frame(); windFrames.push(view);
      if (x >= 1) lockIn();
      break;
    }
    case 'unwinding': {
      unwindT += dt; const p = Math.min(1, unwindT / (UNWIND_TIME * Math.max(0.4, unwindFrom)));
      view = frameAt(windFrames, easeCubic(p));
      opts = { rewind: 0.6 * Math.sin(Math.PI * p), rewinding: true };
      if (p >= 1) { abortWind(); view = game.frame(); opts = { rewind: 0, rewinding: false }; }
      break;
    }
    case 'run':
      stepSim(1, dt);
      if (game.run.over) startSlow(true);
      view = game.frame();
      break;
    case 'slowing': {
      slowT += dt; const x = Math.min(1, slowT / slowDur), k = Math.pow(1 - x, 2.4); // time curves smoothly to a halt
      if (!game.run.over) { stepSim(k, dt); if (game.run.over && !fell) { fell = true; ui.banner('THE KING FELL', 'bad', 2200); } }
      view = game.frame(); opts.rewind = 0.3 * x;
      if (slowT >= slowDur) startHang();
      break;
    }
    case 'hang': { // time held perfectly still, then the rewind eases in from a standstill
      hangT += dt;
      view = game.frame(); opts.rewind = 0.3;
      if (hangT >= HANG_TIME) startRewind();
      break;
    }
    case 'rewinding': {
      rewT += dt; const p = Math.min(1, rewT / rewDur);
      view = frameAt(rewFrames, easeCubic(p));
      opts = { rewind: 0.4 + 0.5 * Math.sin(Math.PI * Math.min(1, p)) + 0.1 * p, rewinding: true };
      if (p >= 1) { finishRewind(); view = game.frame(); opts = { rewind: 0, rewinding: false }; }
      break;
    }
    default: view = game.frame();
  }
  if (needKing() && phase !== 'plan') phase = 'plan';
  scene.render(view, dt, opts);
  ui.update({ phase, speed, view, wind: phase === 'winding' ? Math.min(1, windT / WIND_TIME) : phase === 'unwinding' ? unwindFrom * (1 - Math.min(1, unwindT / (UNWIND_TIME * Math.max(0.4, unwindFrom)))) : 0 });
  if ((saveT += dt) > 5) { saveT = 0; save(); }
  requestAnimationFrame(frame);
}

window.__tok = { game, scene, ui, ctrl, get phase() { return phase; }, set phase(v) { phase = v; }, save, startSlow, data };
addEventListener('pagehide', save);
document.getElementById('loading')?.remove();
requestAnimationFrame(frame);
