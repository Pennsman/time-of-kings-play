// The Royal Archive: crown meter, chests to open, king levels, and piece research.
import { CHESTS, CROWN_STEPS, RESEARCH_MAX, KING_MAX_LEVEL, xpToNext, openChest, research, researchCost, researchBoost, researchable, kingProgress } from '../sim/profile.js?v=6143b76';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const bar = (f) => `<i class="pbar"><i style="width:${Math.round(Math.max(0, Math.min(1, f)) * 100)}%"></i></i>`;
export const boostText = (d, level) => Object.entries(researchBoost(d, level)).map(([k, v]) => (k === 'armor' ? `+${v} armor` : `+${Math.round(v * 100)}% ${{ dmg: 'damage', rate: 'rate', hp: 'health', effect: 'buff strength' }[k]}`)).join(', ');

export function showArchive(ui) {
  const g = ui.game, data = g.data, P = g.profile; if (!P) return;
  ui.el.modals.querySelector('.archive')?.remove();
  const m = ui.modal('<div class="abody"></div><div class="acts"><button class="btn primary" data-ok>Close</button></div>');
  m.classList.add('archive');
  const body = m.querySelector('.abody');
  let loot = null; // cards from the chests just opened
  const draw = () => {
    const next = CROWN_STEPS[P.step], last = CROWN_STEPS[CROWN_STEPS.length - 1][0];
    const marks = CROWN_STEPS.map(([n, t], i) => `<span class="mark${i < P.step ? ' got' : ''}" style="left:${(n / last) * 100}%" title="${n}: ${CHESTS[t].name}">${CHESTS[t].icon}</span>`).join('');
    const counts = {}; for (const c of P.chests) { const key = c.type + '|' + (c.king || ''); counts[key] = (counts[key] || 0) + 1; }
    const chests = Object.entries(counts).map(([key, n]) => { const [type, king] = key.split('|'); return `<button class="chest ${type}" data-open="${esc(key)}"><span>${king ? ui.kingFace(king) : CHESTS[type].icon}</span><b>${esc(king ? data.kings[king]?.name.replace('The ', '') + '\'s chest' : CHESTS[type].name)}</b><small>×${n} · tap to open</small></button>`; }).join('');
    const kings = Object.values(data.kings).map((k) => { const s = kingProgress(P, k.id), max = s.level >= KING_MAX_LEVEL; return `<div class="krow">${ui.kingFace(k.id)}<span><b>${esc(k.name)}</b> · level ${s.level}${bar(max ? 1 : s.xp / xpToNext(s.level))}<small>${max ? 'Max level' : `${s.xp} / ${xpToNext(s.level)} XP to the next chest`}</small></span></div>`; }).join('');
    const list = Object.values(data.pieces).filter((d) => researchable(d) && ((P.cards[d.id] || 0) > 0 || P.levels[d.id]));
    const ready = (d) => { const c = researchCost(d, P.levels[d.id] || 0); return c != null && (P.cards[d.id] || 0) >= c; };
    list.sort((a, b) => ready(b) - ready(a) || (P.levels[b.id] || 0) - (P.levels[a.id] || 0) || a.name.localeCompare(b.name));
    const tile = (d) => { const lv = P.levels[d.id] || 0, cost = researchCost(d, lv), have = P.cards[d.id] || 0; return `<div class="rtile r${d.rarity || 0}${ready(d) ? ' ready' : ''}">${ui.icon(d.id)}<b>${esc(d.name)}</b><span class="pips">${'◆'.repeat(lv)}${'◇'.repeat(RESEARCH_MAX - lv)}</span><small>${cost == null ? boostText(d, lv) : `Next: ${boostText(d, lv + 1)}`}</small>${cost == null ? '<small>Fully researched</small>' : `${bar(have / cost)}<button class="btn" data-up="${esc(d.id)}" ${ready(d) ? '' : 'disabled'}>${have}/${cost} cards</button>`}</div>`; };
    body.innerHTML = `<h2>🏰 Royal Archive</h2>
      <h3>👑 Crowns <small>${P.crowns}${next ? ` · next chest at ${next[0]}` : ''}</small></h3><div class="meter">${bar(P.crowns / last)}${marks}</div>
      <h3>Chests</h3>${chests ? `<div class="chests">${chests}</div>${P.chests.length > 1 ? '<button class="btn" data-all>Open all</button>' : ''}` : '<p class="dimp">None waiting. Clear round 5, 10 or 15, fill the crown meter, or level up a king.</p>'}
      ${loot ? `<div class="loot">${Object.entries(loot).map(([id, n]) => `<span>${ui.icon(id)}<b>+${n}</b><small>${esc(data.pieces[id].name)}</small></span>`).join('')}</div>` : ''}
      <h3>Research</h3>${list.length ? `<p class="dimp">Spend a piece's cards to make it a little better in every game. Fusions share their ingredients' research.</p><div class="rgrid">${list.map(tile).join('')}</div>` : '<p class="dimp">Open chests to find piece cards.</p>'}
      <h3>Kings</h3>${kings}`;
  };
  const open = (indexes) => {
    loot = {};
    for (const i of indexes.sort((a, b) => b - a)) for (const c of openChest(P, i, data) || []) loot[c.id] = (loot[c.id] || 0) + c.n;
  };
  body.addEventListener('click', (e) => {
    const one = e.target.closest('[data-open]'), all = e.target.closest('[data-all]'), up = e.target.closest('[data-up]');
    if (one) { const [type, king] = one.dataset.open.split('|'); open([P.chests.findIndex((c) => c.type === type && (c.king || '') === king)]); }
    else if (all) open(P.chests.map((_, i) => i));
    else if (up) { if (research(P, up.dataset.up, data)) { g.recompute(); ui.toast(`📜 ${data.pieces[up.dataset.up].name} researched`); } }
    else return;
    ui.ctrl.save(); ui.sigs.panel = ''; const top = body.parentElement.scrollTop; draw(); body.parentElement.scrollTop = top;
  });
  m.querySelector('[data-ok]').onclick = () => { m.remove(); ui.refresh(true); };
  draw();
}
