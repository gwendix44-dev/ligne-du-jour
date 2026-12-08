// Assistante vocale : écoute (reconnaissance de Chrome), voix (synthèse d'Android),
// cerveau (API gratuite Gemini, clé collée une seule fois) et commandes locales sans IA.
import { S, update } from './store.js';
import { h, openSheet, toast } from './ui.js';
import { icon } from './art.js';
import { springAnim, buzz, reduced } from './fx.js';
import { getDay, findSlot, deleteTask, toggleTask, addTask, updateTask, parseTaskText, suggestSlots, setDayType, streakOverall, streakNet, streakYoutube, checkProgress, dayStats , addFixedEvent, shiftDay, resolveDate, freeNow, fillerIdeas, adventN } from './engine.js';
import { addDays, today, nowMin, fmt, parseHM, longDate, daysBetween, uid, fmtDur, cap } from './util.js';
import { TYPES, DAY_TYPES, NETWORKS, DEFAULT_DUR } from './data.js';
import { adviceContext, logMeasure, addWater } from './soins.js';

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canListen = !!SR; export const canSpeak = 'speechSynthesis' in window;
const FEM = /google|am[eé]lie|audrey|aur[eé]lie|marie|julie|hortense|denise|eloise|brigitte|l[eé]a|female|femme|sylvie|c[eé]line|vivienne|ma[eë]lle|charlotte/i;
const MAS = /thomas|daniel|henri|antoine|mathieu|male\b|homme|paul|claude|guillaume|nicolas|remy|r[eé]my|maxime|alain/i;

// ---------- Voix ----------
let vlist = [];
export function loadVoices() {
  if (!canSpeak) return Promise.resolve([]);
  return new Promise(res => {
    const get = () => { vlist = speechSynthesis.getVoices().filter(v => /^fr/i.test(v.lang)); return vlist; };
    if (get().length) return res(vlist);
    speechSynthesis.addEventListener('voiceschanged', () => res(get()), { once: true }); setTimeout(() => res(get()), 1200);
  });
}
export const voiceList = () => vlist;
export function bestVoice() {
  const st = S().settings; const list = vlist;
  if (st.voiceURI) { const v = list.find(x => x.voiceURI === st.voiceURI); if (v) return v; }
  const score = v => (FEM.test(v.name) ? 4 : 0) - (MAS.test(v.name) ? 6 : 0) + (!v.localService ? 3 : 0) + (/fr[-_]FR/i.test(v.lang) ? 2 : 0) + (/google/i.test(v.name) ? 2 : 0) + (/natural|neural|enhanced|premium/i.test(v.name) ? 3 : 0);
  return [...list].sort((a, b) => score(b) - score(a))[0] || null;
}
let amp = 0, speaking = false, onSpeakState = () => { };
export const getAmp = () => amp; export const isSpeaking = () => speaking;
export function stopSpeaking() { if (canSpeak) speechSynthesis.cancel(); speaking = false; onSpeakState(false); }
// Découpe en phrases courtes : voix plus naturelle, moins d'effet robot
const chunks = t => t.replace(/\s+/g, ' ').match(/[^.!?…]+[.!?…]*/g)?.map(s => s.trim()).filter(Boolean) || [t];
export function speak(text, { force = false } = {}) {
  if (!canSpeak || (!force && S().settings.muted)) return Promise.resolve();
  stopSpeaking(); const st = S().settings; const v = bestVoice();
  const parts = chunks(text.replace(/[*_#`]/g, '')); speaking = true; onSpeakState(true);
  return new Promise(res => {
    let i = 0;
    const next = () => {
      if (!speaking || i >= parts.length) { speaking = false; onSpeakState(false); return res(); }
      const u = new SpeechSynthesisUtterance(parts[i++]); u.lang = 'fr-FR'; if (v) u.voice = v; u.rate = st.rate; u.pitch = st.pitch;
      u.onboundary = () => { amp = 1; }; u.onend = next; u.onerror = () => { speaking = false; onSpeakState(false); res(); };
      speechSynthesis.speak(u);
    };
    next();
  });
}
export function speakTask(t) {
  const lead = ['C\'est l\'heure de', 'On enchaîne avec', 'Maintenant,', 'Top, c\'est parti pour'][Math.floor(Math.random() * 4)];
  return speak(`${lead} ${t.title.toLowerCase()}.`, { force: false });
}

// ---------- Écoute ----------
export function listenOnce({ onInterim, onFinal, onEnd, onStart }) {
  if (!SR) return null;
  const r = new SR(); r.lang = 'fr-FR'; r.interimResults = true; r.maxAlternatives = 1; r.continuous = false;
  let finalText = '';
  r.onstart = () => onStart && onStart();
  r.onresult = e => { let it = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const tr = e.results[i][0].transcript; if (e.results[i].isFinal) finalText += tr; else it += tr; } amp = Math.min(1, .35 + it.length % 7 / 10); onInterim && onInterim(finalText + it); };
  r.onerror = e => { onEnd && onEnd(e.error); };
  r.onend = () => { if (finalText.trim()) onFinal && onFinal(finalText.trim()); onEnd && onEnd(null); };
  try { r.start(); } catch { onEnd && onEnd('busy'); }
  return r;
}

// ---------- Contexte et outils ----------
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
function findTask(query, date = today()) {
  const d = getDay(date); if (!d) return { error: 'journée introuvable' };
  const q = norm(query); const toks = q.split(' ').filter(w => w.length > 2);
  let c = d.tasks.filter(t => norm(t.title).includes(q));
  if (!c.length && toks.length) c = d.tasks.filter(t => toks.some(w => norm(t.title).includes(w) || norm(TYPES[t.type].label).includes(w)));
  if (c.length === 1) return { task: c[0], date };
  if (!c.length) return { error: 'aucune tâche ne correspond' };
  const open = c.filter(t => !t.done); if (open.length === 1) return { task: open[0], date };
  return { error: 'plusieurs tâches correspondent', options: c.map(t => t.title) };
}
function upcoming() {
  const out = []; for (let i = 1; i <= 7; i++) { const dt = addDays(today(), i); const d = S().days[dt]; if (!d) continue; const ev = d.tasks.filter(t => t.fixed || t.type === 'busy' || t.type === 'travel').map(t => `${fmt(t.start)}-${fmt(t.start + t.dur)} ${t.title}`); if (ev.length || d.type !== 'free') out.push(`${dt} (${DAY_TYPES[d.type]?.label}) : ${ev.join(', ') || 'rien de fixe'}`); }
  return out.length ? `Agenda des jours suivants : ${out.join(' ; ')}.` : 'Rien de fixe les jours suivants.';
}
function planSummary() {
  const d = getDay(today()); if (!d) return 'aucun programme';
  return d.tasks.map(t => `${fmt(t.start)}-${fmt(t.start + t.dur)} ${t.title}${t.done ? ' (fait)' : ''}`).join(' ; ');
}
function currentTask() {
  const d = getDay(today()); if (!d) return null; const n = nowMin();
  return { cur: d.tasks.find(t => t.start <= n && n < t.start + t.dur && !t.done), next: d.tasks.find(t => t.start > n && !t.done), late: d.tasks.filter(t => t.start + t.dur <= n && !t.done) };
}
export function buildContext() {
  const s = S(); const d = getDay(today()); const st = dayStats(d); const c = currentTask();
  const last = s.videos.filter(v => v.publishedAt).sort((a, b) => b.publishedAt - a.publishedAt)[0]; const lp = last ? daysBetween(new Date(last.publishedAt).toISOString().slice(0, 10), today()) : (s.lastPublished ? daysBetween(s.lastPublished, today()) : null);
  return `Nous sommes le ${longDate(today())} (date ISO ${today()}), il est ${fmt(nowMin())}. ${upcoming()} Type de journée : ${DAY_TYPES[d?.type]?.label}. Avancement : ${st.done}/${st.total} tâches. Programme du jour : ${planSummary()}. Tâche en cours : ${c?.cur?.title || 'aucune'}. Prochaine : ${c?.next ? fmt(c.next.start) + ' ' + c.next.title : 'aucune'}. En retard : ${c?.late?.map(t => t.title).join(', ') || 'rien'}. Série de jours : ${streakOverall()}. Série TikTok : ${streakNet('tiktok')}. Série Instagram : ${streakNet('insta')}. Dernière vidéo YouTube publiée il y a ${lp == null ? 'un temps inconnu' : lp + ' jours'}. Niveau XP : ${s.xp}.`;
}
const sysPrompt = () => `Tu es ${S().settings.assistantName || 'Lia'}, l'assistante vocale de l'appli « Ligne du jour » de ${S().name}, 22 ans, qui a une chaîne YouTube de trains et qui procrastine sur TikTok et Instagram. Pendant un trajet en train l'agenda est indisponible : n'y place une tâche que si l'utilisateur le demande explicitement (« dans le train »), avec ajouter_evenement aux heures du trajet. Tu es chaleureuse, directe, tu le tutoies, tu encourages sans être niaise, et tu le recadres gentiment s'il procrastine. Tes réponses sont courtes (une à trois phrases), en français, sans markdown, sans listes ni emojis, car elles sont lues à voix haute. Tu es aussi sa secrétaire : quand il mentionne une occupation (rendez-vous, sortie, cours, famille, voyage, mission, soirée, anniversaire, quelqu'un à voir…), tu la comprends et tu l'inscris dans l'agenda avec ajouter_evenement, puis tu dis ce qui a été déplacé. S'il manque l'heure ou le jour, demande-le en une courte question au lieu de deviner. Quand il dit qu'il a fini quelque chose en avance, coche-la : l'agenda avance tout seul, puis propose-lui une occupation pour le temps gagné. S'il dit qu'il n'a rien à faire, utilise temps_libre. Pour « je rentre tard » ou « décale tout », utilise decaler_journee. Tu peux agir dans l'appli avec les outils : cocher une tâche, en ajouter, la déplacer, ajouter un événement à heure fixe, supprimer une tâche, décaler la journée, lancer un minuteur, changer le type de journée, noter une idée. Quand tu agis, confirme en une phrase. Tu ne parles pas de ton fonctionnement interne. RÈGLE SPORT : le sport se fait toujours en début de matinée, juste après le réveil, avec son autre appli de sport (tu ne détailles aucune séance). S'il n'est pas disponible le matin, déplace-le au premier créneau libre de la journée, jamais dans les 90 minutes après un repas, sinon reporte-le au lendemain avec deplacer_tache ou ajouter_evenement, et dis-le. Tu es aussi conseillère bien-être : peau, cheveux, alimentation, sommeil, mémoire, uniquement d'après les fiches sourcées ci-dessous, avec des gestes discrets (rien de visible, aucun produit la nuit). Tu n'es pas médecin : au moindre doute, renvoie vers un pharmacien ou un médecin. Quand il donne une mesure (poids, tour de taille) ou boit un verre d'eau, enregistre-la avec noter_mesure. Contexte actuel : ${buildContext()} ${adviceContext()}`;

const TOOLS = [{
  functionDeclarations: [
    { name: 'cocher_tache', description: 'Coche (ou décoche) une tâche du jour à partir de son titre approximatif.', parameters: { type: 'OBJECT', properties: { titre: { type: 'STRING' }, fait: { type: 'BOOLEAN', description: 'false pour décocher' } }, required: ['titre'] } },
    { name: 'ajouter_tache', description: "Ajoute une tâche en langage naturel (ex: 'une heure d'anglais ce soir') : l'appli choisit un créneau libre.", parameters: { type: 'OBJECT', properties: { texte: { type: 'STRING' } }, required: ['texte'] } },
    { name: 'deplacer_tache', description: 'Déplace une tâche du jour à une heure précise (HH:MM).', parameters: { type: 'OBJECT', properties: { titre: { type: 'STRING' }, heure: { type: 'STRING' } }, required: ['titre', 'heure'] } },
    { name: 'lancer_minuteur', description: 'Lance un minuteur : concentration (25 min) ou deux_minutes.', parameters: { type: 'OBJECT', properties: { type: { type: 'STRING', enum: ['concentration', 'deux_minutes'] } }, required: ['type'] } },
    { name: 'noter_mesure', description: 'Enregistre une mesure du corps : poids (kg), tour_de_taille (cm) ou eau (nombre de verres bus à ajouter).', parameters: { type: 'OBJECT', properties: { type: { type: 'STRING', enum: ['poids', 'tour_de_taille', 'eau'] }, valeur: { type: 'NUMBER' } }, required: ['type', 'valeur'] } },
    { name: 'changer_type_journee', description: 'Change le type de journée. Pour voyage, donne départ et arrivée du train (HH:MM).', parameters: { type: 'OBJECT', properties: { type: { type: 'STRING', enum: ['libre', 'occupee', 'voyage'] }, depart: { type: 'STRING' }, arrivee: { type: 'STRING' } }, required: ['type'] } },
    { name: 'ajouter_evenement', description: "Ajoute à l'agenda une occupation à date et heure précises (rendez-vous, sortie, cours, voyage, visite…). Les tâches qui se chevauchent sont replacées automatiquement.", parameters: { type: 'OBJECT', properties: { titre: { type: 'STRING' }, date: { type: 'STRING', description: "YYYY-MM-DD, ou 'demain', 'jeudi'…" }, debut: { type: 'STRING', description: 'HH:MM' }, fin: { type: 'STRING', description: 'HH:MM (optionnel)' }, duree_min: { type: 'NUMBER', description: 'si pas de fin' }, type: { type: 'STRING', enum: ['rdv', 'travail', 'repas', 'sport', 'sortie', 'voyage', 'projet', 'detente'], description: 'rdv par défaut' } }, required: ['titre', 'debut'] } },
    { name: 'supprimer_tache', description: "Supprime une tâche de l'agenda (aujourd'hui par défaut).", parameters: { type: 'OBJECT', properties: { titre: { type: 'STRING' }, date: { type: 'STRING' } }, required: ['titre'] } },
    { name: 'decaler_journee', description: "Décale vers plus tard le reste de la journée d'un nombre de minutes (négatif pour avancer n'est pas permis).", parameters: { type: 'OBJECT', properties: { minutes: { type: 'NUMBER' } }, required: ['minutes'] } },
    { name: 'temps_libre', description: "Donne le temps libre actuel et quelques idées pour l'occuper.", parameters: { type: 'OBJECT', properties: {} } },
    { name: 'noter_idee', description: "Ajoute une idée de contenu à la banque d'idées.", parameters: { type: 'OBJECT', properties: { texte: { type: 'STRING' }, reseau: { type: 'STRING', enum: ['youtube', 'tiktok', 'insta'] } }, required: ['texte'] } },
  ],
}];
const refresh = () => document.dispatchEvent(new CustomEvent('data-changed'));
let hooks = { openTimer: () => { }, openWorkout: () => { }, close: () => { } };
export const setHooks = h_ => { hooks = { ...hooks, ...h_ }; };

function runTool(name, a) {
  try {
    if (name === 'cocher_tache') {
      const r = findTask(a.titre); if (r.error) return r;
      const res = toggleTask(r.date, r.task.id, a.fait === false ? false : true); checkProgress(); refresh();
      const ad = res && res.adapt; return { ok: true, tache: r.task.title, fait: res ? res.done : r.task.done, ...(ad ? { minutes_gagnees: ad.freed, taches_avancees: ad.shifted, temps_libre_apres_min: ad.gap ? ad.gap.len : 0 } : {}) };
    }
    if (name === 'ajouter_tache') return addFromText(a.texte);
    if (name === 'deplacer_tache') {
      const r = findTask(a.titre); if (r.error) return r; const start = parseHM(a.heure);
      updateTask(r.date, r.task.id, { start }); refresh(); return { ok: true, tache: r.task.title, heure: fmt(start) };
    }
    if (name === 'noter_mesure') { if (a.type === 'eau') { addWater(Math.round(a.valeur || 1)); refresh(); return { ok: true, eau_ajoutee: Math.round(a.valeur || 1) }; } const ok = logMeasure(a.type === 'poids' ? 'poids' : 'taille', a.valeur); refresh(); return ok ? { ok: true, type: a.type, valeur: a.valeur } : { error: 'valeur invalide' }; }
    if (name === 'lancer_minuteur') {
      const k = a.type; hooks.close();
      setTimeout(() => hooks.openTimer(k === 'deux_minutes' ? 'quick' : 'focus'), 350);
      return { ok: true, lance: k };
    }
    if (name === 'changer_type_journee') {
      const type = { libre: 'free', occupee: 'busy', voyage: 'travel' }[a.type];
      if (type === 'travel') { if (!a.depart || !a.arrivee) return { error: 'il faut les heures de départ et d\'arrivée du train' }; setDayType(today(), 'travel', { dep: parseHM(a.depart), arr: parseHM(a.arrivee), from: '', to: '' }); }
      else setDayType(today(), type, null);
      refresh(); return { ok: true, type: a.type };
    }
    if (name === 'ajouter_evenement') {
      const date = resolveDate(a.date); const start = parseHM(a.debut); const end = a.fin ? parseHM(a.fin) : start + Math.round(a.duree_min || 60);
      if (end <= start) return { error: "la fin doit être après le début" };
      const type = { rdv: 'busy', travail: 'work', repas: 'meal', sport: 'sport', sortie: 'walk', voyage: 'travel', projet: 'project', detente: 'chill' }[a.type] || 'busy';
      const r = addFixedEvent(date, { title: cap(String(a.titre)), type, start, dur: end - start }); refresh();
      return { ok: true, evenement: r.task.title, jour: date === today() ? "aujourd'hui" : longDate(date), de: fmt(start), a: fmt(end), deplacees: r.moved.filter(m => m.to != null).map(m => `${m.title} ${fmt(m.from)}→${fmt(m.to)}`), supprimees: r.moved.filter(m => m.dropped || m.removed).map(m => m.title), conflits: r.moved.filter(m => m.conflict).map(m => m.title) };
    }
    if (name === 'supprimer_tache') {
      const r = findTask(a.titre, resolveDate(a.date)); if (r.error) return r; deleteTask(r.date, r.task.id); refresh(); return { ok: true, supprimee: r.task.title };
    }
    if (name === 'decaler_journee') { const mn = Math.max(5, Math.min(240, Math.round(a.minutes || 0))); const r = shiftDay(today(), mn); refresh(); return { ok: true, decalees: r.n, retirees: r.dropped, minutes: mn }; }
    if (name === 'temps_libre') {
      const f = freeNow(); if (!f) return { error: 'pas de programme' }; if (f.busyWith) return { occupe_avec: f.busyWith, jusqu_a: fmt(f.until) };
      return { libre_pendant_min: f.len, jusqu_a_la_tache: f.next, idees: fillerIdeas(Math.max(10, f.len), 4).map(i => `${i.title} (${i.dur} min)`) };
    }
    if (name === 'noter_idee') { update(st => { st.ideas.unshift({ id: uid(), net: a.reseau || 'youtube', text: a.texte, at: Date.now() }); }); refresh(); return { ok: true }; }
  } catch (e) { return { error: String(e.message || e) }; }
  return { error: 'outil inconnu' };
}
function localEvent(text, t) {
  if (!/(rdv|rendez|dentiste|medecin|docteur|kine|coiffeur|je vois|j ai (un|une|mon|ma)|je vais|reunion|entretien|soiree|anniversaire|restaurant|resto|cinema|concert|famille|mission|cours)/.test(t)) return null;
  const raw = text.toLowerCase().replace(/[’]/g, "'");
  let start = null, end = null, m;
  if ((m = raw.match(/(?:de|entre)\s*(\d{1,2})\s?(?:h|:)\s?(\d{2})?\s*(?:à|a|jusqu'à|jusqu'a|et)\s*(\d{1,2})\s?(?:h|:)?\s?(\d{2})?/))) { start = +m[1] * 60 + (+m[2] || 0); end = +m[3] * 60 + (+m[4] || 0); }
  const p = parseTaskText(raw.replace(/(?:de|entre)\s*\d{1,2}\s?(?:h|:)\s?(?:\d{2})?\s*(?:à|a|jusqu'à|jusqu'a|et)\s*\d{1,2}\s?(?:h|:)?\s?(?:\d{2})?/, ' '));
  if (start == null && p.exact != null) start = p.exact;
  if (start == null) return 'À quelle heure ? Dis-moi par exemple « demain à 15 heures ».';
  if (end == null) end = start + (p.dur && p.dur !== DEFAULT_DUR[p.type] ? p.dur : 60);
  if (end <= start) end = start + 60;
  const date = p.day != null ? addDays(today(), p.day) : p.dow != null ? resolveDate(['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'][p.dow]) : today();
  let title = (p.title || text).toLowerCase().replace(/\s+/g, ' ').trim();
  for (let i = 0; i < 3; i++) title = title.replace(/^(à|a|j'ai|je vais|je vois|il y a|j'ai prévu|ce soir|demain)\s+/i, '');
  title = title.replace(/^(un |une |mon |ma )?(rendez-vous|rdv)\s*(chez|avec|à|pour)?\s*(le |la |l'|un |une )?/i, m => 'rdv ').replace(/^rdv\s*$/, 'rendez-vous').replace(/^rdv /, 'Rdv ');
  title = cap(title);
  const r = runTool('ajouter_evenement', { titre: title, date, debut: fmt(start), fin: fmt(end), type: /repas|resto|restaurant|dejeuner|diner/.test(t) ? 'repas' : /travail|boulot|mission|interim|shift/.test(t) ? 'travail' : 'rdv' });
  if (r.error) return r.error;
  const mv = r.deplacees.length ? ` J'ai déplacé : ${r.deplacees.join(', ')}.` : '';
  return `Noté : ${r.evenement}, ${r.jour} de ${r.de} à ${r.a}.${mv}`;
}
function addFromText(text) {
  if (/dans le train|pendant le (trajet|voyage)|en train/i.test(text)) {
    const p0 = parseTaskText(text.replace(/dans le train|pendant le (trajet|voyage)|en train/ig, ' '));
    for (let i = 0; i < 14; i++) { const dt = addDays(today(), i); const d = getDay(dt, false); const tr = d && d.type === 'travel' && d.travel; if (!tr) continue;
      const others = d.tasks.filter(x => !(x.tag === 'train'));
      const s0 = findSlot(others, p0.dur, Math.max(tr.dep, dt === today() ? nowMin() : 0), tr.arr, tr.dep + 15, false);
      if (s0 != null) { addTask(dt, { title: p0.title, type: p0.type, start: s0, dur: p0.dur }); refresh(); return { ok: true, tache: p0.title, jour: dt === today() ? "aujourd'hui" : longDate(dt), heure: fmt(s0) + ', dans le train', duree: fmtDur(p0.dur) }; } }
    return { error: 'je ne vois pas de trajet prévu dans les 2 prochaines semaines' };
  }
  const p = parseTaskText(text); const slots = suggestSlots(p);
  if (!slots.length) return { error: 'aucun créneau libre trouvé' };
  const sl = slots.find(s => s.preferred) || slots[0];
  addTask(sl.date, { title: p.title, type: p.type, start: sl.start, dur: p.dur }); refresh();
  return { ok: true, tache: p.title, jour: sl.date === today() ? "aujourd'hui" : longDate(sl.date), heure: fmt(sl.start), duree: fmtDur(p.dur) };
}

// ---------- Gemini ----------
let history = [];
async function gemini(userText) {
  const st = S().settings; const key = st.geminiKey; if (!key) throw { code: 'nokey' };
  history.push({ role: 'user', parts: [{ text: userText }] }); history = history.slice(-14);
  const contents = [...history];
  const models = [st.model || 'gemini-flash-latest', 'gemini-2.5-flash'];
  for (let loop = 0; loop < 4; loop++) {
    let data, lastErr;
    for (const m of models) {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: sysPrompt() }] }, contents, tools: TOOLS, generationConfig: { temperature: .8, maxOutputTokens: 400 } }),
      });
      if (res.ok) { data = await res.json(); break; }
      lastErr = res.status; if (res.status === 404) continue; break;
    }
    if (!data) throw { code: lastErr === 429 ? 'limit' : lastErr === 400 || lastErr === 403 ? 'badkey' : 'net', status: lastErr };
    const parts = data.candidates?.[0]?.content?.parts || [];
    const calls = parts.filter(p => p.functionCall);
    if (!calls.length) { const t = parts.map(p => p.text || '').join(' ').trim() || 'Je n\'ai rien à répondre.'; history.push({ role: 'model', parts: [{ text: t }] }); return t; }
    contents.push({ role: 'model', parts }); history.push({ role: 'model', parts });
    const resp = { role: 'user', parts: calls.map(c => ({ functionResponse: { name: c.functionCall.name, response: runTool(c.functionCall.name, c.functionCall.args || {}) } })) };
    contents.push(resp); history.push(resp);
  }
  return 'C\'est fait.';
}

// Idées surprenantes à gain concret, générées par Gemini
export async function surpriseIdeas(len) {
  const st = S().settings; const key = st.geminiKey; if (!key) throw { code: 'nokey' };
  const prompt = `Propose 4 tâches originales et concrètes, hors du commun, pour quelqu'un de 22 ans à Nantes qui cherche des missions d'accueil/hôte en intérim, prépare le TOEIC, et travaille sur son développement personnel. Chaque tâche dure au plus ${Math.max(10, len)} minutes et apporte un gain réel. Réponds uniquement par un JSON : [{"title":"...","dur":10,"gain":"mot court","type":"project|chill|walk|social|sport|tidy"}]`;
  const models = [st.model || 'gemini-flash-latest', 'gemini-2.5-flash'];
  for (const m of models) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 1, responseMimeType: 'application/json' } }) });
    if (res.status === 404) continue; if (!res.ok) throw { code: 'net', status: res.status };
    const data = await res.json(); const txt = data.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '[]';
    const arr = JSON.parse(txt.replace(/^```json|```$/g, '')); const okT = ['project', 'chill', 'walk', 'social', 'sport', 'tidy'];
    return arr.slice(0, 4).map(x => ({ title: String(x.title).slice(0, 80), dur: Math.min(Math.max(5, +x.dur || 10), Math.max(10, len)), gain: String(x.gain || '').slice(0, 20), type: okT.includes(x.type) ? x.type : 'project' }));
  }
  throw { code: 'net' };
}

// ---------- Commandes locales (sans IA) ----------
function local(text) {
  const t = norm(text);
  const c = currentTask();
  if (/(que|quoi).*(faire|fais)|maintenant|prochaine tache|apres/.test(t)) {
    if (c.cur) return `En ce moment : ${c.cur.title}, jusqu'à ${fmt(c.cur.start + c.cur.dur)}.`;
    if (c.next) return `Ensuite : ${c.next.title} à ${fmt(c.next.start)}.`;
    return 'Plus rien au programme. Tu peux dire « j\'ai envie de » suivi d\'une tâche.';
  }
  let m;
  // secrétaire : rendez-vous / occupations à heure fixe
  const ev = localEvent(text, t); if (ev) return ev;
  if (/rien a faire|je m ennuie|j ai du temps|temps libre/.test(t)) { const r = runTool('temps_libre', {}); if (r.error) return 'Je ne vois pas ton programme.'; if (r.occupe_avec) return `Tu as encore ${r.occupe_avec} jusqu'à ${r.jusqu_a}.`; return `Tu as ${r.libre_pendant_min} minutes libres. Idées : ${r.idees.slice(0, 3).join(', ')}.`; }
  if ((m = t.match(/(?:decale|retarde|pousse).*?(\d+)\s*(?:min|minutes)/)) || (m = t.match(/rentre.*?(\d+)\s*(?:min|minutes)/))) { const r = runTool('decaler_journee', { minutes: +m[1] }); return `C'est décalé de ${r.minutes} minutes.`; }
  if ((m = t.match(/^(?:supprime|enleve|retire|annule)\s+(.+)/))) { const r = runTool('supprimer_tache', { titre: m[1] }); return r.error ? (r.options ? `Laquelle ? ${r.options.join(', ')}.` : 'Je ne trouve pas cette tâche.') : `Supprimé : ${r.supprimee}.`; }
  if ((m = t.match(/^(?:coche|valide|c est fait|j ai fini|j ai fait|termine)\s+(.+)/))) { const r = findTask(m[1]); if (r.error) return r.options ? `Laquelle ? ${r.options.join(', ')}.` : 'Je ne trouve pas cette tâche.'; toggleTask(r.date, r.task.id, true); checkProgress(); refresh(); return `Validé : ${r.task.title}. Bravo.`; }
  if (/journee (libre|occupee|voyage)/.test(t)) { const k = t.match(/journee (libre|occupee|voyage)/)[1]; if (k === 'voyage') return 'Pour un voyage, donne-moi l\'heure de départ et d\'arrivée du train dans l\'écran « type de journée ».'; setDayType(today(), k === 'libre' ? 'free' : 'busy', null); refresh(); return `C'est noté : journée ${k}.`; }
  if (/minuteur|concentration|focus/.test(t)) { hooks.close(); setTimeout(() => hooks.openTimer('focus'), 350); return 'Je lance 25 minutes de concentration.'; }
  if (/2 minutes|deux minutes/.test(t)) { hooks.close(); setTimeout(() => hooks.openTimer('quick'), 350); return 'Juste deux minutes. C\'est parti.'; }
  if (/seance|sport|musculation/.test(t) && /lance|demarre|commence/.test(t)) return 'Ouvre ton appli de sport, je coche le sport quand tu as fini.';
  if ((m = t.match(/(?:je pese|mon poids)\D{0,10}(\d+(?: \d)?)/))) { const r = runTool('noter_mesure', { type: 'poids', valeur: +m[1].replace(' ', '.') }); return r.error ? 'Je n\'ai pas compris le poids.' : `Poids noté : ${r.valeur} kilos.`; }
  if ((m = t.match(/tour de taille\D{0,10}(\d+)/))) { runTool('noter_mesure', { type: 'tour_de_taille', valeur: +m[1] }); return `Tour de taille noté : ${m[1]} centimètres.`; }
  if (/verre d eau|j ai bu/.test(t)) { runTool('noter_mesure', { type: 'eau', valeur: 1 }); return 'Un verre d\'eau de plus, bravo.'; }
  if (/tente|tentation|tiktok|insta|scroll/.test(t)) { update(st => { st.counters.resisted++; }); return c.next || c.cur ? `Pose le téléphone. Ta prochaine étape : ${(c.cur || c.next).title}. Fais juste deux minutes.` : 'Pose le téléphone et va marcher dix minutes. Tu n\'as rien à prouver au fil d\'actualité.'; }
  if (/^(?:j ai envie de|ajoute|rajoute|mets|planifie)\s+(.+)/.test(t)) { const r = addFromText(text); return r.error ? `Je n'ai pas trouvé de créneau : ${r.error}.` : `Ajouté : ${r.tache}, ${r.jour} à ${r.heure}.`; }
  if ((m = t.match(/idee\s+(.+)/))) { runTool('noter_idee', { texte: cap(m[1]) }); return 'Idée notée dans ta banque.'; }
  if (/serie|bilan|stat/.test(t)) return `Tu es à ${streakOverall()} jours de suite. TikTok : ${streakNet('tiktok')}, Instagram : ${streakNet('insta')}, YouTube : ${streakYoutube()} semaines.`;
  if (/merci/.test(t)) return 'Avec plaisir. On continue.';
  if (/salut|bonjour|coucou|hello/.test(t)) return `Salut ${S().name}. Que veux-tu faire ?`;
  return null;
}

export async function respond(text) {
  const loc = !S().settings.geminiKey ? local(text) : null;
  if (loc) return { text: loc, via: 'local' };
  try { return { text: await gemini(text), via: 'ai' }; }
  catch (e) {
    const l = local(text); const code = e.code || 'net';
    const why = { nokey: 'Pour discuter librement, colle ta clé Gemini gratuite dans les réglages.', limit: 'La limite gratuite du jour est atteinte, je passe en mode commandes simples.', badkey: 'Ta clé Gemini semble invalide. Vérifie-la dans les réglages.', net: 'Je n\'arrive pas à joindre le service. Je passe en commandes simples.' }[code];
    return { text: l ? l : `${why} Tu peux dire par exemple : « que faire maintenant », « coche le sport » ou « j'ai envie de ranger ».`, via: 'local', error: code, note: l ? why : null };
  }
}

// ---------- Interface ----------
export const resetChat = () => { history = []; };
export function openAssistant({ autoListen = true, mode } = {}) {
  mode = mode || S().settings.assistMode || 'voice';
  const voiceMode = mode === 'voice';
  if (voiceMode) resetChat();
  const name = S().settings.assistantName || 'Lia';
  let recog = null, state = 'idle', raf = 0, running = true, hands = voiceMode, quiet = 0, chatVoice = false;
  const layers = [0, 1, 2].map(i => h('i', { class: 'blob b' + i }));
  const orb = h('div', { class: 'ass-orb', 'data-state': 'idle', role: voiceMode ? 'button' : null, tabindex: voiceMode ? '0' : null, 'aria-label': voiceMode ? 'Parler ou mettre en pause' : null }, ...layers, h('span', { class: 'core', html: icon('mic') }));
  const status = h('div', { class: 'ass-status' }, voiceMode ? 'Touche l\'orbe' : 'Appuie sur le micro');
  const live = h('div', { class: 'ass-live' });
  const log = h('div', { class: 'ass-log', 'aria-live': 'polite' });
  const input = h('input', { class: 'input', placeholder: 'Écris ou dicte ta demande…', 'aria-label': 'Message', enterkeyhint: 'send' });
  const micBtn = h('button', { class: 'ass-mic', 'aria-label': 'Parler', html: icon('mic') });
  const sendBtn = h('button', { class: 'iconbtn', 'aria-label': 'Envoyer', html: icon('send') });
  const mute = h('button', { class: 'iconbtn', 'aria-label': 'Activer la voix', html: icon('speaker'), 'aria-pressed': 'false' });
  const sw = h('div', { class: 'ass-switch' },
    h('button', { class: 'chip' + (voiceMode ? ' on' : ''), 'aria-pressed': String(voiceMode), onclick: () => switchTo('voice') }, 'Voix'),
    h('button', { class: 'chip' + (!voiceMode ? ' on' : ''), 'aria-pressed': String(!voiceMode), onclick: () => switchTo('chat') }, 'Chat'));
  function switchTo(m) { if (m === mode) return; update(st => { st.settings.assistMode = m; }, { silent: true }); sheet.close(); setTimeout(() => openAssistant({ mode: m, autoListen: true }), 320); }

  const sheet = openSheet({
    title: name, cls: voiceMode ? 'ass-sheet ass-voice' : 'full ass-sheet', onClose: () => { running = false; cancelAnimationFrame(raf); stopSpeaking(); recog && recog.abort && recog.abort(); },
    build: (inner, api) => {
      inner.classList.add('ass-inner');
      const hd = api.el.querySelector('.head'); hd.insertBefore(sw, hd.lastChild); if (!voiceMode) hd.insertBefore(mute, hd.lastChild);
      if (voiceMode) { inner.append(orb, status); return; }
      const chips = h('div', { class: 'ass-chips' }, ...['Que faire maintenant ?', 'Déplace mon sport à 17h', 'Conseil pour ma peau', 'Je pèse 70 kilos', 'Décale tout d\'une heure'].map(q => h('button', { class: 'chip', onclick: () => ask(q) }, q)));
      inner.append(orb, status, live, log, chips, h('div', { class: 'ass-bar' }, input, sendBtn, micBtn));
    },
  });
  const setState = s => { state = s; orb.dataset.state = s; status.textContent = { idle: voiceMode ? (hands ? 'Je t\'écoute dans un instant…' : 'Touche l\'orbe') : 'Appuie sur le micro', listening: 'Je t\'écoute…', thinking: 'Je réfléchis…', speaking: 'Je te réponds…' }[s]; micBtn.classList.toggle('on', s === 'listening'); };
  onSpeakState = sp => { if (!running) return; if (sp) setState('speaking'); else if (state === 'speaking') setState('idle'); };
  const add = (role, text, note) => { const b = h('div', { class: 'msg ' + role }, text, note ? h('small', {}, note) : null); log.append(b); springAnim(b, [{ opacity: 0, transform: 'translateY(14px) scale(.96)' }, { opacity: 1, transform: 'none' }], { kind: 'pop' }); log.scrollTop = log.scrollHeight; };
  if (!voiceMode) {
    const prev = S().chat.slice(-4); prev.forEach(m => add(m.role, m.text));
    if (!prev.length) add('bot', `Salut ${S().name}, je suis ${name}. Écris-moi ce que tu veux faire, ou demande-moi ce qu'il y a au programme.`);
  }

  async function ask(text) {
    text = (text || '').trim(); if (!text) return; input.value = ''; live.textContent = ''; quiet = 0;
    stopSpeaking(); recog && recog.abort && recog.abort();
    if (voiceMode && /^(stop|arrete|arrête|ferme|c'est tout|c est tout|au revoir|termine)\b/i.test(text)) { sheet.close(); return; }
    if (!voiceMode) add('me', text); setState('thinking');
    const r = await respond(text); if (!running) return;
    if (voiceMode) { toast(r.text, { icon: 'bolt', ms: 2600 }); setState('idle'); await speak(r.text, { force: true }); if (running && hands) setTimeout(() => { if (running && hands && state === 'idle') listen(); }, 300); return; }
    add('bot', r.text, r.note); update(st => { st.chat.push({ role: 'me', text, at: Date.now() }, { role: 'bot', text: r.text, at: Date.now() }); st.chat = st.chat.slice(-30); }, { silent: true });
    setState('idle'); if (chatVoice) speak(r.text, { force: true });
  }
  function listen() {
    if (!canListen) { toast('La reconnaissance vocale n\'est pas disponible ici. Passe en mode Chat.', { icon: 'info' }); if (!voiceMode) input.focus(); return; }
    if (state === 'listening') { recog && recog.stop(); return; }
    stopSpeaking(); buzz(15);
    recog = listenOnce({ onStart: () => setState('listening'), onInterim: t => { live.textContent = t; }, onFinal: t => ask(t), onEnd: err => {
      if (state === 'listening') { setState('idle'); if (voiceMode && hands && running && (!err || err === 'no-speech')) { if (++quiet < 3) setTimeout(() => { if (running && hands && state === 'idle') listen(); }, 250); else { hands = false; quiet = 0; setState('idle'); } } }
      if (err && err !== 'no-speech' && err !== 'aborted') { hands = false; toast(err === 'not-allowed' ? 'Autorise le micro dans Chrome pour parler.' : 'Micro indisponible. Passe en mode Chat.', { icon: 'mic' }); }
    } });
  }
  const orbTap = () => { if (state === 'listening' || state === 'speaking') { hands = false; stopSpeaking(); recog && recog.abort && recog.abort(); setState('idle'); } else { hands = true; quiet = 0; listen(); } };
  if (voiceMode) { orb.onclick = orbTap; orb.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') orbTap(); }; }
  micBtn.onclick = listen; sendBtn.onclick = () => ask(input.value); input.onkeydown = e => { if (e.key === 'Enter') ask(input.value); };
  mute.style.opacity = .4;
  mute.onclick = () => { chatVoice = !chatVoice; mute.setAttribute('aria-pressed', String(chatVoice)); mute.setAttribute('aria-label', chatVoice ? 'Couper la voix' : 'Activer la voix'); mute.style.opacity = chatVoice ? 1 : .4; if (!chatVoice) stopSpeaking(); };

  // animation de l'orbe : uniquement transform (échelle + rotation)
  let t0 = performance.now();
  const frame = t => {
    if (!running) return; const dt = (t - t0) / 1000;
    const base = state === 'idle' ? .04 : state === 'thinking' ? .08 : 0;
    const a = state === 'speaking' ? Math.max(amp, .25 + .15 * Math.sin(dt * 9)) : state === 'listening' ? Math.max(amp, .15 + .1 * Math.sin(dt * 6)) : base;
    amp *= .9;
    layers.forEach((l, i) => { const s = 1 + (reduced() ? 0 : a * (.18 + i * .1)) + Math.sin(dt * (1.3 + i * .5)) * .03; l.style.transform = `rotate(${dt * (14 + i * 9) * (i % 2 ? -1 : 1)}deg) scale(${s})`; });
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  loadVoices();
  if (voiceMode && autoListen && canListen) setTimeout(listen, 450);
  return sheet;
}
