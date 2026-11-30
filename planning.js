// Écran « Planning » : la semaine d'un coup d'œil
import { S } from './store.js';
import { h } from './ui.js';
import { icon, TYPE_ICON } from './art.js';
import { DAY_TYPES, TYPES, WEEK_EDIT } from './data.js';
import { getDay, weekData } from './engine.js';
import { today, addDays, weekStart, pad, DAYS, DAYS_S, MONTHS, pd, cap, dow, epochDay, fmt, daysBetween } from './util.js';
import { openDayType, navigate } from './sheets.js';

export function renderPlanning(root, ctx) {
  const ws = ctx.week || weekStart(today());
  root.className = 'screen planning' + (ctx.enter ? ' enter' : ''); root.innerHTML = '';
  let idx = 0; const I = el => { el.style.setProperty('--i', idx++); return el; };
  const a = pd(ws), b = pd(addDays(ws, 6));
  const range = a.getMonth() === b.getMonth() ? `${a.getDate()} – ${b.getDate()} ${MONTHS[b.getMonth()]}` : `${a.getDate()} ${MONTHS[a.getMonth()]} – ${b.getDate()} ${MONTHS[b.getMonth()]}`;
  const isThis = ws === weekStart(today());
  root.append(I(h('header', { class: 'top' },
    h('div', { class: 'who' }, h('div', {}, h('div', { class: 'kicker' }, isThis ? 'Cette semaine' : daysBetween(today(), ws) > 0 ? 'Semaine à venir' : 'Semaine passée'), h('h1', {}, range))),
    h('div', { class: 'chips' }, h('button', { class: 'iconbtn', 'aria-label': 'Semaine précédente', onclick: () => navigate('plan', { week: addDays(ws, -7) }), html: icon('left') }), h('button', { class: 'iconbtn', 'aria-label': 'Semaine suivante', onclick: () => navigate('plan', { week: addDays(ws, 7) }), html: icon('right') })))));

  // données (créer les jours à venir)
  for (let i = 0; i < 7; i++) { const dt = addDays(ws, i); if (daysBetween(today(), dt) >= 0) getDay(dt, true); }
  const w = weekData(ws);

  // cadence de la semaine
  const plannedSport = w.days.reduce((n, d) => n + ((S().days[d.date]?.tasks || []).filter(t => t.tag === 'sport').length), 0);
  const plannedTik = w.days.reduce((n, d) => n + ((S().days[d.date]?.tasks || []).filter(t => t.tag === 'tiktok').length), 0);
  const plannedIg = w.days.reduce((n, d) => n + ((S().days[d.date]?.tasks || []).filter(t => t.tag === 'insta').length), 0);
  const sat = S().days[addDays(ws, 5)];
  const ytDone = S().videos.some(v => v.publishedAt && weekStart(new Date(v.publishedAt).toISOString().slice(0, 10)) === ws);
  const cad = (ic, t, big, small, p) => h('div', { class: 'cad', 'data-t': t }, h('span', { class: 'bub', html: icon(ic) }), h('div', { class: 'grow' }, h('b', {}, big), h('small', {}, small)), h('div', { class: 'cbar' }, h('i', { style: { transform: `scaleX(${Math.min(1, p)})` } })));
  root.append(I(h('section', { class: 'card cadence' }, h('h3', {}, 'Rythme de la semaine'), h('div', { class: 'cads' },
    cad('youtube', 'edit', '1 vidéo, samedi', ytDone ? 'Publiée cette semaine' : 'Tri, montage, titre, publication', ytDone ? 1 : (w.editH / 9)),
    cad('tiktok', 'social', `${w.tiktok}/${plannedTik || 14} TikTok`, '2 vidéos par jour', plannedTik ? w.tiktok / plannedTik : 0),
    cad('insta', 'tidy', `${w.insta}/${plannedIg} photos Insta`, 'Une tous les 3 jours, 2 comptes', plannedIg ? w.insta / plannedIg : 0),
    cad('dumbbell', 'sport', `${w.sport}/${plannedSport || 4} séances`, '30 min, poids du corps', plannedSport ? w.sport / plannedSport : 0)))));

  // jours
  root.append(I(h('div', { class: 'sec-title' }, h('h2', {}, 'Les 7 jours'), h('small', {}, `${Math.round(w.pct * 100)} % faits`))));
  const list = h('div', { class: 'week' });
  w.days.forEach((wd, i) => {
    const d = S().days[wd.date]; const isToday = wd.date === today(); const past = daysBetween(today(), wd.date) < 0; const dd = pd(wd.date);
    const dtp = d ? DAY_TYPES[d.type] : null;
    const pct = wd.total ? wd.done / wd.total : 0; const C = 2 * Math.PI * 15;
    const key = d ? d.tasks.filter(t => t.tag === 'montage' || t.tag === 'ytpub' || t.tag === 'sport' || t.type === 'travel' && t.tag === 'train').slice(0, 3) : [];
    const bars = h('div', { class: 'daybars', 'aria-hidden': 'true' }); if (d) d.tasks.forEach(t => bars.append(h('i', { 'data-t': t.type, class: t.done ? 'on' : '', style: { left: `${Math.max(0, (t.start - 360) / 1080 * 100)}%`, width: `${Math.max(1.4, t.dur / 1080 * 100)}%` } })));
    const card = h('div', { class: 'daycard' + (isToday ? ' now' : '') + (past ? ' past' : ''), role: 'button', tabindex: 0, 'aria-label': `${DAYS[dd.getDay()]} ${dd.getDate()}`, onclick: () => navigate('today', { date: wd.date }), onkeydown: e => { if (e.key === 'Enter') navigate('today', { date: wd.date }); } },
      h('div', { class: 'dn' }, h('small', {}, DAYS_S[dd.getDay()]), h('b', {}, String(dd.getDate()))),
      h('div', { class: 'grow dmid' },
        h('div', { class: 'dline' }, dtp ? h('span', { class: 'dtchip', 'data-t': dtp.t }, h('i', { html: icon(dtp.icon, 13) }), dtp.label.replace('Journée ', '')) : h('span', { class: 'muted', style: { fontWeight: 700, fontSize: '13px' } }, 'Non ouverte'), ...(d && d.type === 'travel' && d.travel ? [h('span', { class: 'muted', style: { fontWeight: 700, fontSize: '12.5px' } }, `${fmt(d.travel.dep)} → ${fmt(d.travel.arr)}`)] : [])),
        key.length ? h('div', { class: 'dkey' }, key.map(t => t.title.replace('Séance : ', '').replace('Train ', '🚆 ')).join(' · ')) : (d ? h('div', { class: 'dkey' }, d.type === 'busy' ? 'Programme allégé' : '') : null),
        bars),
      h('div', { class: 'ring' }, h('svg', { viewBox: '0 0 40 40' }, h('circle', { cx: 20, cy: 20, r: 15, fill: 'none', stroke: 'var(--line)', 'stroke-width': 5 }), h('circle', { cx: 20, cy: 20, r: 15, fill: 'none', stroke: pct >= .6 ? 'var(--c-meal)' : 'var(--c-sport)', 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-dasharray': C, 'stroke-dashoffset': C * (1 - pct), transform: 'rotate(-90 20 20)' })), h('span', {}, wd.total ? Math.round(pct * 100) : '–')),
      !past ? h('button', { class: 'iconbtn mini-btn', 'aria-label': 'Changer le type de journée', onclick: e => { e.stopPropagation(); openDayType(wd.date); }, html: icon('swap') }) : null);
    list.append(card);
  });
  root.append(I(list));

  // semaine type
  root.append(I(h('div', { class: 'sec-title' }, h('h2', {}, 'Ta semaine vidéo'), h('small', {}, 'à rebours depuis samedi'))));
  const order = [1, 2, 3, 4, 5, 6, 0];
  root.append(I(h('section', { class: 'card vidweek' }, ...order.map(k => h('div', { class: 'vrow' + (dow(today()) === k ? ' now' : '') }, h('b', {}, cap(DAYS[k]).slice(0, 3) + '.'), h('span', {}, WEEK_EDIT[k].title))))));
}
