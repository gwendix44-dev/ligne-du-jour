// Écran « Stats » : semaine, sommeil, niveaux et badges
import { S, update } from './store.js';
import { h, segmented, toast } from './ui.js';
import { icon, TYPE_ICON } from './art.js';
import { TYPES, TYPE_KEYS, BADGES, LEVEL_TITLES, levelOf, levelTitle, xpForLevel } from './data.js';
import { weekData, globalStats, streakOverall, streakNet, streakYoutube, dayStats, logSleep } from './engine.js';
import { today, addDays, weekStart, pd, MONTHS, DAYS_S, fmt, fmtDur, daysBetween } from './util.js';
import { openBilan, navigate, changed } from './sheets.js';
import { springAnim, sfx, buzz } from './fx.js';
import { renderCorps } from './soins.js';

export function renderStats(root, ctx) {
  root.className = 'screen stats' + (ctx.enter ? ' enter' : ''); root.innerHTML = '';
  let idx = 0; const I = el => { el.style.setProperty('--i', idx++); return el; };
  const sub = ctx.sub || 'week';
  root.append(I(h('header', { class: 'top' }, h('div', { class: 'who' }, h('div', {}, h('div', { class: 'kicker' }, 'Ta progression'), h('h1', {}, sub === 'week' ? 'Statistiques' : sub === 'sleep' ? 'Sommeil' : sub === 'corps' ? 'Corps' : 'Niveaux'))))));
  root.append(I(segmented([{ v: 'week', l: 'Semaine' }, { v: 'sleep', l: 'Sommeil' }, { v: 'corps', l: 'Corps' }, { v: 'levels', l: 'Niveaux' }], sub, v => navigate('stats', { sub: v }))));
  const body = h('div', { class: 'sbody' }); root.append(I(body));
  if (sub === 'week') week(body, ctx); else if (sub === 'sleep') sleep(body); else if (sub === 'corps') renderCorps(body); else levels(body);
}

const ring = (pct, size, stroke, color, label) => {
  const r = (size - stroke) / 2, C = 2 * Math.PI * r;
  return h('div', { class: 'bigring', style: { width: size + 'px', height: size + 'px' } }, h('svg', { viewBox: `0 0 ${size} ${size}` }, h('circle', { cx: size / 2, cy: size / 2, r, fill: 'none', stroke: 'var(--line)', 'stroke-width': stroke }), h('circle', { class: 'arc', cx: size / 2, cy: size / 2, r, fill: 'none', stroke: color, 'stroke-width': stroke, 'stroke-linecap': 'round', 'stroke-dasharray': C, 'stroke-dashoffset': C * (1 - Math.min(1, pct)), transform: `rotate(-90 ${size / 2} ${size / 2})` })), label);
};

// ---------- Semaine ----------
function week(body, ctx) {
  const ws = ctx.week || weekStart(today()); const w = weekData(ws);
  const a = pd(ws), b = pd(addDays(ws, 6)); const range = `${a.getDate()} ${MONTHS[a.getMonth()].slice(0, 4)}. – ${b.getDate()} ${MONTHS[b.getMonth()].slice(0, 4)}.`;
  body.append(h('div', { class: 'row', style: { justifyContent: 'space-between' } }, h('button', { class: 'iconbtn', 'aria-label': 'Semaine précédente', onclick: () => navigate('stats', { sub: 'week', week: addDays(ws, -7) }), html: icon('left') }), h('b', { style: { font: '600 18px var(--f-display)' } }, ws === weekStart(today()) ? 'Cette semaine' : range), h('button', { class: 'iconbtn', 'aria-label': 'Semaine suivante', onclick: () => navigate('stats', { sub: 'week', week: addDays(ws, 7) }), html: icon('right') })));
  const pct = w.pct;
  body.append(h('section', { class: 'card heroring' }, ring(pct, 150, 16, pct >= .6 ? 'var(--c-meal)' : 'var(--c-sport)', h('div', { class: 'rl' }, h('b', {}, Math.round(pct * 100), h('sup', {}, '%')), h('span', {}, 'complété'))),
    h('div', { class: 'grow' }, h('h3', {}, `${w.done} tâches sur ${w.total}`), h('p', { class: 'muted', style: { fontWeight: 700, margin: '4px 0 12px' } }, pct >= .75 ? 'Excellente semaine.' : pct >= .5 ? 'Bonne dynamique, continue.' : 'Une semaine à rattraper.'), h('button', { class: 'btn sm', onclick: () => openBilan(ws), html: `${icon('chart')} Bilan de la semaine` }))));
  body.append(h('div', { class: 'kpis' }, ...[['dumbbell', w.sport, 'séances de sport', 'sport'], ['clapper', w.editH.toFixed(1).replace('.', ',') + ' h', 'de montage', 'edit'], ['tiktok', w.tiktok, 'posts TikTok', 'social'], ['insta', w.insta, 'posts Instagram', 'tidy']].map(([ic, v, l, t]) => h('div', { class: 'kpi', 'data-t': t }, h('span', { class: 'ico', html: icon(ic) }), h('b', {}, String(v)), h('span', {}, l)))));
  // barres empilées par jour
  const max = Math.max(60, ...w.days.map(d => Object.values(d.byType).reduce((x, y) => x + y, 0)));
  const bars = h('div', { class: 'stackbars' });
  w.days.forEach(d => { const tot = Object.values(d.byType).reduce((x, y) => x + y, 0); const col = h('div', { class: 'sbar' + (d.date === today() ? ' now' : '') }, h('div', { class: 'stack' }, ...TYPE_KEYS.filter(k => d.byType[k]).map(k => h('i', { 'data-t': k, style: { height: `${d.byType[k] / max * 100}%` }, title: `${TYPES[k].label} : ${fmtDur(d.byType[k])}` }))), h('small', {}, DAYS_S[pd(d.date).getDay()]), h('em', {}, tot ? fmtDur(tot) : '')); bars.append(col); });
  body.append(h('section', { class: 'card' }, h('h3', {}, 'Temps réalisé par jour'), bars));
  // répartition
  const tot = Object.values(w.minutes).reduce((a, b) => a + b, 0) || 1;
  body.append(h('section', { class: 'card' }, h('h3', {}, 'Répartition par couleur'), h('div', { class: 'dist' }, ...TYPE_KEYS.filter(k => w.minutes[k]).sort((x, y) => w.minutes[y] - w.minutes[x]).map(k => h('div', { class: 'drow', 'data-t': k }, h('span', { class: 'bub', html: icon(TYPE_ICON[k], 18) }), h('span', { class: 'dl' }, TYPES[k].label), h('div', { class: 'dbar' }, h('i', { style: { transform: `scaleX(${w.minutes[k] / tot})` } })), h('em', {}, fmtDur(w.minutes[k])))), !Object.keys(w.minutes).length ? h('p', { class: 'muted', style: { fontWeight: 700 } }, 'Valide des tâches pour voir la répartition.') : null)));
  const st = (ic, v, l, t) => h('div', { class: 'streak', 'data-t': t }, h('span', { class: 'bub', html: icon(ic) }), h('b', {}, String(v)), h('small', {}, l));
  body.append(h('section', { class: 'card' }, h('h3', {}, 'Séries en cours'), h('div', { class: 'streaks' }, st('flame', streakOverall(), 'jours', 'sport'), st('tiktok', streakNet('tiktok'), 'jours TikTok', 'social'), st('insta', streakNet('insta'), 'posts Insta', 'tidy'), st('youtube', streakYoutube(), 'sem. YouTube', 'edit'))));
  const ch = Object.values(S().challenges).filter(c => c.done).length; const c = S().counters;
  body.append(h('section', { class: 'card' }, h('h3', {}, 'Au total'), h('div', { class: 'tot' }, ...[['Défis réussis', ch], ['Cycles de concentration', S().focus.cycles], ['Fois où tu as résisté', c.resisted], ['Séances guidées', S().workoutsDone || 0]].map(([l, v]) => h('div', {}, h('b', {}, String(v)), h('span', {}, l))))));
}

// ---------- Sommeil ----------
function sleep(body) {
  const days = []; for (let i = 6; i >= 0; i--) days.push(addDays(today(), -i));
  const data = days.map(d => ({ d, v: S().sleep[d] || {} }));
  const beds = data.filter(x => x.v.bed != null).map(x => x.v.bed); const wakes = data.filter(x => x.v.wake != null).map(x => x.v.wake);
  const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  const norm = m => ((Math.round(m) % 1440) + 1440) % 1440;
  const W = 320, H = 150, pad = 26; const y = m => pad + (1 - (Math.max(-120, Math.min(180, m)) + 120) / 300) * (H - pad * 2); const x = i => 24 + i * (W - 48) / 6;
  const pts = data.map((p, i) => p.v.bed != null ? [x(i), y(p.v.bed), p.v.bed] : null);
  let path = ''; pts.forEach((p, i) => { if (!p) return; path += (path ? 'L' : 'M') + p[0] + ' ' + p[1]; });
  const svg = h('svg', { viewBox: `0 0 ${W} ${H}`, class: 'sleepchart', role: 'img', 'aria-label': 'Heure de coucher sur 7 nuits' },
    ...[[-60, '23:00'], [0, '00:00'], [60, '01:00'], [120, '02:00']].map(([m, l]) => h('g', {}, h('line', { x1: 0, x2: W, y1: y(m), y2: y(m), stroke: m === 0 ? 'var(--c-meal)' : 'var(--line)', 'stroke-width': m === 0 ? 2.5 : 1, 'stroke-dasharray': m === 0 ? '' : '4 5' }), h('text', { x: 2, y: y(m) - 4, 'font-size': 10, 'font-weight': 800, fill: 'var(--ink-3)' }, l))),
    path ? h('path', { d: path, fill: 'none', stroke: 'var(--c-chill)', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }) : null,
    ...pts.map(p => p ? h('circle', { cx: p[0], cy: p[1], r: 6.5, fill: p[2] <= 30 ? 'var(--c-meal)' : 'var(--c-sport)', stroke: '#fff', 'stroke-width': 3 }) : null),
    ...data.map((p, i) => h('text', { x: x(i), y: H - 4, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 800, fill: 'var(--ink-2)' }, DAYS_S[pd(p.d).getDay()])));
  body.append(h('section', { class: 'card' }, h('h3', {}, 'Heure de coucher, 7 dernières nuits'), svg, !beds.length ? h('p', { class: 'muted', style: { fontWeight: 700 } }, 'Note ton coucher chaque soir avec « Je me couche » pour voir ta courbe.') : null));
  const gap = beds.length ? avg(beds) : null;
  body.append(h('div', { class: 'kpis' },
    h('div', { class: 'kpi', 'data-t': 'night' }, h('span', { class: 'ico', html: icon('moon') }), h('b', {}, gap != null ? fmt(norm(gap)) : '–'), h('span', {}, 'coucher moyen')),
    h('div', { class: 'kpi', 'data-t': 'morning' }, h('span', { class: 'ico', html: icon('sun') }), h('b', {}, wakes.length ? fmt(avg(wakes)) : '–'), h('span', {}, 'lever moyen')),
    h('div', { class: 'kpi', 'data-t': gap != null && gap <= 30 ? 'meal' : 'sport' }, h('span', { class: 'ico', html: icon('clock') }), h('b', {}, gap != null ? (gap > 0 ? '+' : '') + Math.round(gap) + ' min' : '–'), h('span', {}, 'écart avec minuit')),
    h('div', { class: 'kpi', 'data-t': 'meal' }, h('span', { class: 'ico', html: icon('check') }), h('b', {}, String(beds.filter(b => b <= 30).length)), h('span', {}, 'nuits avant 00h30'))));
  // lien avec la productivité
  const early = [], late = [];
  Object.entries(S().sleep).forEach(([k, v]) => { if (v.bed == null) return; const dd = S().days[k]; const p = dd ? dayStats(dd).pct : null; if (p == null || !dd.tasks.length) return; (v.bed <= 30 ? early : late).push(p); });
  const am = a => Math.round(avg(a) * 100);
  body.append(h('section', { class: 'card insight' }, h('h3', {}, 'Sommeil et productivité'), early.length >= 2 && late.length >= 2 ? h('p', {}, `Après une nuit avant 00h30, tu valides ${am(early)} % de ta journée. Après une nuit plus tardive, ${am(late)} %.`) : h('p', { class: 'muted', style: { fontWeight: 700 } }, 'Il faut au moins deux nuits tôt et deux nuits tardives pour comparer. Continue de noter tes heures.')));
  body.append(h('div', { class: 'row' }, h('button', { class: 'btn soft grow', 'data-t': 'morning', onclick: () => { logSleep('wake'); sfx.pop(); buzz(10); toast(`Lever noté : ${fmt(new Date().getHours() * 60 + new Date().getMinutes())}`, { icon: 'sun', type: 'morning' }); changed(); }, html: `${icon('sun')} Je me lève` }), h('button', { class: 'btn soft grow', 'data-t': 'night', onclick: () => { logSleep('bed'); sfx.pop(); buzz(10); toast('Coucher noté. Bonne nuit.', { icon: 'moon', type: 'night' }); changed(); }, html: `${icon('moon')} Je me couche` })));
}

// ---------- Niveaux & badges ----------
function levels(body) {
  const xp = S().xp; const lvl = levelOf(xp); const lo = xpForLevel(lvl), hi = xpForLevel(lvl + 1);
  body.append(h('section', { class: 'card heroring lvl' }, ring((xp - lo) / (hi - lo), 150, 16, 'var(--c-morning)', h('div', { class: 'rl' }, h('b', {}, String(lvl)), h('span', {}, 'niveau'))),
    h('div', { class: 'grow' }, h('h3', {}, levelTitle(lvl)), h('p', { class: 'muted', style: { fontWeight: 700, margin: '4px 0 0' } }, `${xp} points`), h('p', { class: 'muted', style: { fontWeight: 700 } }, `Encore ${hi - xp} pour devenir ${levelTitle(lvl + 1)}`))));
  body.append(h('div', { class: 'ladder' }, ...LEVEL_TITLES.map((t, i) => h('div', { class: 'rung' + (i + 1 <= lvl ? ' on' : '') + (i + 1 === lvl ? ' cur' : '') }, h('i', {}, String(i + 1)), h('span', {}, t)))));
  const gs = globalStats(); gs.bestStreak = S().bestStreak;
  const got = BADGES.filter(b => S().badges[b.id]).length;
  body.append(h('div', { class: 'sec-title' }, h('h2', {}, 'Badges'), h('small', {}, `${got}/${BADGES.length}`)));
  body.append(h('div', { class: 'badges' }, ...BADGES.map(b => { const have = !!S().badges[b.id]; const v = Math.min(b.goal, b.val(gs)); return h('div', { class: 'badge' + (have ? ' on' : ''), 'data-t': b.t }, h('span', { class: 'medal', html: icon(have ? b.icon : 'eye', 26) }), h('b', {}, b.name), h('small', {}, have ? b.desc : `${v}/${b.goal}`), have ? null : h('div', { class: 'bp' }, h('i', { style: { transform: `scaleX(${v / b.goal})` } }))); })));
}
