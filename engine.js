// Moteur : génération des journées, placement intelligent, séries, stats, XP
import { S, update } from './store.js';
import { TYPES, DEFAULT_DUR, WEEK_EDIT, BADGES, levelOf, WORKOUTS } from './data.js';
import { hairWashToday, sugarNote, profile } from './soins.js';
import { uid, dow, epochDay, addDays, today, nowMin, cap, weekStart, daysBetween, pd, dstr } from './util.js';

const H = h => h * 60;
const SPORT_TITLES = ['Épaules & bras', 'Abdos & gainage', 'Brûle-graisse', 'Haut du corps + abdos'];

// ---------- Placement ----------
// Intervalles occupés (les tâches "passives" comme le train peuvent être chevauchées si ignorePassive)
function busy(tasks, ignorePassive) {
  return tasks.filter(t => !(ignorePassive && t.passive && !t.block)).map(t => [t.start, t.start + t.dur]).sort((a, b) => a[0] - b[0]);
}
// Trouve le meilleur début pour une tâche de durée dur dans [w0,w1], le plus proche de "prefer"
// Séance de sport : jamais dans les 90 min après un repas
const sportBad = (tasks, s) => tasks.some(m => m.type === 'meal' && m.start + m.dur > s - 90 && m.start <= s);
export const heavyDay = day => !!day && (day.type === 'travel' || day.tasks.some(t => (t.type === 'work' || t.tag === 'train') && t.dur >= 150));
export function findSlot(tasks, dur, w0, w1, prefer, ignorePassive = false, ty = '') {
  if (ty === 'sport') { const c = slotChoices(tasks, dur, w0, w1, prefer, ignorePassive, ty); return c.length ? c.reduce((a, b) => Math.abs(b - prefer) < Math.abs(a - prefer) ? b : a) : null; }
  const b = busy(tasks, ignorePassive);
  const gaps = []; let cur = w0;
  for (const [s, e] of b) { if (e <= cur) continue; if (s > cur) gaps.push([cur, Math.min(s, w1)]); cur = Math.max(cur, e); if (cur >= w1) break; }
  if (cur < w1) gaps.push([cur, w1]);
  let best = null;
  for (const [g0, g1] of gaps) {
    if (g1 - g0 < dur) continue;
    const c = Math.round(Math.max(g0, Math.min(prefer, g1 - dur)) / 5) * 5;
    const cc = Math.max(g0, Math.min(c, g1 - dur));
    const score = Math.abs(cc - prefer);
    if (!best || score < best.score) best = { start: cc, score };
  }
  return best ? best.start : null;
}
// Plusieurs propositions (tôt / proche de la préférence / tard)
export function slotChoices(tasks, dur, w0, w1, prefer, ignorePassive = false, ty = '') {
  if (ty === 'sport') {
    const bs = busy(tasks, ignorePassive), res = [];
    for (let st0 = Math.ceil(w0 / 5) * 5; st0 + dur <= w1; st0 += 5) if (!bs.some(([a, e]) => st0 < e && st0 + dur > a) && !sportBad(tasks, st0)) res.push(st0);
    if (!res.length) return [];
    const near = res.reduce((a, b) => Math.abs(b - prefer) < Math.abs(a - prefer) ? b : a);
    return [...new Set([near, res[0], res[res.length - 1]])].sort((a, b) => a - b);
  }
  const out = new Set();
  const b = busy(tasks, ignorePassive); const gaps = []; let cur = w0;
  for (const [s, e] of b) { if (e <= cur) continue; if (s > cur) gaps.push([cur, Math.min(s, w1)]); cur = Math.max(cur, e); if (cur >= w1) break; }
  if (cur < w1) gaps.push([cur, w1]);
  const ok = gaps.filter(g => g[1] - g[0] >= dur);
  if (!ok.length) return [];
  const pref = findSlot(tasks, dur, w0, w1, prefer, ignorePassive); if (pref != null) out.add(pref);
  const first = Math.ceil(ok[0][0] / 5) * 5; out.add(first);
  const lastG = ok[ok.length - 1]; out.add(Math.floor((lastG[1] - dur) / 5) * 5);
  return [...out].filter(s => s >= w0 && s + dur <= w1).sort((a, b) => a - b).slice(0, 3);
}

const mk = (title, type, start, dur, extra = {}) => ({ id: uid(), title, type, start: Math.round(start), dur, done: false, doneAt: null, kind: 'auto', ...extra });

// ---------- Génération d'une journée ----------
export function generatePlan(date, type, travel) {
  if (type === 'trip') return [];
  const st = S().settings;
  const day = dow(date); const ed = epochDay(date);
  let W = st.wake;
  if (type === 'travel' && travel) W = Math.min(W, travel.dep - 60);
  W = Math.max(H(4), Math.min(W, H(13)));
  const D = { projet: 30, douche: 20, bkf: 15, gouter: 10, diner: 30, prep: 5, sortie: 60, sport: 30, lunch: 45, ...(st.durations || {}) };
  const tasks = [];
  const add = t => { tasks.push(t); return t; };
  const free = type === 'free';
  const trainBlock = type === 'travel' && travel ? [travel.dep, travel.arr] : null;
  const overlapsTrain = (s, d) => trainBlock && s < trainBlock[1] && s + d > trainBlock[0];
  const dinnerAt = H(19) + 30;
  const sportDay = free && st.sportDays.includes(day);
  const sIdx = Math.max(0, st.sportDays.indexOf(day)) % 4;
  let morningEnd = W;

  // matin : lever, séance (jours de sport), douche, petit-déjeuner
  if (type === 'travel' && travel) {
    const prepAt = travel.dep - 60;
    const roomy = prepAt - W >= D.douche + D.bkf + 5;
    if (roomy) {
      add(mk('Douche', 'morning', W, D.douche, { note: 'Réveil en douceur', tag: 'wake' }));
      add(mk('Petit-déjeuner sans téléphone', 'meal', W + D.douche, D.bkf, { note: 'Pose le téléphone dans une autre pièce', tag: 'meal' }));
      add(mk('Préparation et trajet vers la gare', 'travel', prepAt, 60, { note: 'Sac, billet, chargeur, batterie externe', tag: 'prep' }));
    } else {
      add(mk('Lever et douche express', 'morning', W, D.douche, { tag: 'wake' }));
      add(mk('Préparation et trajet vers la gare', 'travel', W + D.douche, Math.max(15, 60 - D.douche), { note: 'Sac, billet, chargeur, batterie externe', tag: 'prep' }));
    }
    const from = travel.from ? travel.from : 'Départ', to = travel.to ? travel.to : 'Arrivée';
    add(mk(`Train ${from} → ${to}`, 'travel', travel.dep, Math.max(15, travel.arr - travel.dep), { passive: true, block: true, tag: 'train', note: 'Indisponible, rien de prévu. Dis-le à Lia si tu veux faire quelque chose. Départ à ' + hm(travel.dep) + ', arrivée à ' + hm(travel.arr) }));
    add(mk('Arrivée et installation', 'travel', travel.arr, 30, { note: 'Pose tes affaires, repère le quartier' }));
    morningEnd = W + 60;
  } else {
    let t0 = W;
    if (sportDay) {
      add(mk('Sport', 'sport', t0, D.sport, { note: 'Juste après le réveil, avec ton appli de sport', tag: 'sport', imp: true }));
      t0 += D.sport;
    }
    add(mk('Douche', 'morning', t0, D.douche, { note: sportDay ? 'Après le sport · soins du matin dedans' : 'Réveil en douceur · soins du matin dedans', tag: sportDay ? 'shower' : 'wake', subs: [{ label: 'Peau', ic: 'sparkle', done: false }, ...(hairWashToday(date) ? [{ label: 'Cheveux', ic: 'star', done: false }] : [])] }));
    add(mk('Petit-déjeuner sans téléphone', 'meal', t0 + D.douche, D.bkf, { note: sugarNote(date) || 'Pose le téléphone dans une autre pièce', tag: 'meal' }));
    morningEnd = t0 + D.douche + D.bkf;
    if (!free) add(mk('Mini-routine', 'morning', morningEnd, 15, { note: "5 minutes d'étirements, un grand verre d'eau" }));
  }
  // repas : pas de déjeuner par défaut, un goûter à 16h, dîner
  if (st.lunch) { const la = Math.max(H(12) + 45, morningEnd + 90); if (!overlapsTrain(la, D.lunch)) add(mk('Déjeuner', 'meal', la, D.lunch, { tag: 'meal' })); }
  if (!overlapsTrain(H(16), D.gouter)) add(mk('Goûter', 'meal', H(16), D.gouter, { tag: 'meal', note: ['jour', 'plusieurs'].includes(profile().sucre) ? 'Un fruit ou des amandes plutôt que du sucré' : 'Une pause, pas devant un écran' }));
  if (trainBlock) { const dAt = overlapsTrain(dinnerAt, D.diner) ? travel.arr + 60 : dinnerAt; add(mk('Dîner', 'meal', Math.min(dAt, H(21)), D.diner, { tag: 'meal' })); }
  else add(mk('Dîner', 'meal', dinnerAt, D.diner, { tag: 'meal' }));

  // soirée : préparer demain, tri léger, film
  if (free || type === 'busy') {
    if (st.tidy) add(mk('Rangement de la chambre', 'tidy', H(20), 25, { note: 'Surfaces dégagées, linge trié' }));
    add(mk('Préparer demain', 'tidy', H(20) + (st.tidy ? 25 : 0), D.prep, { note: 'Tenue, sac, liste des tâches' }));
  }
  if (free) add(mk('Trier les rushs (léger)', 'edit', H(20) + (st.tidy ? 40 : 5), 20, { note: 'Pas de montage lourd, juste du tri', tag: 'sort' }));
  if (free || type === 'travel') add(mk('Film', 'chill', H(21), 120, { note: 'Écran, mais pas de réseaux sociaux' }));
  add(mk('Téléphone posé', 'night', H(23), 30, { note: 'Mode avion, brossage de dents, lecture', tag: 'phone' }));
  add(mk('Coucher', 'night', H(23) + 30, 30, { note: 'Lumières éteintes à minuit', tag: 'bed' }));

  const ign = true;
  // bloc YouTube de la semaine (jours libres seulement)
  if (free) {
    const we = WEEK_EDIT[day]; let dur = we.dur;
    const pref = Math.max(morningEnd + 15, H(10));
    while (dur >= 30) {
      const s = findSlot(tasks, dur, morningEnd, H(18), pref);
      if (s != null) { add(mk(we.title, 'edit', s, dur, { note: we.note, tag: dur >= 90 ? 'montage' : 'ytpub', imp: true, yt: day })); break; }
      dur -= 30;
    }
    const w = findSlot(tasks, D.sortie, H(14), H(19), H(15) + 15);
    if (w != null) add(mk('Sortie dans le centre', 'walk', w, D.sortie, { note: 'Facultatif. Sans écouteurs si possible, regarde autour de toi', opt: true }));
    const p = findSlot(tasks, D.projet, H(14), H(19), H(16) + 15);
    if (p != null) add(mk('Bloc projets', 'project', p, D.projet, { note: 'Appli, chaîne ou anglais : un seul sujet', imp: true, tag: 'project' }));
  }
  // jour de voyage : les tâches s'adaptent et remplissent les trous disponibles (avant le départ, après l'arrivée)
  const trWins = type === 'travel' && travel ? [[morningEnd + 10, travel.dep - 75], [travel.arr + 30, H(21)]].filter(([a, b]) => b - a >= 20) : [];
  if (trWins.length) {
    const fill = (title, ty, dur, opts, pref) => { for (const [a, b] of trWins) { const s = findSlot(tasks, dur, a, b, pref); if (s != null) { add(mk(title, ty, s, dur, opts)); return true; } } return false; };
    fill('Bloc projets', 'project', D.projet, { note: 'Appli, chaîne ou anglais : un seul sujet', imp: true, tag: 'project' }, H(18));
    fill('Tri des photos du voyage', 'edit', 30, { note: 'Pas de montage lourd, juste du tri', tag: 'sort' }, H(19));
  }
  // publications : TikTok x2 (heures choisies par l'appli) et Instagram tous les 3 jours
  const place = (t, w0, w1, pref, dur) => { const s = findSlot(tasks, dur, w0, w1, pref, true); if (s != null) { t.start = s; tasks.push(t); } };
  place(mk('TikTok n°1', 'social', 0, 10, { tag: 'tiktok', imp: true, net: 'tiktok', n: 1, note: 'Première vidéo du jour' }), W, H(15) + 30, free ? H(13) + 50 : H(12) + 40, 10);
  if (trWins.length && !tasks.some(t => t.net === 'tiktok' && t.n === 1)) { for (const [a, b] of trWins) { if (tasks.some(t => t.net === 'tiktok' && t.n === 1)) break; place(mk('TikTok n°1', 'social', 0, 10, { tag: 'tiktok', imp: true, net: 'tiktok', n: 1, note: 'Première vidéo du jour' }), a, b, a + 20, 10); } }
  place(mk('TikTok n°2', 'social', 0, 10, { tag: 'tiktok', imp: true, net: 'tiktok', n: 2, note: 'Deuxième vidéo du jour' }), H(17), H(21) + 30, H(18) + 15, 10);
  if (ed % 3 === 0) {
    const ig = mk('Photo Instagram', 'social', 0, 10, { tag: 'insta', imp: true, net: 'insta', note: 'La même photo sur les deux comptes', subs: [{ label: st.insta1, done: false }, { label: st.insta2, done: false }] });
    place(ig, H(14), H(21), H(17) + 30, 10);
  }
  applyAdvent(tasks, date, type);
  tasks.sort((a, b) => a.start - b.start);
  return tasks;
}
const hm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.round(m % 60)).padStart(2, '0')}`;

// ---------- Accès aux journées ----------
// ---------- Voyages de plusieurs jours ----------
export const tripFor = date => (S().trips || []).find(t => t.start <= date && date <= t.end) || null;
export function addTrip(title, start, end, opt = {}) {
  if (!start || !end || end < start) return { error: 'La date de fin doit être après le début.' };
  if (daysBetween(start, end) > 60) return { error: 'Un voyage dure 60 jours au maximum.' };
  const id = uid(); let n = 0;
  update(st => { st.trips = st.trips || []; st.trips.push({ id, title: title || 'Voyage', start, end }); });
  for (let dt = start; dt <= end; dt = addDays(dt, 1)) {
    if (daysBetween(today(), dt) < 0) continue;
    const d = S().days[dt]; if (d && d.tasks.some(x => x.done)) continue;
    update(st => { if (!st.days[dt]) st.days[dt] = { type: 'trip', tasks: [], travel: null }; });
    setDayType(dt, 'trip', null);
    update(st => { st.days[dt].tripId = id; }, { silent: true });
    // bloc visible dans l'emploi du temps : départ le 1er jour, journée entière au milieu, retour le dernier jour
    const first = dt === start, last = dt === end; const sm = opt.startMin, em = opt.endMin;
    let a = first && sm != null ? sm : 360, z = last && em != null ? em : 1439;
    if (last && em != null && em <= 360) a = Math.max(0, em - 60);
    if (z - a < 30) z = Math.min(1439, a + 30);
    const label = first && sm != null ? `${title || 'Voyage'} · départ ${hm(sm)}` : last && em != null ? `${title || 'Voyage'} · retour ${hm(em)}` : (title || 'Voyage');
    addFixedEvent(dt, { title: label, type: opt.type || 'travel', start: a, dur: z - a, extra: { tripBlock: id, passive: true, block: true } });
  }
  return { ok: true, id };
}
export function removeTrip(id) {
  const t = (S().trips || []).find(x => x.id === id); if (!t) return;
  update(st => { st.trips = st.trips.filter(x => x.id !== id); }, { silent: true });
  for (let dt = t.start; dt <= t.end; dt = addDays(dt, 1)) { const d = S().days[dt]; if (d && d.tripId === id) { update(st => { st.days[dt].tasks = st.days[dt].tasks.filter(x => x.tripBlock !== id); }, { silent: true }); setDayType(dt, 'free', null); update(st => { delete st.days[dt].tripId; }, { silent: true }); } }
  update(() => { });
}
export function getDay(date, create = true) {
  const s = S();
  if (!s.days[date] && create) {
    const cmp = daysBetween(today(), date);
    if (cmp < 0) return null; // jours passés non vécus : on ne les invente pas
    const trip = tripFor(date), ty = trip ? 'trip' : 'free';
    update(st => { st.days[date] = { type: ty, tasks: [], travel: null, ...(trip ? { tripId: trip.id } : {}) }; st.days[date].tasks = generatePlan(date, ty, null); }, { silent: true });
  }
  return s.days[date] || null;
}
export const dayStats = d => {
  if (!d) return { total: 0, done: 0, pct: 0 };
  const rel = d.tasks.filter(t => !t.opt || t.done); const total = rel.length, done = rel.filter(t => t.done).length;
  return { total, done, pct: total ? done / total : 0 };
};

export function setDayType(date, type, travel) {
  update(st => {
    const d = st.days[date] || (st.days[date] = { type, tasks: [], travel: null });
    const manual = d.tasks.filter(t => t.kind === 'manual');
    d.type = type; d.travel = type === 'travel' ? travel : null;
    d.tasks = generatePlan(date, type, d.travel);
    for (const m of manual) {
      if (m.fixed) { placeFixed(d, m, date); continue; }
      const s = findSlot(d.tasks, m.dur, 5 * 60, 1440, m.start, true);
      m.start = s != null ? s : m.start; d.tasks.push(m);
    }
    d.tasks.sort((a, b) => a.start - b.start);
  });
  adventResyncEve(date);
}

// ---------- Actions sur les tâches ----------
export const XP_BASE = { sport: 20, edit: 25, social: 12, project: 15, walk: 12, tidy: 10, morning: 8, work: 10, meal: 6, chill: 6, night: 8, travel: 10 };
export function taskXp(t) { return Math.round((XP_BASE[t.type] || 8) + Math.min(20, t.dur / 15)); }

export function toggleTask(date, id, force) {
  let res = null;
  update(st => {
    const d = st.days[date]; if (!d) return;
    const t = d.tasks.find(x => x.id === id); if (!t) return;
    const val = force === undefined ? !t.done : force;
    if (val === t.done) return;
    t.done = val; t.doneAt = val ? Date.now() : null;
    if (t.subs) t.subs.forEach(s => s.done = val);
    if (val) { t.xp = taskXp(t); st.xp += t.xp; } else { st.xp = Math.max(0, st.xp - (t.xp || 0)); t.xp = 0; }
    res = { t, done: val, dayComplete: val && d.tasks.filter(x => !x.opt).every(x => x.done) };
    if (res.dayComplete && !d.bonus) { d.bonus = true; st.xp += 50; }
  });
  if (res && res.done && date === today()) res.adapt = adaptEarly(date, id);
  return res;
}
export function toggleSub(date, id, idx) {
  let res = null;
  update(st => {
    const d = st.days[date]; const t = d && d.tasks.find(x => x.id === id); if (!t || !t.subs) return;
    t.subs[idx].done = !t.subs[idx].done;
    const all = t.subs.every(s => s.done);
    if (all !== t.done) { t.done = all; t.doneAt = all ? Date.now() : null; if (all) { t.xp = taskXp(t); st.xp += t.xp; } else { st.xp = Math.max(0, st.xp - (t.xp || 0)); t.xp = 0; } res = { t, done: all, dayComplete: all && d.tasks.every(x => x.done) }; }
  });
  return res;
}
export function addTask(date, task) {
  let t;
  getDay(date);
  update(st => {
    const d = st.days[date];
    t = mk(task.title, task.type, task.start, task.dur, { kind: 'manual', note: task.note || '', imp: !!task.imp, ...(task.extra || {}) });
    d.tasks.push(t);
    if (t.type === 'sport' && t.start >= H(11) && t.dur >= 15 && !d.tasks.some(x => x.tag === 'shower' && x.start >= t.start)) { const sh = findSlot(d.tasks, 15, t.start + t.dur, t.start + t.dur + 45, t.start + t.dur); if (sh != null) d.tasks.push(mk('Douche après la séance', 'morning', sh, 15, { kind: 'manual', tag: 'shower', note: 'Pas de douche avant le sport' })); }
    d.tasks.sort((a, b) => a.start - b.start);
  });
  return t;
}
export function updateTask(date, id, patch) {
  update(st => { const t = st.days[date]?.tasks.find(x => x.id === id); if (t) { Object.assign(t, patch); st.days[date].tasks.sort((a, b) => a.start - b.start); } });
}
export function deleteTask(date, id) {
  update(st => { const d = st.days[date]; if (!d) return; const t = d.tasks.find(x => x.id === id); if (t && t.done) st.xp = Math.max(0, st.xp - (t.xp || 0)); d.tasks = d.tasks.filter(x => x.id !== id); });
  // Un jour « occupé » sans plus aucun travail ni événement fixe redevient libre : le programme complet comble le trou
  const dd = S().days[date];
  if (dd && dd.type === 'busy' && !dd.tasks.some(x => x.fixed && !x.done)) setDayType(date, 'free', null);
}
export function moveTaskToDay(fromDate, id, toDate, start) {
  update(st => {
    const f = st.days[fromDate]; if (!f) return; const i = f.tasks.findIndex(x => x.id === id); if (i < 0) return;
    const [t] = f.tasks.splice(i, 1); t.start = start; t.done = false; t.doneAt = null;
    const d = st.days[toDate]; d.tasks.push(t); d.tasks.sort((a, b) => a.start - b.start);
  });
}

// ---------- Ajout intelligent ----------
const TYPE_WORDS = [
  ['sport', /\b(sport|pompes?|muscu|musculation|gainage|abdos?|squats?|course|courir|footing|gym|exercices?|étirements?|yoga|séance)\b/],
  ['edit', /\b(montage|monter|rushs?|vidéo youtube|youtube|miniature|compilation|trip report|étalonnage|dérushage|export)\b/],
  ['social', /\b(tiktok|insta|instagram|poster|publier|post|story|stories|réseaux)\b/],
  ['walk', /\b(marche|marcher|balade|promenade|sortie|prendre l'air|prendre l'air|dehors)\b/],
  ['tidy', /\b(ranger|rangement|ménage|nettoyer|vaisselle|lessive|linge|courses?|poubelles?|trier mes affaires)\b/],
  ['chill', /\b(film|série|serie|jeu|jouer|jeux|détente|détendre|lire|lecture|musique|netflix)\b/],
  ['work', /\b(travail|travailler|boulot|taf|mission|intérim|interim|shift|service|bureau|accueil|hôte|hote)\b/],
  ['busy', /\b(rdv|rendez-vous|rendez vous|dentiste|médecin|docteur|kiné|coiffeur|réunion|entretien|permanence|rencontre|je vois|anniversaire|mariage|soirée chez|chez mes|famille|resto|restaurant|bar|cinéma|concert)\b/],
  ['travel', /\b(train|voyage|gare|billet|trajet|valise|valises|interrail|tgv|spotting|spotter)\b/],
  ['meal', /\b(manger|repas|déjeuner|dejeuner|dîner|diner|petit[- ]déj|cuisiner|cuisine|goûter|gouter)\b/],
  ['night', /\b(dormir|sieste|méditer|méditation|coucher|relaxation|respirer)\b/],
  ['project', /\b(anglais|toeic|appli|application|code|coder|projet|apprendre|cours|réviser|étudier|site|candidature|cv|emploi|mission|travail|bosser)\b/],
];
const NUM_WORDS = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5 };

export function parseTaskText(raw) {
  let text = ' ' + raw.trim().toLowerCase().replace(/[’]/g, "'") + ' ';
  const out = { title: '', type: null, dur: null, exact: null, day: null, part: null, after: null };
  // durée
  let m;
  if ((m = text.match(/(\d+|un|une|deux|trois|quatre|cinq)\s?(?:h|heures?)\s?(\d{1,2})?(?!\w)/))) {
    const h = NUM_WORDS[m[1]] || +m[1]; out.dur = h * 60 + (m[2] ? +m[2] : 0);
    if (!/[a-z]h\d/.test(m[0]) || true) text = text.replace(m[0], ' ');
    // "à 15h" est une heure, pas une durée : on le vérifie ci-dessous
    if (/(?:^|\s)(?:à|vers)\s*$/.test(text.slice(0, m.index + 1))) { out.exact = h * 60 + (m[2] ? +m[2] : 0); out.dur = null; }
  }
  if (out.dur == null && (m = text.match(/(\d+)\s?(?:minutes?|min)\b/))) { out.dur = +m[1]; text = text.replace(m[0], ' '); }
  if (out.dur == null && /demi[- ]heure/.test(text)) { out.dur = 30; text = text.replace(/une?\s+demi[- ]heure|demi[- ]heure/, ' '); }
  if (out.dur == null && /quart d'heure/.test(text)) { out.dur = 15; text = text.replace(/un quart d'heure|quart d'heure/, ' '); }
  // heure précise : "à 15h", "à 15h30", "à 9:30"
  if (out.exact == null && (m = text.match(/(?:^|\s)(?:à|vers)\s*(\d{1,2})\s?(?:h|:)\s?(\d{2})?/))) { out.exact = +m[1] * 60 + (m[2] ? +m[2] : 0); text = text.replace(m[0], ' '); }
  // jour
  if (/\bdemain\b/.test(text)) { out.day = 1; text = text.replace(/\bdemain\b/, ' '); }
  else if (/\baprès[- ]demain\b/.test(text)) { out.day = 2; text = text.replace(/\baprès[- ]demain\b/, ' '); }
  else if (/\b(ce soir|aujourd'hui|tout à l'heure)\b/.test(text)) out.day = 0;
  const days = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  days.forEach((n, i) => { if (new RegExp('\\b' + n + '\\b').test(text)) { out.dow = i; text = text.replace(new RegExp('\\b' + n + '\\b'), ' '); } });
  // moment de la journée
  if (/\bsoir\b/.test(text)) { out.part = 'soir'; text = text.replace(/\bce soir\b|\bsoir\b/, ' '); }
  else if (/\bmatin\b/.test(text)) { out.part = 'matin'; text = text.replace(/\bmatin\b/, ' '); }
  else if (/après[- ]midi/.test(text)) { out.part = 'aprem'; text = text.replace(/après[- ]midi/, ' '); }
  if (/après le film/.test(text)) { out.part = 'film'; text = text.replace(/après le film/, ' '); }
  if (/avant le film/.test(text)) { out.part = 'avantfilm'; text = text.replace(/avant le film/, ' '); }
  // type
  for (const [k, re] of TYPE_WORDS) if (re.test(raw.toLowerCase())) { out.type = k; break; }
  if (!out.type) out.type = 'project';
  // titre
  let title = text.replace(/\b(j'ai envie de|j'ai envie d'|envie de|je veux|je voudrais|j'aimerais|faire|ajoute|ajouter|mets|mettre|planifie|planifier|il faut que je|je dois|pense à|penser à|aujourd'hui|dans ma chambre|s'il te plaît|stp)\b/g, ' ').replace(/[,.:;!?]/g, ' ').replace(/\s+/g, ' ').trim();
  title = title.replace(/^(de|d'|du|des|le|la|les|un|une|l')\s*/i, '').trim();
  out.title = cap(title || raw.trim());
  if (!out.dur) out.dur = /\bappeler|appel\b/.test(raw.toLowerCase()) ? 15 : DEFAULT_DUR[out.type];
  out.dur = Math.max(5, Math.min(480, Math.round(out.dur / 5) * 5));
  return out;
}

const PREFER = { sport: H(14) + 15, walk: H(15) + 15, edit: H(10), project: H(16), tidy: H(17), social: H(18), chill: H(21), meal: H(13), night: H(23), travel: H(11), morning: H(9) };
const PARTS = { matin: [H(8), H(12) + 30, H(10)], aprem: [H(13) + 30, H(18) + 30, H(15) + 30], soir: [H(19), H(23), H(20)], film: [H(23), H(23) + 30, H(23)], avantfilm: [H(20), H(21), H(20)] };

// Propose jusqu'à 3 créneaux sur le jour demandé (ou les jours suivants si plein)
export function suggestSlots(parsed, { fromDate = today(), maxDays = 8 } = {}) {
  let startDate = fromDate;
  if (parsed.day != null) startDate = addDays(today(), parsed.day);
  else if (parsed.dow != null) { for (let i = 0; i < 7; i++) { const d = addDays(today(), i); if (dow(d) === parsed.dow) { startDate = d; break; } } }
  const results = [];
  for (let i = 0; i < maxDays && results.length === 0; i++) {
    const date = addDays(startDate, i);
    if (daysBetween(today(), date) < 0) continue;
    const day = getDay(date); if (!day) continue;
    if (parsed.type === 'sport' && heavyDay(day)) continue;
    let w0 = Math.max(H(6), S().settings.wake), w1 = H(23);
    let pref = PREFER[parsed.type] ?? H(15);
    if (parsed.part && PARTS[parsed.part]) { [w0, w1, pref] = PARTS[parsed.part]; w0 = Math.max(w0, 0); }
    if (parsed.exact != null) { w0 = Math.max(w0 - 120, 0); w1 = Math.min(parsed.exact + 180, 1440); pref = parsed.exact; }
    if (date === today()) w0 = Math.max(w0, Math.ceil((nowMin() + 5) / 5) * 5);
    const ign = ['social', 'project', 'edit'].includes(parsed.type);
    const choices = slotChoices(day.tasks, parsed.dur, w0, Math.max(w1, w0), pref, ign, parsed.type);
    for (const start of choices) results.push({ date, start, dur: parsed.dur, exact: parsed.exact != null && start === parsed.exact, preferred: start === findSlot(day.tasks, parsed.dur, w0, Math.max(w1, w0), pref, ign, parsed.type) });
    // Si l'heure demandée précisément est libre, on la place en premier
    if (parsed.exact != null && !results.find(r => r.start === parsed.exact) && !busy(day.tasks, ign).some(([s, e]) => parsed.exact < e && parsed.exact + parsed.dur > s) && parsed.exact + parsed.dur <= 1440) results.unshift({ date, start: parsed.exact, dur: parsed.dur, exact: true, preferred: true });
  }
  return results.slice(0, 3);
}

// ---------- Rattrapage ----------
// À la première ouverture d'un nouveau jour : les tâches importantes non faites de la veille sont replanifiées
export function runCatchup() {
  const s = S(); const t = today();
  if (s.lastCatchup === t) return null;
  const y = addDays(t, -1), yd = s.days[y];
  const moved = [], dropped = [];
  if (yd) {
    const today_ = getDay(t);
    for (const task of yd.tasks.filter(x => !x.done && x.kind !== 'catch' && !x.opt)) {
      const important = task.imp && !['tiktok', 'insta'].includes(task.tag) && task.yt !== 6;
      if (!important) { if (!['meal', 'wake', 'phone', 'bed'].includes(task.tag) && task.type !== 'meal' && !task.subs && task.tag !== 'tiktok') dropped.push({ title: task.title, type: task.type, dur: task.dur }); continue; }
      const sl = findSlot(today_.tasks, Math.min(task.dur, 120), Math.max(S().settings.wake, Math.ceil((nowMin() + 5) / 5) * 5), H(22), PREFER[task.type] ?? H(16), true);
      if (sl == null) { dropped.push({ title: task.title, type: task.type, dur: task.dur }); continue; }
      const copy = { ...task, id: uid(), start: sl, dur: Math.min(task.dur, 120), done: false, doneAt: null, xp: 0, kind: 'manual', title: task.title.includes('(rattrapage)') ? task.title : task.title + ' (rattrapage)', note: 'Pas fait hier, repris aujourd\'hui' };
      update(st => { st.days[t].tasks.push(copy); st.days[t].tasks.sort((a, b) => a.start - b.start); }, { silent: true });
      moved.push({ title: task.title, type: task.type, start: sl });
    }
  }
  update(st => { st.lastCatchup = t; });
  return moved.length || dropped.length ? { moved, dropped } : null;
}

// ---------- Séries ----------
export const DAY_OK = 0.6;
export function streakOverall() {
  const s = S(); let n = 0; const t = today();
  for (let i = 0; i < 400; i++) {
    const d = addDays(t, -i); if (daysBetween(s.createdAt, d) < 0) break;
    const st = dayStats(s.days[d]);
    if (st.total && st.pct >= DAY_OK) n++; else if (i === 0) continue; else break;
  }
  return n;
}
export function streakNet(net) {
  const s = S(); const t = today(); let n = 0;
  for (let i = 0; i < 400; i++) {
    const d = addDays(t, -i); if (daysBetween(s.createdAt, d) < 0) break;
    if (net === 'insta' && epochDay(d) % 3 !== 0) continue;
    const day = s.days[d];
    const tasks = (day ? day.tasks : []).filter(x => x.tag === net || (net === 'tiktok' && x.tag === 'tiktok'));
    const due = net === 'insta' ? epochDay(d) % 3 === 0 : true;
    const okDay = day && tasks.length && tasks.filter(x => !x.opt).every(x => x.done);
    if (due && okDay) n++; else if (due && i === 0) continue; else if (due) break;
  }
  return n;
}
export function streakYoutube() { // semaines consécutives avec une vidéo publiée
  const s = S(); const pubs = s.videos.filter(v => v.publishedAt).map(v => weekStart(dstr(new Date(v.publishedAt))));
  const set = new Set(pubs); let n = 0; let w = weekStart(today());
  if (!set.has(w)) w = addDays(w, -7);
  while (set.has(w)) { n++; w = addDays(w, -7); }
  return n;
}

// ---------- Stats globales / badges ----------
export function globalStats() {
  const s = S(); const o = { tasksDone: 0, sports: 0, tiktoks: 0, instas: 0, edited: 0, published: 0, cycles: s.focus.cycles, challenges: 0, resisted: s.counters.resisted, earlyNights: 0, bestStreak: s.bestStreak };
  for (const d of Object.values(s.days)) for (const t of d.tasks) if (t.done) { o.tasksDone++; if (t.tag === 'sport') o.sports++; if (t.tag === 'tiktok') o.tiktoks++; if (t.tag === 'insta') o.instas++; }
  o.workouts = s.workoutsDone || 0; o.sports = Math.max(o.sports, o.workouts);
  o.edited = s.videos.filter(v => v.editedAt || v.publishedAt).length;
  o.published = s.videos.filter(v => v.publishedAt).length;
  o.challenges = Object.values(s.challenges).filter(c => c.done).length;
  for (const v of Object.values(s.sleep)) if (v.bed != null && v.bed <= 30 && v.bed >= -120) o.earlyNights++;
  return o;
}
export function checkProgress() {
  const s = S(); const gs = globalStats(); const ov = streakOverall();
  const newly = []; const levelBefore = levelOf(s.xp);
  update(st => {
    st.bestStreak = Math.max(st.bestStreak, ov); gs.bestStreak = st.bestStreak;
    for (const b of BADGES) if (!st.badges[b.id] && b.val(gs) >= b.goal) { st.badges[b.id] = Date.now(); newly.push(b); st.xp += 30; }
  }, { silent: true });
  return { newBadges: newly, levelBefore, levelAfter: levelOf(S().xp) };
}

// ---------- Semaine ----------
export function weekData(startDate) {
  const s = S(); const days = [];
  const minutes = {}; let done = 0, total = 0, sport = 0, edit = 0, tiktok = 0, insta = 0;
  for (let i = 0; i < 7; i++) {
    const date = addDays(startDate, i); const d = s.days[date];
    const byType = {}; let dn = 0, tt = 0;
    if (d) for (const t of d.tasks) { if (t.opt && !t.done) continue; tt++; if (t.done) { dn++; byType[t.type] = (byType[t.type] || 0) + t.dur; minutes[t.type] = (minutes[t.type] || 0) + t.dur; if (t.tag === 'sport') sport++; if (t.tag === 'montage' || (t.type === 'edit' && t.dur >= 60)) edit += t.dur; if (t.tag === 'tiktok') tiktok++; if (t.tag === 'insta') insta++; } }
    days.push({ date, type: d?.type || null, done: dn, total: tt, byType, exists: !!d });
    done += dn; total += tt;
  }
  return { days, minutes, done, total, pct: total ? done / total : 0, sport, editH: edit / 60, tiktok, insta };
}
export { TYPES, WORKOUTS };

// ---------- Défi du jour ----------
import { CHALLENGES } from './data.js';
import { seeded } from './util.js';
export function getChallenge(date = today()) {
  if (!S().challenges[date]) { const idx = Math.floor(seeded(date)() * CHALLENGES.length); update(st => { st.challenges[date] = { idx, done: false, reroll: false }; }, { silent: true }); }
  const c = S().challenges[date]; return { ...c, def: CHALLENGES[c.idx] };
}
export function rerollChallenge(date = today()) { update(st => { const c = st.challenges[date]; if (!c || c.reroll || c.done) return; c.idx = (c.idx + 1 + Math.floor(Math.random() * 6)) % CHALLENGES.length; c.reroll = true; }); }
export function completeChallenge(date = today()) { let ok = false; update(st => { const c = st.challenges[date]; if (c && !c.done) { c.done = true; st.xp += 25; ok = true; } }); return ok; }

// ---------- Sommeil ----------
export function logSleep(kind) {
  const now = Math.round(nowMin()); const t = today();
  update(st => {
    if (kind === 'wake') { (st.sleep[t] = st.sleep[t] || {}).wake = now; }
    else { let key = t, bed = now; if (now >= 720) { key = addDays(t, 1); bed = now - 1440; } (st.sleep[key] = st.sleep[key] || {}).bed = bed; }
  });
}
export function lastPublishedDays() {
  const s = S(); const pubs = s.videos.filter(v => v.publishedAt).map(v => dstr(new Date(v.publishedAt)));
  const last = [...pubs, s.lastPublished].filter(Boolean).sort().pop();
  return last ? daysBetween(last, today()) : null;
}
export function goalDone(id) { return false; }

// Recrée les programmes des jours à venir (garde les tâches manuelles et les jours déjà entamés)
export function regenerateFuture() {
  const t = today();
  update(st => {
    for (const date of Object.keys(st.days)) {
      if (daysBetween(t, date) < 0) continue;
      const d = st.days[date]; if (d.tasks.some(x => x.done)) continue;
      const manual = d.tasks.filter(x => x.kind === 'manual');
      d.tasks = generatePlan(date, d.type, d.travel);
      for (const m of manual) { if (m.fixed) { placeFixed(d, m, date); continue; } const s = findSlot(d.tasks, m.dur, 300, 1440, m.start, true); if (s != null) m.start = s; d.tasks.push(m); }
      d.tasks.sort((a, b) => a.start - b.start);
    }
  });
}

// ---------- Calendrier de l'avent Instagram (1er au 24 décembre, un post par compte) ----------
export const adventN = date => { const d = pd(date); return S().settings.advent !== false && d.getMonth() === 11 && d.getDate() >= 1 && d.getDate() <= 24 ? d.getDate() : 0; };
const tomorrowType = date => S().days[addDays(date, 1)]?.type || 'free';
// Insère (ou remet à jour) les tâches de l'avent sur une liste de tâches
export function applyAdvent(tasks, date, type) {
  const st = S().settings; const n = adventN(date), m = adventN(addDays(date, 1));
  const place = (t, w0, w1, pref) => { let s = findSlot(tasks, t.dur, w0, w1, pref, true); if (s == null) return false; t.start = s; tasks.push(t); return true; };
  const drop = fn => { for (let i = tasks.length - 1; i >= 0; i--) if (fn(tasks[i]) && !tasks[i].done && tasks[i].kind !== 'manual') tasks.splice(i, 1); };
  // 1) publication du jour
  if (n && !tasks.some(t => t.tag === 'advent')) {
    drop(t => t.tag === 'insta' && /Photo Instagram/.test(t.title));
    const subs = [{ label: st.insta1, done: false }, { label: st.insta2, done: false }];
    const prog = type === 'travel';
    const t = prog
      ? mk(`Vérifier les posts programmés (case ${n})`, 'social', 0, 5, { tag: 'advent', imp: true, net: 'insta', subs, note: 'Programmés hier soir. Regarde qu\'ils sont bien partis sur les deux comptes.' })
      : mk(`Calendrier de l'avent : case ${n}`, 'social', 0, 10, { tag: 'advent', imp: true, net: 'insta', subs, note: 'Un post par compte, train et avion.' });
    place(t, H(8), H(21), prog ? H(18) : H(18));
  }
  // 2) création des posts de demain (la veille, ou programmation si demain on voyage)
  syncCreate(tasks, date);
}
function syncCreate(tasks, date) {
  const m = adventN(addDays(date, 1)); if (!m) return;
  const old = tasks.findIndex(t => t.tag === 'advent-create'); if (old >= 0 && tasks[old].done) return; if (old >= 0) tasks.splice(old, 1);
  const eve = tomorrowType(date) === 'travel';
  const dur = eve ? 50 : 30;
  const t = mk(eve ? `Créer et programmer les posts de demain (case ${m})` : `Créer les posts de demain (case ${m})`, 'social', 0, dur, { tag: 'advent-create', imp: true, note: eve ? 'Demain tu voyages : programme-les dans Instagram pour les deux comptes.' : 'Une photo train et une photo avion, légende prête.' });
  const tryPlace = () => { const s = findSlot(tasks, dur, H(19) + 30, H(23), H(20) + 25, true); if (s == null) return false; t.start = s; tasks.push(t); return true; };
  if (tryPlace()) return;
  tasks.splice(0, tasks.length, ...tasks.filter(x => x.done || x.kind === 'manual' || !(x.title === 'Préparer demain' || (x.tag === 'sort' && /léger/.test(x.title)))));
  if (tryPlace()) return;
  tasks.splice(0, tasks.length, ...tasks.filter(x => x.done || x.kind === 'manual' || x.title !== 'Rangement de la chambre'));
  if (!tryPlace()) { t.dur = 20; tryPlace(); }
}
// Pour les journées déjà créées : ajoute les tâches de l'avent manquantes (idempotent)
export function ensureAdvent() {
  const t0 = today(); let n = 0;
  update(st => {
    for (const date of Object.keys(st.days)) {
      if (daysBetween(t0, date) < 0 || daysBetween(t0, date) > 40) continue;
      const d = st.days[date]; if (d.adv) continue; d.adv = true;
      applyAdvent(d.tasks, date, d.type); d.tasks.sort((a, b) => a.start - b.start); n++;
    }
  }, { silent: true });
}
// Quand le type de jour change, la tâche de création de la veille change aussi
export function adventResyncEve(date) {
  const eveDate = addDays(date, -1);
  update(st => { const d = st.days[eveDate]; if (d && daysBetween(today(), eveDate) >= 0) { syncCreate(d.tasks, eveDate); d.tasks.sort((a, b) => a.start - b.start); } }, { silent: true });
}

// ---------- Agenda en temps réel ----------
const r5 = m => Math.ceil(m / 5) * 5;
const isAnchor = t => t.done || t.passive || t.fixed || t.net || t.tag === 'advent' || t.tag === 'advent-create' || ['meal', 'night', 'travel', 'chill', 'busy', 'work'].includes(t.type);
let lastAdapt = null;
// Tâche finie avant l'heure : on avance la suite jusqu'au prochain repère (repas, film, soirée, rendez-vous)
export function adaptEarly(date, id) {
  const d = S().days[date]; if (!d) return null;
  const t = d.tasks.find(x => x.id === id); if (!t) return null;
  const n = nowMin(), end = t.start + t.dur;
  if (n >= end - 5) return null;
  const cursor0 = t.start > n ? t.start : r5(n);
  const freed = end - cursor0; if (freed < 10) return null;
  const snap = []; let cursor = cursor0, shifted = 0, gapEnd = null;
  update(st => {
    const dd = st.days[date];
    const later = dd.tasks.filter(x => x.id !== id && x.start >= end - 1).sort((a, b) => a.start - b.start);
    for (const x of later) {
      if (x.done) continue;
      if (isAnchor(x)) { gapEnd = x.start; break; }
      if (x.start > cursor) { snap.push({ id: x.id, start: x.start }); x.start = cursor; shifted++; }
      cursor = x.start + x.dur;
    }
    dd.tasks.sort((a, b) => a.start - b.start);
  }, { silent: true });
  const gap = gapEnd != null ? gapEnd - cursor : 0;
  lastAdapt = { date, snap };
  return { freed, shifted, gap: gap >= 10 ? { start: cursor, len: gap } : null, saved: freed - (gap >= 10 ? gap : 0) };
}
export function undoAdapt() {
  if (!lastAdapt) return; const { date, snap } = lastAdapt; lastAdapt = null;
  update(st => { const d = st.days[date]; if (!d) return; for (const s of snap) { const x = d.tasks.find(y => y.id === s.id); if (x) x.start = s.start; } d.tasks.sort((a, b) => a.start - b.start); }, { silent: true });
}
// Idées pour remplir un temps libre de len minutes
export const FILLERS = [
  { title: 'Étirements', type: 'sport', dur: 10 }, { title: 'Appeler un proche', type: 'social', dur: 15 }, { title: 'Ranger le bureau', type: 'tidy', dur: 15 },
  { title: 'Trier 20 photos de voyage', type: 'edit', dur: 20 }, { title: 'Marche dehors', type: 'walk', dur: 20 }, { title: 'Une idée de vidéo à noter', type: 'project', dur: 10 },
  { title: '25 minutes sur le projet en cours', type: 'project', dur: 25 }, { title: 'Gainage + abdos', type: 'sport', dur: 20 }, { title: 'Lire 20 minutes', type: 'chill', dur: 20 },
  { title: 'Vocabulaire d\'anglais', type: 'project', dur: 15 }, { title: 'Préparer les posts de demain', type: 'social', dur: 20 }, { title: 'Faire la lessive', type: 'tidy', dur: 15 },
];
// Idées hors du commun, cohérentes avec ton profil, avec un gain concret
export const GAIN_IDEAS = [
  { title: 'Écouter 10 min d\'un podcast en anglais, noter 5 mots', type: 'project', dur: 15, gain: 'TOEIC' },
  { title: 'Résumer à voix haute en anglais ce que tu as fait aujourd\'hui', type: 'project', dur: 10, gain: 'Anglais oral' },
  { title: 'Traduire 10 phrases d\'accueil client en anglais', type: 'project', dur: 15, gain: 'Anglais pro' },
  { title: 'Mini-test TOEIC : 10 questions de grammaire', type: 'project', dur: 15, gain: 'TOEIC' },
  { title: 'Répondre à 3 offres d\'intérim (accueil, hôte)', type: 'project', dur: 25, gain: 'Emploi' },
  { title: 'Relancer une agence d\'intérim par message', type: 'social', dur: 10, gain: 'Emploi' },
  { title: 'Mettre à jour ton CV avec ta dernière mission', type: 'project', dur: 20, gain: 'Emploi' },
  { title: 'Préparer 3 réponses à « parlez-moi de vous »', type: 'project', dur: 15, gain: 'Entretiens' },
  { title: 'Repérer 5 entreprises d\'événementiel à Nantes à contacter', type: 'project', dur: 20, gain: 'Réseau' },
  { title: 'Écrire 3 lignes de gratitude et ton objectif de demain', type: 'chill', dur: 5, gain: 'Mental' },
  { title: '5 minutes de respiration, téléphone dans une autre pièce', type: 'chill', dur: 5, gain: 'Calme' },
  { title: 'Marche rapide de 15 min sans écouteurs', type: 'walk', dur: 15, gain: 'Énergie' },
  { title: 'Routine peau + préparer ta tenue de demain', type: 'tidy', dur: 10, gain: 'Confiance' },
  { title: 'Lire 10 pages d\'un livre de développement perso', type: 'chill', dur: 15, gain: 'Discipline' },
  { title: 'Apprendre une nouvelle compétence sur 15 min (Excel, montage, négociation)', type: 'project', dur: 15, gain: 'Compétence' },
  { title: 'Écrire ta liste « 3 choses à faire demain » et la photographier', type: 'project', dur: 5, gain: 'Focus' },
];
export function fillerIdeas(len, n = 4) {
  const pick = (arr, k) => { const pool = arr.filter(f => f.dur <= len), o = []; while (o.length < k && pool.length) o.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]); return o; };
  const g = pick(GAIN_IDEAS, Math.ceil(n / 2)); const r = pick(FILLERS, n - g.length);
  const out = [...g, ...r]; return out.sort(() => Math.random() - .5);
}
// Temps libre à partir de maintenant jusqu'au prochain repère
export function freeNow(date = today()) {
  const d = S().days[date]; if (!d) return null; const n = r5(nowMin());
  const cur = d.tasks.find(x => !x.done && x.start <= n && x.start + x.dur > n); if (cur) return { busyWith: cur.title, until: cur.start + cur.dur };
  const next = d.tasks.filter(x => !x.done && x.start > n).sort((a, b) => a.start - b.start)[0];
  return { start: n, len: next ? next.start - n : 0, next: next ? next.title : null };
}
// Rendez-vous à heure fixe : replace les tâches en conflit
// Place un événement fixe dans une journée (brouillon d'état) et replace ce qui le gêne
function placeFixed(d, t, date) {
  const moved = []; const s0 = t.start, e0 = t.start + t.dur;
  const hit = d.tasks.filter(x => !x.done && !x.fixed && !x.passive && x.type !== 'night' && x.start < e0 && x.start + x.dur > s0);
  d.tasks = d.tasks.filter(x => !hit.includes(x)); d.tasks.push(t);
  for (const o of hit) {
    if (t.type === 'meal' && o.type === 'meal') { moved.push({ title: o.title, removed: true }); continue; }
    let w0 = o.type === 'meal' ? H(11) + 30 : Math.max(H(6), S().settings.wake + 30), w1 = o.type === 'meal' ? H(21) + 30 : H(23);
    if (o.start < H(11) && (o.type === 'morning' || /^Petit-déj/.test(o.title))) { w0 = Math.max(H(5), S().settings.wake - 60); w1 = s0; }
    if (o.type === 'sport') { w0 = Math.max(H(5), S().settings.wake - 60); w1 = Math.min(s0, H(11)); }
    if (/^Dîner/.test(o.title)) { w0 = Math.max(H(18), e0); w1 = H(22) + 30; }
    if (/^Goûter/.test(o.title)) { w0 = H(15); w1 = H(18); }
    if (o.net) w0 = Math.max(w0, H(12));
    if (date === today()) w0 = Math.max(w0, r5(nowMin()));
    let ns = findSlot(d.tasks, o.dur, w0, w1, o.start, true);
    if (ns == null && o.net) ns = findSlot(d.tasks.filter(x => x.type !== 'chill'), o.dur, w0, H(22) + 30, o.start, true);
    if (ns != null) { const from = o.start; o.start = ns; d.tasks.push(o); moved.push({ title: o.title, from, to: ns }); }
    else if (o.imp && t.type !== 'work') { d.tasks.push(o); moved.push({ title: o.title, conflict: true }); }
    else moved.push({ title: o.title, dropped: true });
  }
  d.tasks.sort((a, b) => a.start - b.start);
  return moved;
}
export function addFixedEvent(date, ev) {
  getDay(date); let t, moved = [];
  update(st => {
    const d = st.days[date]; if (!d) return;
    t = mk(ev.title, ev.type || 'busy', ev.start, ev.dur, { kind: 'manual', fixed: true, imp: true, note: ev.note || '', passive: ev.type === 'travel', ...(ev.extra || {}) });
    moved = placeFixed(d, t, date);
  });
  return { task: t, moved };
}
// Décale le reste de la journée (« je rentre tard », « décale tout de 30 minutes »)
export function shiftDay(date, minutes, from = nowMin()) {
  let n = 0, dropped = 0;
  update(st => {
    const d = st.days[date]; if (!d) return;
    for (let i = d.tasks.length - 1; i >= 0; i--) {
      const x = d.tasks[i]; if (x.done || x.start < from || x.type === 'night' || x.fixed) continue;
      const ns = x.start + minutes;
      if (ns + x.dur > H(23) && !x.imp) { d.tasks.splice(i, 1); dropped++; continue; }
      x.start = Math.max(0, ns); n++;
    }
    d.tasks.sort((a, b) => a.start - b.start);
  });
  return { n, dropped };
}
// « demain », « jeudi », « 2026-12-05 » → date ISO
export function resolveDate(v) {
  if (!v) return today(); const t = String(v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  if (/apres.?demain/.test(t)) return addDays(today(), 2); if (/demain/.test(t)) return addDays(today(), 1); if (/aujourd|ce soir|ce matin/.test(t)) return today();
  const names = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const i = names.findIndex(n => t.includes(n)); if (i >= 0) { for (let k = 1; k <= 7; k++) { const d = addDays(today(), k); if (dow(d) === i) return d; } }
  return today();
}

// Import d'un planning de travail : une ligne par mission « AAAA-MM-JJ HH:MM-HH:MM | note »
// Les missions d'un même jour forment un seul bloc, du premier début à la dernière fin, sans pause.
export function importSchedule(text, { replace = false } = {}) {
  let n = 0, skipped = 0; const errors = []; const byDate = {};
  String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).forEach((line, i) => {
    const m = line.match(/^(\d{4}-\d{2}-\d{2})\s+(\d{1,2})[:h](\d{2})\s*[-–>]+\s*(\d{1,2})[:h](\d{2})\s*(?:\|\s*(.*))?$/);
    if (!m) { errors.push(i + 1); return; }
    const start = +m[2] * 60 + +m[3], end = +m[4] * 60 + +m[5];
    if (end <= start) { skipped++; return; }
    (byDate[m[1]] = byDate[m[1]] || []).push({ start, end, note: m[6] || '' });
  });
  for (const date of Object.keys(byDate).sort()) {
    if (daysBetween(today(), date) < 0) { skipped++; continue; }
    const list = byDate[date]; const start = Math.min(...list.map(x => x.start)), end = Math.max(...list.map(x => x.end));
    const note = list.sort((a, b) => a.start - b.start).map(x => x.note).filter(Boolean).join(' · ');
    getDay(date);
    if (replace) update(st => { const d = st.days[date]; if (d) d.tasks = d.tasks.filter(t => !(t.type === 'work' && !t.done)); }, { silent: true });
    if (getDay(date, false).type === 'free') setDayType(date, 'busy', null);
    const d = getDay(date, false);
    if (d && d.tasks.some(t => t.type === 'work' && t.start === start && t.dur === end - start)) { skipped++; continue; }
    addFixedEvent(date, { title: 'Travail', type: 'work', start, dur: end - start, note }); n++;
  }
  return { n, skipped, errors };
}
