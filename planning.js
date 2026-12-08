// Écran « Planning » : la semaine d'un coup d'œil
import { S } from './store.js';
import { h } from './ui.js';
import { icon, TYPE_ICON } from './art.js';
import { DAY_TYPES, TYPES, WEEK_EDIT } from './data.js';
import { getDay, weekData } from './engine.js';
import { today, nowMin, addDays, weekStart, pad, DAYS, DAYS_S, MONTHS, pd, cap, dow, epochDay, fmt, daysBetween } from './util.js';
import { openDayType, navigate, openTrip, askRemoveTrip } from './sheets.js';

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

  const trips = (S().trips || []).filter(t => t.end >= today()).sort((x, y) => x.start < y.start ? -1 : 1);
  root.append(I(h('section', { class: 'card' }, h('div', { class: 'sethead' }, h('span', { class: 'bub', html: icon('train') }), h('h3', {}, 'Voyages')),
    ...trips.map(t => h('div', { class: 'setrow' }, h('div', { class: 'grow' }, h('b', {}, t.title), h('small', {}, `Du ${t.start.slice(8)}/${t.start.slice(5, 7)} au ${t.end.slice(8)}/${t.end.slice(5, 7)}`)), h('button', { class: 'iconbtn', 'aria-label': 'Supprimer le voyage ' + t.title, onclick: () => askRemoveTrip(t.id), html: icon('trash') }))),
    h('button', { class: 'btn soft block', style: { marginTop: trips.length ? '10px' : 0 }, onclick: () => openTrip(), html: `${icon('plus')} Ajouter un voyage` }))));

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

  // emploi du temps : jours de gauche à droite, heures de haut en bas
  root.append(I(h('div', { class: 'sec-title' }, h('h2', {}, 'Ton emploi du temps'), h('div', { class: 'chips' }, !isThis ? h('button', { class: 'chip', onclick: () => navigate('plan', { week: weekStart(today()) }) }, 'Aujourd\'hui') : null, h('button', { class: 'iconbtn', 'aria-label': 'Semaine précédente', onclick: () => navigate('plan', { week: addDays(ws, -7) }), html: icon('left') }), h('button', { class: 'iconbtn', 'aria-label': 'Semaine suivante', onclick: () => navigate('plan', { week: addDays(ws, 7) }), html: icon('right') })))));
  const PX = 30; let h0 = 6; w.days.forEach(wd => (S().days[wd.date]?.tasks || []).forEach(t => { h0 = Math.min(h0, Math.floor(t.start / 60)); })); const h1 = 24, H = (h1 - h0) * PX;
  const gut = h('div', { class: 'tt-gut', style: { height: H + 'px' } }); for (let k = h0; k < h1; k += 2) gut.append(h('span', { style: { top: (k - h0) * PX + 'px' } }, k + 'h'));
  const tt = h('div', { class: 'tt' }, h('div', { class: 'tt-corner' }), ...w.days.map(wd => { const dd = pd(wd.date); const isT = wd.date === today(); return h('button', { class: 'tt-head' + (isT ? ' now' : ''), 'aria-label': `${DAYS[dd.getDay()]} ${dd.getDate()}`, onclick: () => navigate('today', { date: wd.date }) }, h('small', {}, DAYS_S[dd.getDay()]), h('b', {}, String(dd.getDate()))); }), gut);
  w.days.forEach(wd => {
    const d = S().days[wd.date]; const isT = wd.date === today(); const past = daysBetween(today(), wd.date) < 0;
    const col = h('div', { class: 'tt-col' + (isT ? ' now' : '') + (past ? ' past' : ''), style: { height: H + 'px' }, onclick: () => navigate('today', { date: wd.date }) });
    if (d) d.tasks.filter(t => t.type !== 'night' || t.dur < 600).forEach(t => {
      const top = Math.max(0, (t.start - h0 * 60) / 60 * PX), hh = Math.max(5, Math.min(t.dur / 60 * PX, H - top) - 1);
      col.append(h('i', { class: 'tt-b' + (t.done ? ' on' : '') + (t.opt ? ' opt' : '') + (t.tag === 'train' ? ' train' : ''), 'data-t': t.type, title: `${fmt(t.start)} ${t.title}`, style: { top: top + 'px', height: hh + 'px' } }, hh >= 14 ? h('span', {}, t.title.replace('Séance : ', '').replace(/^Train .*/, 'Train')) : null));
    });
    if (isT) { const n = nowMin(); if (n >= h0 * 60) col.append(h('u', { class: 'tt-now', style: { top: (n - h0 * 60) / 60 * PX + 'px' } })); }
    tt.append(col);
  });
  const wrap = h('section', { class: 'card ttwrap' }, tt); let sx = 0, sy = 0;
  wrap.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  wrap.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8) navigate('plan', { week: addDays(ws, dx < 0 ? 7 : -7) }); }, { passive: true });
  root.append(I(wrap));

  // semaine type
  root.append(I(h('div', { class: 'sec-title' }, h('h2', {}, 'Ta semaine vidéo'), h('small', {}, 'à rebours depuis samedi'))));
  const order = [1, 2, 3, 4, 5, 6, 0];
  root.append(I(h('section', { class: 'card vidweek' }, ...order.map(k => h('div', { class: 'vrow' + (dow(today()) === k ? ' now' : '') }, h('b', {}, cap(DAYS[k]).slice(0, 3) + '.'), h('span', {}, WEEK_EDIT[k].title))))));
}
