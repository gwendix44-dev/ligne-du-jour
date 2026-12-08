// Écran « Aujourd'hui » : jauge-voie ferrée, billets de tâches, défi, alertes
import { S, update } from './store.js';
import { h, ico, toast, celebrate } from './ui.js';
import { icon, TYPE_ICON, trainSVG, flagSVG, emptyArt } from './art.js';
import { TYPES, DAY_TYPES, WORKOUTS, levelOf, levelTitle, xpForLevel } from './data.js';
import { getDay, dayStats, toggleTask, toggleSub, checkProgress, undoAdapt, streakOverall, streakNet, streakYoutube, getChallenge, rerollChallenge, completeChallenge, logSleep, lastPublishedDays } from './engine.js';
import { today, nowMin, fmt, fmtDur, addDays, longDate, cap, greeting, dow, daysBetween, pd } from './util.js';
import { confetti, fireworks, sfx, buzz, springAnim, typeColors, flip, reduced, vt } from './fx.js';
import { openAdd, openTaskEditor, openDayType, openTempted, openWorkoutPicker, openBilan, openGapFiller, changed, navigate } from './sheets.js';
import { openFocus } from './timer.js';
import { openSoins, addWater } from './soins.js';

let ticker = null;

export function renderToday(root, ctx) {
  clearInterval(ticker);
  const date = ctx.date || today(); const isToday = date === today();
  const d = getDay(date, true);
  root.className = 'screen today' + (ctx.enter ? ' enter' : '');
  root.innerHTML = '';
  let idx = 0; const I = el => { el.style.setProperty('--i', idx++); return el; };

  // ----- en-tête -----
  const s = S(); const lvl = levelOf(s.xp);
  const flameN = streakOverall();
  const lvlChip = h('button', { class: 'chip', onclick: () => navigate('stats', { sub: 'levels' }), 'aria-label': 'Niveau' }, h('span', { html: icon('star') }), `Niv. ${lvl}`);
  const flameChip = h('button', { class: 'chip', onclick: () => navigate('stats', { sub: 'week' }), 'aria-label': 'Série de jours' }, h('span', { class: 'flame', style: { color: flameN ? 'var(--c-sport)' : 'var(--ink-3)' }, html: icon('flame') }), String(flameN));
  const top = I(h('header', { class: 'top' },
    h('div', { class: 'who' }, h('button', { class: 'avatar-btn', 'aria-label': 'Réglages', onclick: () => navigate('settings'), html: icon('gear') }),
      h('div', { style: { minWidth: 0 } }, h('div', { class: 'kicker' }, cap(longDate(date))), h('h1', {}, isToday ? `${greeting()} ${s.name}` : (daysBetween(today(), date) === 1 ? 'Demain' : daysBetween(today(), date) === -1 ? 'Hier' : 'Ce jour-là')))),
    h('div', { class: 'chips' }, lvlChip, flameChip)));
  root.append(top);

  if (!d) { // jour passé non enregistré
    root.append(I(h('div', { class: 'empty' }, h('span', { html: emptyArt('day') }), h('h3', {}, 'Rien d\'enregistré ce jour-là'), h('p', {}, 'Cette journée n\'a pas été ouverte dans l\'appli.'), h('button', { class: 'btn', onclick: () => navigate('today', { date: today() }) }, 'Revenir à aujourd\'hui'))));
    return;
  }

  // ----- barre jour : navigation + type -----
  const dt = DAY_TYPES[d.type];
  root.append(I(h('div', { class: 'daybar' },
    h('button', { class: 'iconbtn', 'aria-label': 'Jour précédent', onclick: () => navigate('today', { date: addDays(date, -1), dir: -1 }), html: icon('left') }),
    h('button', { class: 'daytype-chip', 'data-t': dt.t, onclick: () => openDayType(date) }, h('span', { class: 'bub', html: icon(dt.icon) }), h('span', {}, h('b', {}, d.type === 'trip' ? ((S().trips || []).find(x => x.id === d.tripId)?.title || 'Voyage') : dt.label), h('small', {}, d.type === 'trip' ? (() => { const tp = (S().trips || []).find(x => x.id === d.tripId); return tp ? `${tp.start.slice(8)}/${tp.start.slice(5, 7)} → ${tp.end.slice(8)}/${tp.end.slice(5, 7)}` : 'Voyage'; })() : d.type === 'travel' && d.travel ? `Train ${fmt(d.travel.dep)} → ${fmt(d.travel.arr)}` : 'Toucher pour changer')), h('span', { class: 'chev', html: icon('down') })),
    h('button', { class: 'iconbtn', 'aria-label': 'Jour suivant', onclick: () => navigate('today', { date: addDays(date, 1), dir: 1 }), html: icon('right') }))));
  if (!isToday) root.lastChild.append(h('button', { class: 'btn soft sm backtoday', onclick: () => navigate('today', { date: today() }) }, "Aujourd'hui"));

  // ----- jauge-voie ferrée -----
  const st0 = dayStats(d);
  const gauge = buildGauge(d, st0, date);
  root.append(I(gauge.el));
  root.append(I(h('div', { class: 'quickrow' },
    h('button', { class: 'btn ghost', style: { color: 'var(--c-sport)' }, onclick: openTempted, html: `${icon('phoneoff')} Je suis tenté` }),
    h('button', { class: 'btn ghost', onclick: () => openFocus({ mode: 'quick', task: currentOf(d)?.cur || currentOf(d)?.next, date }), html: `${icon('bolt')} Juste 2 min` }))));

  // ----- alertes -----
  const alerts = buildAlerts(d, date, isToday); if (alerts) root.append(I(alerts));

  // ----- champ d'ajout -----
  root.append(I(h('button', { class: 'addfield', onclick: () => openAdd({ date: undefined }), 'aria-label': "Ajouter une tâche" }, h('span', { class: 'plus', html: icon('plus') }), h('span', {}, "J'ai envie de faire…"), h('span', { class: 'mic', html: icon('mic') }))));

  // ----- 2 colonnes (tablette) -----
  const layout = I(h('div', { class: 'two-col' }));
  const main = h('div', { class: 'main' }); const side = h('aside', { class: 'side' });
  layout.append(main, side);
  root.append(layout);

  // défi du jour
  if (isToday) side.append(buildChallenge());
  // séance / sommeil / séries
  side.append(...buildSide(d, date, isToday));

  // ----- chronologie -----
  main.append(h('div', { class: 'sec-title' }, h('h2', {}, 'Ta journée'), h('small', {}, `${st0.done}/${st0.total} faites`)));
  const tl = h('div', { class: 'timeline', role: 'list' }); main.append(tl);
  const buildTL = (animNew) => {
    tl.innerHTML = '';
    const tasks = d.tasks; const n = nowMin();
    const curT = isToday ? tasks.find(t => t.start <= n && n < t.start + t.dur && !t.passive) : null;
    let nowPlaced = !isToday || !!curT;
    tasks.forEach((t, i) => {
      const prev = tasks[i - 1]; const prevEnd = prev ? Math.max(...tasks.slice(0, i).filter(x => !x.passive).map(x => x.start + x.dur), 0) : null;
      if (isToday && !nowPlaced && t.start > n) { nowPlaced = true; tl.append(h('div', { class: 'now-line' }, h('span', { class: 'tag' }, h('i', { html: icon('clock') }), fmt(n)))); }
      else if (prev && t.start - prevEnd >= 25 && !(isToday && t.start < n)) tl.append(gap(date, prevEnd, t.start - prevEnd));
      tl.append(ticket(t, date, { current: curT && curT.id === t.id, past: isToday && t.start + t.dur <= n, isNew: animNew && animNew === t.id, ctx, onToggle: afterToggle }));
    });
    if (isToday && !nowPlaced) tl.append(h('div', { class: 'now-line' }, h('span', { class: 'tag' }, h('i', { html: icon('clock') }), fmt(n))));
    if (!tasks.length) tl.append(h('div', { class: 'empty' }, h('span', { html: emptyArt('day') }), h('h3', {}, 'Journée vide'), h('p', {}, 'Ajoute une tâche avec « J\'ai envie de faire… ».')));
  };
  buildTL(ctx.highlight);
  if (ctx.highlight) setTimeout(() => { const el = tl.querySelector(`[data-id="${ctx.highlight}"]`); el && el.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'center' }); }, 120);

  // ----- après un cochage -----
  function afterToggle(res, tk, ev) {
    const st = dayStats(getDay(date)); gauge.update(st.pct, true);
    main.querySelector('.sec-title small').textContent = `${st.done}/${st.total} faites`;
    if (res.done) {
      const r = tk.getBoundingClientRect(); const x = ev ? ev.clientX : r.left + 60, y = ev ? ev.clientY : r.top + 30;
      confetti({ x, y, count: 26, power: 7, colors: typeColors(res.t.type) }); sfx.check(); buzz(18);
      floatXp(x, y, res.t.xp || 0);
      const p = checkProgress();
      if (res.dayComplete) { setTimeout(() => { fireworks(); sfx.done(); buzz([30, 50, 30, 50, 120]); gauge.el.classList.add('complete'); toast('Journée terminée ! Le train arrive en gare.', { icon: 'train', type: 'travel', ms: 4200 }); }, 350); }
      p.newBadges.forEach((b, i) => setTimeout(() => celebrate({ title: b.name, text: b.desc, type: b.t, ic: b.icon }), 900 + i * 400));
      if (p.levelAfter > p.levelBefore) setTimeout(() => celebrate({ title: `Niveau ${p.levelAfter}`, text: `Tu deviens ${levelTitle(p.levelAfter)}. Continue comme ça.`, type: 'morning', ic: 'star' }), 1100);
    } else { gauge.el.classList.remove('complete'); }
    if (res.done && res.adapt) {
      const a = res.adapt;
      const msg = a.shifted ? `Tu as gagné ${a.freed} min : la suite est avancée` : `Tu as ${a.freed} min d'avance`;
      setTimeout(() => {
        changed();
        toast(msg, { icon: 'bolt', type: 'morning', ms: 6500, action: a.shifted ? 'Annuler' : (a.gap ? 'Idées' : undefined), onAction: a.shifted ? () => { undoAdapt(); changed(); } : (a.gap ? () => openGapFiller(date, a.gap.start, a.gap.len) : undefined), action2: a.shifted && a.gap ? 'Idées' : undefined, onAction2: a.shifted && a.gap ? () => openGapFiller(date, a.gap.start, a.gap.len) : undefined });
        if (a.gap && a.gap.len >= 20 && !document.querySelector('.sheet')) setTimeout(() => { if (!document.querySelector('.sheet')) openGapFiller(date, a.gap.start, a.gap.len); }, 900);
      }, 700);
    }
    lvlChip.lastChild.textContent = `Niv. ${levelOf(S().xp)}`; flameChip.lastChild.textContent = String(streakOverall());
    flameChip.firstChild.style.color = streakOverall() ? 'var(--c-sport)' : 'var(--ink-3)';
    update(() => { }, { silent: true });
  }

  // rafraîchissement du créneau en cours chaque minute
  if (isToday) ticker = setInterval(() => { if (!root.isConnected) return clearInterval(ticker); if (document.visibilityState === 'visible' && !document.querySelector('.sheet')) buildTL(); }, 30000);
  requestAnimationFrame(() => gauge.update(st0.pct, false));
}

const currentOf = d => { const n = nowMin(); return { cur: d.tasks.find(t => t.start <= n && n < t.start + t.dur && !t.done), next: d.tasks.find(t => t.start > n && !t.done) }; };

function floatXp(x, y, n) {
  if (!n) return; const el = h('div', { class: 'floatxp' }, `+${n}`); el.style.left = x + 'px'; el.style.top = y + 'px'; document.body.append(el);
  springAnim(el, [{ transform: 'translate(-50%,0) scale(.6)', opacity: 0 }, { transform: 'translate(-50%,-26px) scale(1.15)', opacity: 1, offset: .35 }, { transform: 'translate(-50%,-70px) scale(1)', opacity: 0 }], { kind: 'slow', duration: 1100 });
  setTimeout(() => el.remove(), 1200);
}

function gap(date, start, len) {
  return h('div', { class: 'tl-gap' }, h('button', { onclick: () => openAdd({ date, start }), 'aria-label': 'Ajouter dans ce temps libre', html: `${icon('plus')} Temps libre · ${fmtDur(len)}` }));
}

// ---------- Billet ----------
export function ticket(t, date, { current = false, past = false, isNew = false, ctx, onToggle } = {}) {
  const ic = ico(TYPE_ICON[t.type]);
  const punchBtn = h('button', { class: 'punch', 'aria-label': t.done ? 'Décocher la tâche' : 'Valider la tâche', 'aria-pressed': String(t.done), html: `${icon('check')}<span class="ripple"></span>` });
  const live = h('div', { class: 'live' });
  const tk = h('div', { class: ['tk', t.done ? 'done' : '', current ? 'current' : '', past ? 'past' : '', isNew ? 'enter-new' : ''].join(' '), 'data-t': t.type, 'data-id': t.id, role: 'listitem' });
  const body = h('div', { class: 'body' }, h('div', { class: 'ttl' }, h('span', { class: 'ico' }, ic), h('span', { class: 't' }, t.title)), t.note ? h('div', { class: 'note' }, t.note) : null);
  if (t.subs) {
    const line = h('div', { class: 'chipline' });
    t.subs.forEach((sb, i) => { const m = h('button', { class: 'mini' + (sb.done ? ' on' : ''), 'aria-pressed': String(sb.done), onclick: e => { e.stopPropagation(); const r = toggleSub(date, t.id, i); m.classList.toggle('on', getDay(date).tasks.find(x => x.id === t.id).subs[i].done); sfx.pop(); buzz(10); if (r) { tk.classList.toggle('done', r.done); tk.classList.add('pop', 'squish'); setTimeout(() => tk.classList.remove('pop', 'squish'), 700); onToggle && onToggle(r, tk, e); } else onToggle && onToggle({ done: false, t }, tk, null), 0; } }, h('span', { html: icon(sb.ic || 'insta') }), sb.label, sb.done ? h('span', { html: icon('check') }) : null); line.append(m); });
    body.append(line);
  }
  if (current && !t.done) {
    const left = Math.max(0, Math.round(t.start + t.dur - nowMin()));
    live.append(h('span', { class: 'left' }, `Encore ${fmtDur(left)}`),
      h('button', { class: 'btn g', onclick: e => { e.stopPropagation(); openFocus({ mode: 'quick', task: t, date }); } }, 'Juste 2 min'),
      ['edit', 'project'].includes(t.type) ? h('button', { class: 'btn', onclick: e => { e.stopPropagation(); openFocus({ mode: 'focus', task: t, date }); } }, '25 min focus') : null);
    body.append(live);
  }
  const ticketEl = h('div', { class: 'ticket', role: 'button', tabindex: 0, 'aria-label': `${t.title}, ${fmt(t.start)}`, onclick: () => openTaskEditor(date, t.id), onkeydown: e => { if (e.key === 'Enter') openTaskEditor(date, t.id); } },
    h('div', { class: 'stub' }, h('span', { class: 'hh' }, fmt(t.start)), h('span', { class: 'dur' }, fmtDur(t.dur))), body, h('div', { class: 'act' }, punchBtn));
  tk.append(ticketEl);
  punchBtn.addEventListener('click', e => {
    e.stopPropagation(); const res = toggleTask(date, t.id); if (!res) return;
    tk.classList.toggle('done', res.done); punchBtn.setAttribute('aria-pressed', String(res.done));
    if (res.done) { tk.classList.add('pop', 'squish'); setTimeout(() => tk.classList.remove('pop', 'squish'), 700); springAnim(punchBtn.querySelector('svg'), [{ transform: 'scale(.2) rotate(-50deg)', opacity: 0 }, { transform: 'scale(1) rotate(-6deg)', opacity: 1 }], { kind: 'bounce' }); }
    if (t.subs) tk.querySelectorAll('.mini').forEach(m => { m.classList.toggle('on', res.done); });
    onToggle && onToggle({ ...res, t: res.t }, tk, e);
  });
  return tk;
}

// ---------- Jauge-voie ferrée ----------
function buildGauge(d, st, date) {
  const pctNum = h('span', {}, '0'); const lbl = h('b', {}, `${st.done} sur ${st.total}`); const sub = h('span', {}, 'tâches validées');
  const stations = [[.25, 'Matin'], [.5, 'Midi'], [.75, 'Soir']].map(([p, l]) => h('div', { class: 'station', style: { left: `${p * 100}%` }, 'data-p': p }, h('span', {}, l), h('i')));
  const train = h('div', { class: 'train', html: trainSVG() }); train.append(h('i', { class: 'smoke' }), h('i', { class: 'smoke' }));
  const doneRail = h('div', { class: 'done-rail' });
  const hills = h('svg', { class: 'hills', viewBox: '0 0 300 30', preserveAspectRatio: 'none', html: '<path d="M0 30V16C30 4 60 4 90 14S150 24 190 12 260 2 300 14V30z" fill="#BFEFC8"/><path d="M0 30V22C40 12 70 14 110 22S190 26 230 18 280 14 300 20V30z" fill="#9BE3A8"/>' });
  const sun = h('svg', { class: 'sun', viewBox: '0 0 30 30', html: '<circle cx="15" cy="15" r="9" fill="#FFC21A"/>' });
  const rails = h('div', { class: 'rails' }, h('div', { class: 'sky' }, sun, hills), h('div', { class: 'ground' }), h('div', { class: 'bed' }), h('div', { class: 'rail' }), doneRail, ...stations, h('div', { class: 'flag', html: flagSVG() }), train);
  const el = h('section', { class: 'track-card', 'aria-label': 'Progression de la journée' }, h('div', { class: 'track-head' }, h('div', { class: 'big' }, pctNum, h('sup', {}, '%')), h('div', { class: 'lbl' }, lbl, sub)), rails);
  let lastX = 0, lastPct = 0;
  return {
    el, update(pct, animate) {
      const W = rails.clientWidth || 300; const maxX = Math.max(0, W - 96 - 18); const x = pct * maxX;
      if (animate && !reduced()) { train.classList.add('run'); const a = springAnim(train, [{ transform: `translateX(${lastX}px)` }, { transform: `translateX(${x}px)` }], { kind: 'soft', duration: 900 }); a && (a.onfinish = () => train.classList.remove('run')); }
      train.style.transform = `translateX(${x}px)`; doneRail.style.transform = `scaleX(${pct})`; doneRail.style.transition = reduced() ? 'none' : 'transform .9s var(--spring-soft)';
      stations.forEach(s => s.classList.toggle('on', pct + .001 >= +s.dataset.p));
      const from = lastPct * 100, to = Math.round(pct * 100); const t0 = performance.now(); const dur = animate ? 700 : 500;
      const tick = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); pctNum.textContent = Math.round(from + (to - from) * e); if (k < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
      lastX = x; lastPct = pct; const s2 = dayStats(getDay(date, false) || d);
      lbl.textContent = `${s2.done} sur ${s2.total}`; sub.textContent = pct >= 1 ? 'Le train est en gare !' : 'tâches validées';
      el.classList.toggle('complete', pct >= 1 && s2.total > 0);
    },
  };
}

// ---------- Alertes ----------
function buildAlerts(d, date, isToday) {
  const s = S(); const out = []; const n = nowMin();
  const dismissed = k => s.dismissed[k + date];
  const mkAlert = (key, ic, color, title, text, action) => out.push(h('div', { class: 'alert', style: { '--a': color } }, h('span', { class: 'ic', html: icon(ic) }), h('div', { class: 'grow' }, h('b', {}, title), h('span', {}, text), action ? h('div', { style: { marginTop: '8px' } }, action) : null), h('button', { class: 'x', 'aria-label': 'Masquer', onclick: e => { update(st => { st.dismissed[key + date] = 1; }, { silent: true }); e.currentTarget.closest('.alert').remove(); }, html: icon('x', 18) })));
  if (isToday) {
    const late = d.tasks.filter(t => t.net && !t.done && t.start + t.dur + 30 < n);
    if (late.length && !dismissed('late')) mkAlert('late', 'bell', 'var(--c-social)', `${late.length > 1 ? late.length + ' publications en retard' : 'Publication en retard'}`, late.map(t => t.title).join(', ') + '. Poste maintenant, c\'est vite fait.');
    const mt = d.tasks.find(x => x.tag === 'montage' && !x.done);
    if (dow(date) === 4 && n >= 20 * 60 + 30 && mt && !dismissed('thu')) mkAlert('thu', 'clapper', 'var(--c-edit)', 'Montage pas fini', 'La vidéo sort samedi. Termine l\'export ce soir ou demain matin.');
    const lp = lastPublishedDays();
    if ((lp == null || lp > 7) && !dismissed('pub')) mkAlert('pub', 'youtube', 'var(--c-sport)', lp == null ? 'Aucune vidéo enregistrée' : `Pas de vidéo depuis ${lp} jours`, 'Ta chaîne attend. Une vidéo par semaine, publiée le samedi.', h('button', { class: 'btn sm', onclick: () => navigate('videos') }, 'Voir mes vidéos'));
    if (dow(date) === 0 && n >= 17 * 60 && !dismissed('bilan')) mkAlert('bilan', 'chart', 'var(--c-project)', 'Ton bilan de la semaine est prêt', 'Regarde ta semaine et choisis ton objectif pour la suivante.', h('button', { class: 'btn sm', onclick: () => openBilan() }, 'Ouvrir le bilan'));
    const late3 = Object.entries(s.sleep).sort().slice(-3).filter(([, v]) => v.bed != null && v.bed > 30 && v.bed < 300);
    if (late3.length >= 3 && !dismissed('sleep')) mkAlert('sleep', 'moon', 'var(--c-chill)', 'Tu te couches tard', 'Trois nuits de suite après 00h30. Ce soir, téléphone posé à 23h.');
  }
  return out.length ? h('div', { class: 'alerts' }, ...out) : null;
}

// ---------- Défi du jour ----------
function buildChallenge() {
  const c = getChallenge(); const el = h('section', { class: 'challenge' + (c.done ? ' done' : ''), 'data-t': c.def.type });
  const render = () => {
    const cc = getChallenge(); el.className = 'challenge' + (cc.done ? ' done' : ''); el.innerHTML = '';
    el.append(h('span', { class: 'tag' }, h('i', { html: icon('bolt', 14) }), cc.done ? 'Défi réussi · +25 points' : 'Défi surprise · 5 min'), h('h3', {}, cc.def.t), h('p', {}, cc.def.d),
      cc.done ? null : h('div', { class: 'go' },
        h('button', { class: 'btn', onclick: () => openFocus({ mode: 'challenge', onDone: finish }) }, 'Je relève'),
        h('button', { class: 'btn t', onclick: finish }, 'Déjà fait'),
        cc.reroll ? null : h('button', { class: 'btn t', 'aria-label': 'Autre défi', onclick: () => { rerollChallenge(); render(); sfx.pop(); }, html: icon('dice') })));
  };
  const finish = () => { if (completeChallenge()) { confetti({ count: 50, power: 10 }); sfx.done(); buzz([20, 40, 20]); const p = checkProgress(); p.newBadges.forEach(b => celebrate({ title: b.name, text: b.desc, type: b.t, ic: b.icon })); render(); changed(); } };
  render(); return el;
}

// ---------- Colonne latérale : sport, sommeil, séries ----------
function buildSide(d, date, isToday) {
  const out = [];
  const wat = ((S().body || {}).water || {})[today()] || 0;
  out.push(h('section', { class: 'card sidecard', 'data-t': 'meal' }, h('div', { class: 'row' }, h('span', { class: 'bub', html: icon('sparkle') }), h('div', { class: 'grow' }, h('h3', {}, 'Corps et soins'), h('p', { class: 'muted', style: { fontSize: '13.5px', fontWeight: 600 } }, `Eau : ${wat}/8 verres · peau, cheveux, alimentation`))),
    h('div', { class: 'row', style: { marginTop: '12px' } }, h('button', { class: 'btn soft sm grow', onclick: () => { addWater(1); sfx.pop(); buzz(10); changed(); }, html: `${icon('plus')} Un verre d'eau` }), h('button', { class: 'btn soft sm grow', onclick: () => openSoins(), html: `${icon('bulb')} Mes fiches` }))));
  if (isToday) {
    const sl = S().sleep[today()] || {}; const n = nowMin();
    out.push(h('section', { class: 'card sidecard', 'data-t': 'night' }, h('div', { class: 'row' }, h('span', { class: 'bub', html: icon('bed') }), h('div', { class: 'grow' }, h('h3', {}, 'Sommeil'), h('p', { class: 'muted', style: { fontSize: '13.5px', fontWeight: 600 } }, sl.bed != null ? `Couché à ${fmt(((sl.bed % 1440) + 1440) % 1440)}` : 'Note tes heures réelles en un tap')),),
      h('div', { class: 'row', style: { marginTop: '12px' } },
        h('button', { class: 'btn soft sm grow', onclick: e => { logSleep('wake'); sfx.pop(); buzz(10); toast(`Lever noté : ${fmt(nowMin())}`, { icon: 'sun', type: 'morning' }); changed(); }, html: `${icon('sun')} Je me lève` }),
        h('button', { class: 'btn soft sm grow', onclick: e => { logSleep('bed'); sfx.pop(); buzz(10); toast(`Coucher noté : ${fmt(nowMin())}`, { icon: 'moon', type: 'night' }); changed(); }, html: `${icon('moon')} Je me couche` }))));
  }
  const streak = (ic, v, l, t) => h('div', { class: 'streak', 'data-t': t }, h('span', { class: 'bub', html: icon(ic) }), h('b', {}, String(v)), h('small', {}, l));
  out.push(h('section', { class: 'card sidecard' }, h('h3', {}, 'Tes séries'), h('div', { class: 'streaks' }, streak('flame', streakOverall(), 'jours', 'sport'), streak('tiktok', streakNet('tiktok'), 'TikTok', 'social'), streak('insta', streakNet('insta'), 'Insta', 'tidy'), streak('youtube', streakYoutube(), 'sem. YT', 'edit'))));
  return out;
}
