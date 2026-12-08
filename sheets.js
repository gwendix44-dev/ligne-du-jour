// Feuilles partagées : ajout intelligent, édition de tâche, type de journée, tentation, bilan, rattrapage
import { S, update } from './store.js';
import { h, openSheet, toast, confirmBox, ico, segmented } from './ui.js';
import { icon, TYPE_ICON } from './art.js';
import { TYPES, TYPE_KEYS, DAY_TYPES, IDEA_STARTERS, WORKOUTS, WORKOUT_ORDER, DEFAULT_DUR, NETWORKS } from './data.js';
import { getDay, addTask, updateTask, deleteTask, setDayType, addTrip, removeTrip, addFixedEvent, fillerIdeas, parseTaskText, suggestSlots, findSlot, slotChoices, weekData, checkProgress, globalStats } from './engine.js';
import { daysBetween as daysBetweenDates, today, nowMin, fmt, fmtDur, parseHM, longDate, shortDate, addDays, pad, weekStart, cap } from './util.js';
import { buzz, sfx, springAnim, confetti } from './fx.js';
import { openFocus, openWorkout } from './timer.js';
import { listenOnce, canListen, surpriseIdeas } from './voice.js';

const emit = (name, detail) => document.dispatchEvent(new CustomEvent(name, { detail }));
export const changed = () => emit('data-changed');
export const navigate = (tab, extra = {}) => emit('navigate', { tab, ...extra });

export function typeGrid(value, onChange, keys = TYPE_KEYS.filter(k => k !== 'morning' || value === 'morning')) {
  const grid = h('div', { class: 'typegrid' });
  keys.forEach(k => grid.append(h('button', { 'data-t': k, 'aria-pressed': String(k === value), onclick: e => { grid.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true'); onChange(k); buzz(8); } }, h('span', { html: icon(TYPE_ICON[k]) }), TYPES[k].short)));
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
      const autoBox = h('div', { class: 'addbox' }, h('div', { class: 'row' }, h('div', { class: 'grow' }, input), mic), prev, h('button', { class: 'btn block', onclick: go, html: `${icon('sparkle')} Trouver une place` }), out, examples);
      // ----- mode 2 : date et heures précises, comme un agenda -----
      const fx = { title: '', type: 'busy', date: date || today(), start: start != null ? start : Math.min(1380, Math.ceil((nowMin() + 15) / 15) * 15), end: null, from: '', to: '', adapt: true };
      fx.end = Math.min(1439, fx.start + 60);
      const fTitle = h('input', { class: 'input', placeholder: 'Titre, ex : Train Nantes → Paris', 'aria-label': 'Titre' }); fTitle.oninput = () => { fx.title = fTitle.value; };
      const fDate = h('input', { class: 'input', type: 'date', value: fx.date, 'aria-label': 'Date' }); fDate.onchange = () => { if (fDate.value) fx.date = fDate.value; fEndDate.min = fx.date; if (fEndDate.value && fEndDate.value < fx.date) fEndDate.value = ''; };
      const fEndDate = h('input', { class: 'input', type: 'date', min: fx.date, 'aria-label': 'Date de fin (plusieurs jours)' });
      const fStart = h('input', { class: 'input', type: 'time', value: fmt(fx.start), 'aria-label': 'Début' }); const fEnd = h('input', { class: 'input', type: 'time', value: fmt(fx.end), 'aria-label': 'Fin' });
      fStart.onchange = () => { const d = fx.end - fx.start; fx.start = parseHM(fStart.value); if (fx.end <= fx.start) { fx.end = Math.min(1439, fx.start + Math.max(30, d)); fEnd.value = fmt(fx.end); } else if (d > 0) { fx.end = Math.min(1439, fx.start + d); fEnd.value = fmt(fx.end); } };
      fEnd.onchange = () => { fx.end = parseHM(fEnd.value); };
      const travelBox = h('div', { class: 'field hidden' },
        h('div', { class: 'row' }, h('div', { class: 'field grow' }, h('label', {}, 'De'), (() => { const i = h('input', { class: 'input', placeholder: 'Nantes' }); i.oninput = () => { fx.from = i.value.trim(); }; return i; })()), h('div', { class: 'field grow' }, h('label', {}, 'Vers'), (() => { const i = h('input', { class: 'input', placeholder: 'Paris' }); i.oninput = () => { fx.to = i.value.trim(); }; return i; })())),
        h('label', { class: 'checkrow' }, (() => { const c = h('input', { type: 'checkbox', checked: true }); c.onchange = () => { fx.adapt = c.checked; }; return c; })(), h('span', {}, 'Adapter le programme de cette journée au voyage')));
      const fType = typeGrid(fx.type, k => { fx.type = k; travelBox.classList.toggle('hidden', k !== 'travel'); });
      const fMsg = h('div', { class: 'add-out' });
      const save = () => {
        const title = fx.title.trim() || (fx.type === 'travel' ? `Train ${fx.from || 'Départ'} → ${fx.to || 'Arrivée'}` : TYPES[fx.type].label);
        if (fEndDate.value && fEndDate.value > fx.date) {
          const r = addTrip(fx.title.trim() || TYPES[fx.type].label, fx.date, fEndDate.value, { startMin: parseHM(fStart.value), endMin: parseHM(fEnd.value), type: fx.type });
          if (r.error) { fMsg.innerHTML = ''; fMsg.append(h('p', { class: 'warnline' }, r.error)); return; }
          sfx.pop(); buzz([10, 30, 10]); const d0 = fx.date; api.close(); changed(); navigate('today', { date: d0 }); toast(`${fx.title.trim() || TYPES[fx.type].label} : du ${shortDate(d0)} au ${shortDate(fEndDate.value)}`, { icon: 'check', type: fx.type, ms: 5200 }); return;
        }
        if (fx.end <= fx.start) { fMsg.innerHTML = ''; fMsg.append(h('p', { class: 'warnline' }, 'La fin doit être après le début.')); return; }
        if (daysBetweenDates(today(), fx.date) < 0) { fMsg.innerHTML = ''; fMsg.append(h('p', { class: 'warnline' }, 'Cette date est passée.')); return; }
        let id = null, moved = [];
        if (fx.type === 'travel' && !fx.from && !fx.to) { const m = fx.title.replace(/^train\s+/i, '').match(/^(.+?)\s*(?:→|->|>| vers )\s*(.+)$/i); if (m) { fx.from = m[1].trim(); fx.to = m[2].trim(); } }
        if (fx.type === 'travel' && fx.adapt) { getDay(fx.date, true); setDayType(fx.date, 'travel', { dep: fx.start, arr: fx.end, from: fx.from, to: fx.to }); const d = getDay(fx.date, false); id = (d.tasks.find(t => t.tag === 'train') || {}).id; }
        else { const r = addFixedEvent(fx.date, { title, type: fx.type, start: fx.start, dur: fx.end - fx.start }); id = r.task.id; moved = r.moved; }
        sfx.pop(); buzz([10, 30, 10]); const dt = fx.date; api.close(); changed(); navigate('today', { date: dt, highlight: id });
        const mv = moved.filter(m => m.to != null).length; toast(`${title} · ${fmt(fx.start)}–${fmt(fx.end)}${mv ? ` · ${mv} tâche${mv > 1 ? 's' : ''} déplacée${mv > 1 ? 's' : ''}` : ''}`, { icon: 'check', type: fx.type, action: 'Modifier', onAction: () => openTaskEditor(dt, id), ms: 5200 });
      };
      const fixedBox = h('div', { class: 'addbox hidden' }, h('div', { class: 'field' }, h('label', {}, 'Titre'), fTitle), h('div', { class: 'field' }, h('label', {}, 'Type'), fType), travelBox,
        h('div', { class: 'row' }, h('div', { class: 'field grow' }, h('label', {}, 'Date de début'), fDate), h('div', { class: 'field grow' }, h('label', {}, 'Date de fin (si plusieurs jours)'), fEndDate)), h('small', { class: 'muted', style: { fontWeight: 700 } }, 'Avec une date de fin : l’heure de début vaut pour le premier jour, l’heure de fin pour le dernier. Les journées restent sinon vides.'), h('div', { class: 'row' }, h('div', { class: 'field grow' }, h('label', {}, 'Début'), fStart), h('div', { class: 'field grow' }, h('label', {}, 'Fin'), fEnd)), fMsg,
        h('button', { class: 'btn block coral', onclick: save, html: `${icon('check')} Ajouter à l'agenda` }));
      const mode = segmented([{ v: 'auto', l: 'Trouver une place' }, { v: 'fixed', l: 'Date et heure' }], start != null ? 'fixed' : 'auto', v => { autoBox.classList.toggle('hidden', v !== 'auto'); fixedBox.classList.toggle('hidden', v !== 'fixed'); if (v === 'fixed') setTimeout(() => fTitle.focus(), 80); else setTimeout(() => input.focus(), 80); });
      inner.append(mode, autoBox, fixedBox);
      if (start != null) { autoBox.classList.add('hidden'); fixedBox.classList.remove('hidden'); }
      setTimeout(() => { if (start == null) input.focus(); if (text) { preview(); go(); } }, 350);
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
      const other = () => { const rest = d.tasks.filter(x => x.id !== id); const ch = slotChoices(rest, draft.dur, Math.max(6 * 60, S().settings.wake), 1440, draft.start, true, draft.type).filter(s => Math.abs(s - draft.start) >= 5); if (!ch.length) return toast('Aucun autre créneau libre', { icon: 'info' }); draft.start = ch.sort((a, b) => Math.abs(a - draft.start) - Math.abs(b - draft.start))[0]; time.value = fmt(draft.start); check(); sfx.pop(); };
      inner.append(
        h('div', { class: 'field' }, h('label', {}, 'Titre'), title),
        h('div', { class: 'field' }, h('label', {}, 'Type'), typeGrid(draft.type, k => draft.type = k)),
        h('div', { class: 'row', style: { alignItems: 'flex-end' } }, h('div', { class: 'field grow' }, h('label', {}, 'Heure'), time),
          h('div', { class: 'field' }, h('label', {}, 'Durée'), h('div', { class: 'stepper' }, h('button', { onclick: () => step(-15), 'aria-label': 'Moins' }, '−'), dur, h('button', { onclick: () => step(15), 'aria-label': 'Plus' }, '+')))),
        h('div', { class: 'row' }, h('button', { class: 'btn ghost sm', onclick: () => shift(-15) }, '−15 min'), h('button', { class: 'btn ghost sm', onclick: () => shift(15) }, '+15 min'), h('button', { class: 'btn soft sm grow', 'data-t': 'project', onclick: other, html: `${icon('swap')} Autre créneau` })),
        warn, h('div', { class: 'field' }, h('label', {}, 'Note'), note),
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
      Object.entries(DAY_TYPES).filter(([k, v]) => !v.hidden).forEach(([k, v]) => list.append(h('button', { class: 'daytype', 'data-t': v.t, 'aria-pressed': String(d.type === k), onclick: () => k === 'travel' ? travelForm() : apply(k) }, h('span', { class: 'bub', html: icon(v.icon) }), h('div', {}, h('b', {}, v.label), h('span', {}, v.desc)))));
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

// ---------- Temps libre après une tâche finie en avance ----------
export function openGapFiller(date, start, len) {
  openSheet({
    title: 'Du temps pour toi', build: (inner, api) => {
      inner.append(h('p', { class: 'muted', style: { fontWeight: 700, margin: 0 } }, `Il te reste ${fmtDur(len)} libres à partir de ${fmt(start)}. Prends une idée, ou profites-en.`));
      const list = h('div', { class: 'slots' }); inner.append(list);
      let ideas = null; const draw = () => { list.innerHTML = ''; (ideas || fillerIdeas(len, 4)).forEach(f => list.append(h('button', { class: 'slot', 'data-t': f.type, onclick: () => { const t = addTask(date, { title: f.title, type: f.type, start, dur: Math.min(f.dur, len), imp: false }); sfx.pop(); buzz(12); api.close(); changed(); navigate('today', { date, highlight: t.id }); } }, h('b', {}, f.title), h('small', {}, `${f.dur} min · ${f.gain ? '★ ' + f.gain : TYPES[f.type].short}`)))); };
      draw();
      inner.append(h('div', { class: 'row' }, h('button', { class: 'btn ghost grow', onclick: () => { ideas = null; draw(); }, html: `${icon('dice')} Autres idées` }), h('button', { class: 'btn ghost grow', onclick: async e => { const b = e.currentTarget; b.disabled = true; try { ideas = await surpriseIdeas(len); draw(); } catch (x) { toast(x.code === 'nokey' ? 'Ajoute ta clé Gemini dans les réglages' : 'Lia n\'a pas répondu, réessaie', { icon: 'bolt' }); } b.disabled = false; }, html: `${icon('sparkle')} Surprends-moi` }), h('button', { class: 'btn soft grow', 'data-t': 'chill', onclick: () => api.close() }, 'Je souffle')));
    },
  });
}

// ---------- Voyage de plusieurs jours ----------
export function openTrip() {
  openSheet({
    title: 'Ajouter un voyage', build: (inner, api) => {
      const title = h('input', { class: 'input', placeholder: 'Destination ou nom (ex : Zurich)', 'aria-label': 'Nom du voyage' });
      const a = h('input', { class: 'input', type: 'date', min: today(), value: today(), 'aria-label': 'Date de début' });
      const b = h('input', { class: 'input', type: 'date', min: today(), value: addDays(today(), 2), 'aria-label': 'Date de fin' });
      a.onchange = () => { if (b.value < a.value) b.value = a.value; b.min = a.value; };
      inner.append(h('p', { class: 'muted', style: { fontWeight: 700 } }, 'Pendant le voyage, les journées restent vides : tu ajoutes ce que tu veux, sans sport automatique.'),
        h('div', { class: 'field' }, h('label', {}, 'Nom'), title),
        h('div', { class: 'row' }, h('div', { class: 'field grow' }, h('label', {}, 'Début'), a), h('div', { class: 'field grow' }, h('label', {}, 'Fin (incluse)'), b)),
        h('button', { class: 'btn block', onclick: () => { const r = addTrip(title.value.trim(), a.value, b.value); if (r.error) { toast(r.error, { icon: 'info' }); return; } api.close(); changed(); sfx.pop(); buzz(15); toast('Voyage ajouté', { icon: 'train', type: 'travel' }); }, html: `${icon('check')} Enregistrer le voyage` }));
    },
  });
}
export async function askRemoveTrip(id) {
  if (await confirmBox({ title: 'Supprimer ce voyage ?', text: 'Les jours reprennent leur programme normal. Les tâches ajoutées à la main sont conservées.', ok: 'Supprimer', danger: true })) { removeTrip(id); changed(); toast('Voyage supprimé', { icon: 'trash' }); }
}
