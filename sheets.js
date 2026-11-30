// Feuilles partagées : ajout intelligent, édition de tâche, type de journée, tentation, bilan, rattrapage
import { S, update } from './store.js';
import { h, openSheet, toast, confirmBox, ico } from './ui.js';
import { icon, TYPE_ICON } from './art.js';
import { TYPES, TYPE_KEYS, DAY_TYPES, IDEA_STARTERS, WORKOUTS, WORKOUT_ORDER, DEFAULT_DUR, NETWORKS } from './data.js';
import { getDay, addTask, updateTask, deleteTask, setDayType, parseTaskText, suggestSlots, findSlot, slotChoices, weekData, checkProgress, globalStats } from './engine.js';
import { today, nowMin, fmt, fmtDur, parseHM, longDate, shortDate, addDays, pad, weekStart, cap } from './util.js';
import { buzz, sfx, springAnim, confetti } from './fx.js';
import { openFocus, openWorkout } from './timer.js';
import { listenOnce, canListen } from './voice.js';

const emit = (name, detail) => document.dispatchEvent(new CustomEvent(name, { detail }));
export const changed = () => emit('data-changed');
export const navigate = (tab, extra = {}) => emit('navigate', { tab, ...extra });

export function typeGrid(value, onChange) {
  const grid = h('div', { class: 'typegrid' });
  TYPE_KEYS.forEach(k => grid.append(h('button', { 'data-t': k, 'aria-pressed': String(k === value), onclick: e => { grid.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true'); onChange(k); buzz(8); } }, h('span', { html: icon(TYPE_ICON[k]) }), TYPES[k].short)));
  return grid;
}
const dateLabel = d => d === today() ? "Aujourd'hui" : d === addDays(today(), 1) ? 'Demain' : cap(shortDate(d));

// ---------- Ajout intelligent : « J'ai envie de faire… » ----------
export function openAdd({ date, start, text = '' } = {}) {
  let slots = [], parsed = null;
  openSheet({
    title: "J'ai envie de…", cls: 'wide',
    build: (inner, api) => {
      const input = h('textarea', { class: 'input', rows: 2, placeholder: 'ex : appeler mamie, une heure d\'anglais ce soir, trier mes photos de Zurich', 'aria-label': 'Tâche à faire' }); input.value = text;
      const mic = h('button', { class: 'iconbtn', 'aria-label': 'Dicter', html: icon('mic'), onclick: () => { if (!canListen) return toast('Dictée indisponible sur ce navigateur.', { icon: 'mic' }); mic.style.background = 'var(--c-sport)'; mic.style.color = '#fff'; listenOnce({ onInterim: t => { input.value = t; preview(); }, onFinal: t => { input.value = t; preview(); go(); }, onEnd: () => { mic.style.background = ''; mic.style.color = ''; } }); } });
      const prev = h('div', { class: 'add-prev' });
      const out = h('div', { class: 'add-out' });
      const examples = h('div', { class: 'ass-chips' }, ...IDEA_STARTERS.map(x => h('button', { class: 'chip', onclick: () => { input.value = x; preview(); input.focus(); } }, x)));
      const go = () => {
        if (!input.value.trim()) return input.focus();
        parsed = parseTaskText(input.value);
        if (start != null && date) slots = [{ date, start, dur: parsed.dur, preferred: true }]; else slots = suggestSlots(parsed);
        out.innerHTML = '';
        if (!slots.length) { out.append(h('div', { class: 'alert', style: { '--a': 'var(--c-tidy)' } }, h('span', { class: 'ic', html: icon('calendar') }), h('div', {}, h('b', {}, 'Aucun créneau libre'), h('span', {}, 'Les 8 prochains jours sont pleins pour cette durée. Essaie une durée plus courte.')))); return; }
        const best = slots.find(s => s.preferred) || slots[0];
        out.append(h('button', { class: 'btn block coral', onclick: () => place(best), html: `${icon('sparkle')} Placer pour moi : ${dateLabel(best.date)} à ${fmt(best.start)}` }));
        if (slots.length > 1) { out.append(h('p', { class: 'muted', style: { margin: '2px 4px', fontWeight: 700, fontSize: '13px' } }, 'Ou choisis un autre moment :')); out.append(h('div', { class: 'slots' }, ...slots.map(s => h('button', { class: 'slot' + (s === best ? ' best' : ''), 'data-t': parsed.type, onclick: () => place(s) }, h('b', {}, fmt(s.start)), h('span', {}, `${dateLabel(s.date)} · ${fmtDur(parsed.dur)}`), s === best ? h('i', {}, 'Conseillé') : null)))); }
      };
      const place = s => {
        const t = addTask(s.date, { title: parsed.title, type: parsed.type, start: s.start, dur: parsed.dur, imp: false }); sfx.pop(); buzz([10, 30, 10]);
        api.close(); const id = t.id, dt = s.date; changed(); navigate('today', { date: dt, highlight: id });
        toast(`Placé à ${fmt(s.start)}`, { icon: 'check', type: parsed.type, action: 'Annuler', onAction: () => { deleteTask(dt, id); changed(); }, action2: 'Déplacer', onAction2: () => openTaskEditor(dt, id), ms: 5200 });
      };
      function preview() {
        const v = input.value.trim(); prev.innerHTML = ''; if (!v) return;
        const p = parseTaskText(v);
        prev.append(h('div', { class: 'tk-prev', 'data-t': p.type }, h('span', { class: 'ico', html: icon(TYPE_ICON[p.type]) }), h('b', {}, p.title), h('span', {}, `${TYPES[p.type].label} · ${fmtDur(p.dur)}`)));
      }
      input.addEventListener('input', preview); input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); } });
      inner.append(h('div', { class: 'row' }, h('div', { class: 'grow' }, input), mic), prev, h('button', { class: 'btn block', onclick: go, html: `${icon('search' in {} ? 'search' : 'sparkle')} Trouver une place` }), out, examples);
      if (start != null) inner.prepend(h('p', { class: 'muted', style: { fontWeight: 700 } }, `Créneau choisi : ${fmt(start)}`));
      setTimeout(() => { input.focus(); if (text) { preview(); go(); } }, 350);
    },
  });
}

// ---------- Édition d'une tâche ----------
export function openTaskEditor(date, id) {
  const d = getDay(date, false); const t = d && d.tasks.find(x => x.id === id); if (!t) return;
  const draft = { title: t.title, type: t.type, start: t.start, dur: t.dur, note: t.note || '' };
  openSheet({
    title: 'Modifier la tâche', cls: 'wide',
    build: (inner, api) => {
      const title = h('input', { class: 'input', value: draft.title, 'aria-label': 'Titre' }); title.oninput = () => draft.title = title.value;
      const time = h('input', { class: 'input', type: 'time', value: fmt(draft.start), 'aria-label': 'Heure' });
      const warn = h('div', { class: 'alert', style: { '--a': 'var(--c-tidy)', display: 'none' } }, h('span', { class: 'ic', html: icon('info') }), h('div', {}, h('b', {}, 'Chevauchement'), h('span', { class: 'w' })));
      const check = () => { const o = d.tasks.find(x => x.id !== id && !x.passive && !t.passive && draft.start < x.start + x.dur && draft.start + draft.dur > x.start); warn.style.display = o ? 'flex' : 'none'; if (o) warn.querySelector('.w').textContent = `Se superpose avec « ${o.title} » (${fmt(o.start)}).`; };
      time.onchange = () => { draft.start = parseHM(time.value); check(); };
      const dur = h('output', {}, fmtDur(draft.dur));
      const step = n => { draft.dur = Math.max(5, Math.min(480, draft.dur + n)); dur.textContent = fmtDur(draft.dur); check(); };
      const note = h('textarea', { class: 'input', placeholder: 'Note (facultatif)' }); note.value = draft.note; note.oninput = () => draft.note = note.value;
      const shift = n => { draft.start = Math.max(0, Math.min(1440 - draft.dur, draft.start + n)); time.value = fmt(draft.start); check(); buzz(8); };
      const other = () => { const rest = d.tasks.filter(x => x.id !== id); const ch = slotChoices(rest, draft.dur, Math.max(6 * 60, S().settings.wake), 1440, draft.start, true).filter(s => Math.abs(s - draft.start) >= 5); if (!ch.length) return toast('Aucun autre créneau libre', { icon: 'info' }); draft.start = ch.sort((a, b) => Math.abs(a - draft.start) - Math.abs(b - draft.start))[0]; time.value = fmt(draft.start); check(); sfx.pop(); };
      inner.append(
        h('div', { class: 'field' }, h('label', {}, 'Titre'), title),
        h('div', { class: 'field' }, h('label', {}, 'Type'), typeGrid(draft.type, k => draft.type = k)),
        h('div', { class: 'row', style: { alignItems: 'flex-end' } }, h('div', { class: 'field grow' }, h('label', {}, 'Heure'), time),
          h('div', { class: 'field' }, h('label', {}, 'Durée'), h('div', { class: 'stepper' }, h('button', { onclick: () => step(-15), 'aria-label': 'Moins' }, '−'), dur, h('button', { onclick: () => step(15), 'aria-label': 'Plus' }, '+')))),
        h('div', { class: 'row' }, h('button', { class: 'btn ghost sm', onclick: () => shift(-15) }, '−15 min'), h('button', { class: 'btn ghost sm', onclick: () => shift(15) }, '+15 min'), h('button', { class: 'btn soft sm grow', 'data-t': 'project', onclick: other, html: `${icon('swap')} Autre créneau` })),
        warn, h('div', { class: 'field' }, h('label', {}, 'Note'), note),
        (t.workout ? h('button', { class: 'btn soft block', 'data-t': 'sport', onclick: () => { api.close(); setTimeout(() => openWorkout(t.workout === 'A' ? 'A' : t.workout, { date, taskId: id }), 300); }, html: `${icon('dumbbell')} Lancer la séance guidée` }) : null),
        h('div', { class: 'row' },
          h('button', { class: 'btn ghost grow', style: { color: 'var(--c-sport)' }, onclick: async () => { api.close(); deleteTask(date, id); changed(); toast('Tâche supprimée', { icon: 'trash', action: 'Annuler', onAction: () => { update(st => { st.days[date].tasks.push(t); st.days[date].tasks.sort((a, b) => a.start - b.start); }); changed(); } }); }, html: `${icon('trash')} Supprimer` }),
          h('button', { class: 'btn grow', onclick: () => { updateTask(date, id, { ...draft, title: draft.title.trim() || t.title }); api.close(); changed(); sfx.pop(); }, html: `${icon('check')} Enregistrer` })));
      check();
    },
  });
}

// ---------- Type de journée ----------
export function openDayType(date) {
  const d = getDay(date); if (!d) return;
  openSheet({
    title: 'Type de journée', build: (inner, api) => {
      const list = h('div', { class: 'daytypes' });
      const apply = async (k, travel) => {
        if (d.tasks.some(x => x.done && x.kind === 'auto') && k !== d.type && !(await confirmBox({ title: 'Changer de programme ?', text: 'Le programme sera recréé. Les tâches déjà cochées de ce jour seront remises à zéro.', ok: 'Changer' }))) return;
        setDayType(date, k, travel); api.close(); changed(); sfx.pop(); buzz(15); toast(DAY_TYPES[k].label + ' : programme prêt', { icon: DAY_TYPES[k].icon, type: DAY_TYPES[k].t });
      };
      Object.entries(DAY_TYPES).forEach(([k, v]) => list.append(h('button', { class: 'daytype', 'data-t': v.t, 'aria-pressed': String(d.type === k), onclick: () => k === 'travel' ? travelForm() : apply(k) }, h('span', { class: 'bub', html: icon(v.icon) }), h('div', {}, h('b', {}, v.label), h('span', {}, v.desc)))));
      inner.append(h('p', { class: 'muted', style: { fontWeight: 700 } }, `${cap(longDate(date))}`), list);
      function travelForm() {
        const tr = d.travel || { dep: 8 * 60 + 30, arr: 12 * 60, from: 'Nantes', to: '' };
        inner.innerHTML = ''; const dep = h('input', { class: 'input', type: 'time', value: fmt(tr.dep) }), arr = h('input', { class: 'input', type: 'time', value: fmt(tr.arr) });
        const from = h('input', { class: 'input', placeholder: 'Départ (ex : Nantes)', value: tr.from || '' }), to = h('input', { class: 'input', placeholder: 'Arrivée (ex : Paris)', value: tr.to || '' });
        inner.append(h('p', { class: 'muted', style: { fontWeight: 700 } }, 'Entre tes horaires, l\'appli place lever, repas et coucher autour du train.'),
          h('div', { class: 'row' }, h('div', { class: 'field grow' }, h('label', {}, 'Départ du train'), dep), h('div', { class: 'field grow' }, h('label', {}, 'Arrivée'), arr)),
          h('div', { class: 'row' }, h('div', { class: 'field grow' }, h('label', {}, 'De'), from), h('div', { class: 'field grow' }, h('label', {}, 'À'), to)),
          h('button', { class: 'btn block', onclick: () => { let a = parseHM(arr.value), b = parseHM(dep.value); if (a <= b) a = b + 60; apply('travel', { dep: b, arr: a, from: from.value.trim(), to: to.value.trim() }); }, html: `${icon('train')} Créer le programme voyage` }));
      }
    },
  });
}

// ---------- « Je suis tenté » ----------
export function openTempted() {
  const d = getDay(today()); const n = nowMin();
  const cur = d.tasks.find(t => t.start <= n && n < t.start + t.dur && !t.done) || d.tasks.find(t => t.start > n && !t.done) || d.tasks.find(t => !t.done);
  openSheet({
    title: 'Pose le téléphone', cls: 'wide', build: (inner, api) => {
      inner.append(h('p', { class: 'muted', style: { fontWeight: 700, fontSize: '17px' } }, 'Le fil ne s\'arrêtera jamais tout seul. Toi, si. Voici ta prochaine étape :'));
      if (cur) inner.append(h('div', { class: 'tk-prev big', 'data-t': cur.type }, h('span', { class: 'ico', html: icon(TYPE_ICON[cur.type]) }), h('b', {}, cur.title), h('span', {}, `${fmt(cur.start)} · ${fmtDur(cur.dur)}`)));
      inner.append(
        h('button', { class: 'btn block coral', onclick: () => { api.close(); setTimeout(() => openFocus({ task: cur, date: today(), mode: 'quick' }), 300); }, html: `${icon('bolt')} Juste 2 minutes sur cette tâche` }),
        h('button', { class: 'btn block ghost', onclick: () => { api.close(); setTimeout(() => openFocus({ mode: 'breath', onDone: () => { update(st => { st.counters.resisted++; }); toast('Envie passée. Bien joué.', { icon: 'check' }); changed(); } }), 300); }, html: `${icon('moon')} Respirer 1 minute` }),
        h('button', { class: 'btn block ghost', onclick: () => { update(st => { st.counters.resisted++; st.xp += 5; }); const p = checkProgress(); api.close(); confetti({ count: 40 }); sfx.check(); buzz([15, 30, 15]); toast('Téléphone posé : +5 points', { icon: 'phoneoff', type: 'night' }); changed(); }, html: `${icon('phoneoff')} J'ai posé mon téléphone` }),
        h('p', { class: 'muted', style: { textAlign: 'center', fontSize: '13px', fontWeight: 700 } }, `Tu as déjà résisté ${S().counters.resisted} fois.`));
    },
  });
}

// ---------- Choix de séance ----------
export function openWorkoutPicker(date = today(), taskId) {
  openSheet({
    title: 'Séance de sport', build: (inner, api) => {
      inner.append(h('p', { class: 'muted', style: { fontWeight: 700 } }, '30 minutes, au poids du corps, sans matériel. Minuteur et exercices guidés.'));
      WORKOUT_ORDER.forEach(k => { const w = WORKOUTS[k]; inner.append(h('button', { class: 'daytype', 'data-t': 'sport', onclick: () => { api.close(); setTimeout(() => openWorkout(k, { date, taskId }), 300); } }, h('span', { class: 'bub', html: icon('dumbbell') }), h('div', {}, h('b', {}, w.name), h('span', {}, w.focus)))); });
    },
  });
}

// ---------- Bilan de la semaine ----------
export const GOALS = [
  { id: 'sport4', label: '4 séances de sport', f: w => w.sport >= 4 },
  { id: 'pub1', label: '1 vidéo YouTube publiée', f: () => S().videos.some(v => v.publishedAt && weekStart(new Date(v.publishedAt).toISOString().slice(0, 10)) === weekStart(today())) },
  { id: 'days7', label: '7 jours à plus de 60 %', f: w => w.days.filter(x => x.total && x.done / x.total >= .6).length >= 7 },
  { id: 'tiktok14', label: '14 posts TikTok', f: w => w.tiktok >= 14 },
  { id: 'night5', label: 'Se coucher avant 00h30, 5 fois', f: () => false },
  { id: 'edit6', label: '6 heures de montage', f: w => w.editH >= 6 },
];
export function openBilan(weekStartDate = weekStart(today())) {
  const w = weekData(weekStartDate); const next = addDays(weekStartDate, 7); const cur = S().weeklyGoals[next];
  openSheet({
    title: 'Bilan de la semaine', cls: 'wide', build: inner => {
      const pct = Math.round(w.pct * 100);
      const msg = pct >= 75 ? 'Semaine solide. Tu as tenu le rythme.' : pct >= 50 ? 'Pas mal du tout. Une ou deux habitudes à remonter.' : 'Semaine difficile, ça arrive. On repart propre lundi.';
      inner.append(h('div', { class: 'bilan-hero' }, h('div', { class: 'big' }, pct, h('sup', {}, '%')), h('p', {}, msg)),
        h('div', { class: 'kpis' }, ...[['dumbbell', w.sport, 'séances de sport', 'sport'], ['clapper', w.editH.toFixed(1).replace('.', ',') + ' h', 'de montage', 'edit'], ['tiktok', w.tiktok, 'posts TikTok', 'social'], ['insta', w.insta, 'posts Instagram', 'tidy']].map(([ic, v, l, t]) => h('div', { class: 'kpi', 'data-t': t }, h('span', { class: 'ico', html: icon(ic) }), h('b', {}, String(v)), h('span', {}, l)))),
        h('div', { class: 'sec-title', style: { margin: '10px 0 0' } }, h('h2', {}, 'Objectif de la semaine prochaine')),
        h('div', { class: 'goals' }, ...GOALS.map(g => { const b = h('button', { class: 'goal', 'aria-pressed': String(cur === g.id), onclick: () => { update(st => { st.weeklyGoals[next] = g.id; }); inner.querySelectorAll('.goal').forEach(x => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); sfx.pop(); buzz(10); } }, h('i', { html: icon('check') }), g.label); return b; })));
    },
  });
}

// ---------- Rattrapage ----------
export function openCatchup(info) {
  openSheet({
    title: 'Journée de rattrapage', cls: 'wide', build: (inner, api) => {
      inner.append(h('p', { class: 'muted', style: { fontWeight: 700 } }, 'Hier, certaines tâches importantes n\'ont pas été faites. Je les ai replacées aujourd\'hui dans les créneaux libres.'));
      info.moved.forEach(m => inner.append(h('div', { class: 'tk-prev', 'data-t': m.type }, h('span', { class: 'ico', html: icon(TYPE_ICON[m.type]) }), h('b', {}, m.title), h('span', {}, `Déplacée à ${fmt(m.start)}`))));
      if (info.dropped.length) {
        inner.append(h('div', { class: 'sec-title', style: { margin: '10px 0 0' } }, h('h2', {}, 'Laissées de côté'), h('small', {}, 'Secondaires')));
        info.dropped.forEach(m => inner.append(h('div', { class: 'tk-prev', 'data-t': m.type, style: { opacity: .8 } }, h('span', { class: 'ico', html: icon(TYPE_ICON[m.type]) }), h('b', {}, m.title), h('button', { class: 'btn soft sm', onclick: e => { api.close(); openAdd({ text: m.title }); } }, 'Reprendre'))));
      }
      inner.append(h('button', { class: 'btn block', onclick: () => api.close() }, 'C\'est reparti'));
    },
  });
}
