// Écran « Réglages »
import { S, update, exportData, importData, resetAll } from './store.js';
import { h, toast, confirmBox, segmented } from './ui.js';
import { icon, TYPE_ICON } from './art.js';
import { TYPES, TYPE_KEYS } from './data.js';
import { fmt, parseHM, DAYS_S, today, uid } from './util.js';
import { permission, askPermission, scheduleReminders, supported, notifyNow } from './notify.js';
import { loadVoices, voiceList, bestVoice, speak, respond, canSpeak, stopSpeaking } from './voice.js';
import { applyMotionPrefs, sfx, buzz } from './fx.js';
import { changed, navigate } from './sheets.js';
import { regenerateFuture, importSchedule } from './engine.js';
import { openSoins, openQuiz, profile } from './soins.js';

export function applyColors() {
  const r = document.documentElement.style;
  TYPE_KEYS.forEach(k => { const c = S().settings.colors[k]; if (c) r.setProperty('--c-' + k, c); else r.removeProperty('--c-' + k); });
}
export function applyTheme() {
  const t = S().settings.theme || 'auto'; const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = dark ? '#0E1020' : '#F7F2EA';
}
const save = (fn, rerender) => { update(st => fn(st.settings, st), { silent: true }); if (rerender) changed(); };

function toggle(label, desc, on, fn) {
  const b = h('button', { class: 'switch', role: 'switch', 'aria-checked': String(!!on), onclick: () => { on = !on; b.setAttribute('aria-checked', String(on)); fn(on); buzz(8); sfx.pop(); } }, h('i'));
  return h('div', { class: 'setrow' }, h('div', { class: 'grow' }, h('b', {}, label), desc ? h('small', {}, desc) : null), b);
}
const card = (title, ic, ...kids) => h('section', { class: 'card setcard' }, h('div', { class: 'sethead' }, h('span', { class: 'bub', html: icon(ic) }), h('h3', {}, title)), ...kids);
const details = (title, ...kids) => h('details', { class: 'guide' }, h('summary', {}, title), h('div', {}, ...kids));

export function renderSettings(root, ctx) {
  root.className = 'screen settings' + (ctx.enter ? ' enter' : ''); root.innerHTML = '';
  let idx = 0; const I = el => { el.style.setProperty('--i', idx++); return el; };
  const s = S(), st = s.settings;
  root.append(I(h('header', { class: 'top' }, h('div', { class: 'who' }, h('button', { class: 'avatar-btn', 'aria-label': 'Retour', onclick: () => navigate('today'), html: icon('left') }), h('div', {}, h('div', { class: 'kicker' }, 'Personnalise ton appli'), h('h1', {}, 'Réglages'))))));

  // Profil et rythme
  const name = h('input', { class: 'input', value: s.name, 'aria-label': 'Prénom' }); name.onchange = () => { update(x => { x.name = name.value.trim() || 'Ouinon'; }); };
  const wake = h('input', { class: 'input', type: 'time', value: fmt(st.wake), 'aria-label': 'Heure de lever' }); wake.onchange = () => { save(x => { x.wake = parseHM(wake.value); }); toast('Nouvelle heure de lever pour les prochaines journées', { icon: 'sun', type: 'morning' }); };
  const days = h('div', { class: 'daychips' }, ...[1, 2, 3, 4, 5, 6, 0].map(d => h('button', { 'aria-pressed': String(st.sportDays.includes(d)), onclick: e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', String(on)); save(x => { x.sportDays = on ? [...new Set([...x.sportDays, d])] : x.sportDays.filter(v => v !== d); }); sfx.pop(); } }, DAYS_S[d])));
  const ig1 = h('input', { class: 'input', value: st.insta1, 'aria-label': 'Compte Instagram 1' }), ig2 = h('input', { class: 'input', value: st.insta2, 'aria-label': 'Compte Instagram 2' });
  ig1.onchange = () => save(x => { x.insta1 = ig1.value.trim() || 'Compte 1'; }); ig2.onchange = () => save(x => { x.insta2 = ig2.value.trim() || 'Compte 2'; });
  root.append(I(card('Profil et rythme', 'sun',
    h('div', { class: 'field' }, h('label', {}, 'Prénom'), name),
    h('div', { class: 'field' }, h('label', {}, 'Heure de lever par défaut'), wake),
    h('div', { class: 'field' }, h('label', {}, 'Jours de sport (toujours juste après le réveil)'), days),
    h('div', { class: 'row' }, h('div', { class: 'field grow' }, h('label', {}, 'Instagram : compte 1'), ig1), h('div', { class: 'field grow' }, h('label', {}, 'compte 2'), ig2)),
    h('button', { class: 'btn soft block', 'data-t': 'project', onclick: async () => { if (await confirmBox({ title: 'Recréer les programmes à venir ?', text: 'Les journées à venir seront recalculées avec tes réglages. Les tâches ajoutées à la main sont conservées.', ok: 'Recréer' })) { regenerateFuture(); changed(); toast('Programmes à venir recréés', { icon: 'refresh' }); } }, html: `${icon('refresh')} Appliquer aux jours à venir` }))));

  // Durées réelles
  const stepRow = (label, key, min, max, step = 5) => {
    const val = h('b', {}, `${st.durations[key]} min`);
    const set = v => { v = Math.max(min, Math.min(max, v)); save(x => { x.durations[key] = v; }); st.durations[key] = v; val.textContent = `${v} min`; regen(); };
    return h('div', { class: 'setrow' }, h('div', { class: 'grow' }, h('b', {}, label)), h('div', { class: 'stepper2' }, h('button', { 'aria-label': 'Moins', onclick: () => { set(st.durations[key] - step); sfx.pop(); } }, '−'), val, h('button', { 'aria-label': 'Plus', onclick: () => { set(st.durations[key] + step); sfx.pop(); } }, '+')));
  };
  let regenT = 0; const regen = () => { clearTimeout(regenT); regenT = setTimeout(() => { regenerateFuture(); changed(); }, 600); };
  root.append(I(card('Tes durées réelles', 'clock',
    h('p', { class: 'muted', style: { fontWeight: 700, margin: 0 } }, 'Le programme utilise ces durées. Les jours à venir se recalculent tout seuls.'),
    stepRow('Bloc projets', 'projet', 15, 120), stepRow('Douche', 'douche', 5, 60), stepRow('Petit-déjeuner', 'bkf', 5, 60), stepRow('Goûter (16h)', 'gouter', 5, 30), stepRow('Dîner', 'diner', 10, 90),
    stepRow('Préparer demain', 'prep', 5, 30), stepRow('Séance de sport', 'sport', 15, 60), stepRow('Sortie dans le centre', 'sortie', 15, 180),
    toggle('Déjeuner au programme', 'Désactivé : un goûter à 16h le remplace', st.lunch, v => { save(x => { x.lunch = v; }); regen(); }),
    toggle('Rangement de la chambre le soir', 'Désactivé par défaut', st.tidy, v => { save(x => { x.tidy = v; }); regen(); }),
    h('small', { class: 'muted', style: { fontWeight: 700 } }, 'Jours de sport : séance au réveil, puis douche, puis petit-déjeuner. Jours de voyage : préparation et trajet dans l\'heure avant le train.'))));

  // Notifications
  const perm = permission();
  const permBtn = perm === 'granted' ? h('span', { class: 'okline' }, h('i', { html: icon('check', 15) }), 'Rappels autorisés') : perm === 'denied' ? h('p', { class: 'warnline' }, 'Notifications bloquées : autorise-les dans les réglages du site dans Chrome.') : !supported() ? h('p', { class: 'warnline' }, 'Notifications non disponibles ici. Installe l\'appli sur l\'écran d\'accueil.') : h('button', { class: 'btn block', onclick: async () => { const r = await askPermission(); if (r === 'granted') { toast('Rappels activés', { icon: 'bell' }); notifyNow('Ligne du jour', 'Les rappels fonctionnent.'); } changed(); }, html: `${icon('bell')} Autoriser les rappels` });
  const typeToggles = h('div', { class: 'typetoggles' }, ...TYPE_KEYS.map(k => h('button', { 'data-t': k, 'aria-pressed': String(st.notifTypes[k] !== false), onclick: e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', String(on)); save(x => { x.notifTypes[k] = on; }); scheduleReminders(); } }, h('span', { html: icon(TYPE_ICON[k], 18) }), TYPES[k].short)));
  root.append(I(card('Notifications', 'bell', permBtn,
    toggle('Un rappel par tâche', 'À l\'heure de chaque créneau', st.notif, v => { save(x => { x.notif = v; }); scheduleReminders(); }),
    toggle('Rappels parlés', 'L\'assistante annonce la tâche à voix haute quand l\'appli est ouverte', st.spoken, v => save(x => { x.spoken = v; })),
    h('div', { class: 'field' }, h('label', {}, 'Rappels par catégorie'), typeToggles),
    details('Pour des rappels fiables sur Android', h('p', {}, 'Une appli web ne peut pas garantir un rappel à la minute si Android économise la batterie ou si l\'appli est fermée depuis longtemps.'), h('ol', {}, h('li', {}, 'Installe l\'appli : menu de Chrome, puis « Ajouter à l\'écran d\'accueil ».'), h('li', {}, 'Paramètres Android, Applications, Ligne du jour (ou Chrome), Batterie : choisis « Sans restriction ».'), h('li', {}, 'Garde les notifications du site autorisées dans Chrome.'))))));

  // Assistante
  const key = h('input', { class: 'input', type: 'password', placeholder: 'Colle ta clé Gemini ici', value: st.geminiKey, autocomplete: 'off', 'aria-label': 'Clé Gemini' }); key.onchange = () => { save(x => { x.geminiKey = key.value.trim(); }); toast(key.value.trim() ? 'Clé enregistrée sur ce téléphone' : 'Clé supprimée', { icon: 'check' }); };
  const nm = h('input', { class: 'input', value: st.assistantName || 'Lia', 'aria-label': "Nom de l'assistante" }); nm.onchange = () => save(x => { x.assistantName = nm.value.trim() || 'Lia'; });
  const voiceSel = h('select', { class: 'input', 'aria-label': 'Voix' }, h('option', { value: '' }, 'Choix automatique (voix féminine)'));
  loadVoices().then(vs => { vs.forEach(v => voiceSel.append(h('option', { value: v.voiceURI, selected: st.voiceURI === v.voiceURI }, `${v.name} (${v.lang})${v.localService ? '' : ' · réseau'}`))); const b = bestVoice(); if (!vs.length) voiceSel.append(h('option', { value: '', disabled: true }, 'Aucune voix française trouvée')); }); voiceSel.onchange = () => save(x => { x.voiceURI = voiceSel.value; });
  const slider = (label, k, min, max, step) => { const out = h('output', {}, String(st[k])); const r = h('input', { type: 'range', min, max, step, value: st[k], 'aria-label': label }); r.oninput = () => { out.textContent = r.value; save(x => { x[k] = +r.value; }); }; return h('div', { class: 'field' }, h('div', { class: 'row', style: { justifyContent: 'space-between' } }, h('label', {}, label), out), r); };
  root.append(I(card('Assistante vocale', 'mic',
    h('div', { class: 'field' }, h('label', {}, 'Clé Gemini (gratuite, une seule fois)'), key, h('small', { class: 'muted', style: { fontWeight: 700 } }, 'Elle reste sur ce téléphone et n\'est envoyée qu\'à Google pour répondre.')),
    h('div', { class: 'row' }, h('a', { class: 'btn ghost sm grow', href: 'https://aistudio.google.com/apikey', target: '_blank', rel: 'noopener', html: `${icon('link')} Obtenir ma clé` }), h('button', { class: 'btn soft sm grow', 'data-t': 'project', onclick: async e => { const b = e.currentTarget; b.disabled = true; const r = await respond('Réponds uniquement : connexion réussie, en une courte phrase.'); b.disabled = false; toast(r.via === 'ai' ? 'Gemini répond bien' : (r.note || r.text), { icon: r.via === 'ai' ? 'check' : 'info', ms: 4500 }); }, html: `${icon('bolt')} Tester` })),
    h('div', { class: 'field' }, h('label', {}, "Nom de l'assistante"), nm),
    canSpeak ? [h('div', { class: 'field' }, h('label', {}, 'Voix'), voiceSel), slider('Vitesse', 'rate', .8, 1.3, .02), slider('Hauteur', 'pitch', .8, 1.5, .02), h('button', { class: 'btn soft block', 'data-t': 'social', onclick: () => speak(`Salut ${s.name}, c'est ${S().settings.assistantName || 'Lia'}. On s'organise une belle journée ?`, { force: true }), html: `${icon('speaker')} Écouter la voix` })] : h('p', { class: 'warnline' }, 'Synthèse vocale indisponible sur ce navigateur.'),
    details('Une voix plus naturelle sur Android', h('p', {}, 'La voix est gratuite et vient de ton téléphone. Pour la meilleure qualité :'), h('ol', {}, h('li', {}, 'Paramètres Android, Système, Langues, Synthèse vocale.'), h('li', {}, 'Moteur : « Synthèse vocale Google ». Installe les données vocales françaises.'), h('li', {}, 'Choisis une voix féminine de qualité haute, puis sélectionne-la ci-dessus.')), h('p', {}, 'Ça reste de la synthèse vocale gratuite : on l\'entend, mais elle est agréable.')))));

  // Corps et soins
  root.append(I(card('Corps et soins', 'sparkle',
    h('p', { class: 'muted', style: { fontWeight: 700, margin: 0 } }, profile().done ? 'Ton profil est enregistré. Les soins du matin apparaissent dans le ticket Douche.' : 'Réponds à 10 questions pour des conseils adaptés (peau, cheveux, alimentation).'),
    h('div', { class: 'row' }, h('button', { class: 'btn grow', onclick: () => openSoins(), html: `${icon('bulb')} Mes fiches` }), h('button', { class: 'btn soft grow', onclick: () => openQuiz(() => changed()) }, profile().done ? 'Refaire le quiz' : 'Faire le quiz')))));

  // Apparence
  const colors = h('div', { class: 'colorgrid' }, ...TYPE_KEYS.map(k => { const c = h('input', { type: 'color', value: st.colors[k] || TYPES[k].color, 'aria-label': 'Couleur ' + TYPES[k].label }); c.oninput = () => { save(x => { x.colors[k] = c.value; }); applyColors(); }; return h('label', { class: 'cpick', 'data-t': k }, c, h('span', {}, TYPES[k].short)); }));
  const motion = segmented([{ v: 'auto', l: 'Auto' }, { v: 'on', l: 'Complètes' }, { v: 'off', l: 'Sobres' }], st.motion, v => { save(x => { x.motion = v; }); applyMotionPrefs(); });
  root.append(I(card('Apparence et retours', 'sparkle',
    h('div', { class: 'field' }, h('label', {}, 'Couleurs des types de tâches'), colors, h('button', { class: 'btn ghost sm', style: { justifySelf: 'start' }, onclick: () => { save(x => { x.colors = {}; }); applyColors(); changed(); } }, 'Rétablir les couleurs')),
    h('div', { class: 'field' }, h('label', {}, 'Thème'), segmented([{ v: 'auto', l: 'Auto' }, { v: 'light', l: 'Clair' }, { v: 'dark', l: 'Sombre' }], st.theme || 'auto', v => { save(x => { x.theme = v; }); applyTheme(); })),
    h('div', { class: 'field' }, h('label', {}, 'Animations'), motion),
    toggle('Sons doux', 'Un petit son quand tu valides une tâche', st.sound, v => save(x => { x.sound = v; })),
    toggle('Vibrations', 'Retour tactile discret', st.haptics, v => save(x => { x.haptics = v; })))));

  // Anti-procrastination
  root.append(I(card('Anti-procrastination', 'phoneoff',
    toggle('Mode anti-scroll', 'Quand tu reviens dans l\'appli après un moment, elle te demande si tu étais sur TikTok ou Instagram', st.antiScroll, v => save(x => { x.antiScroll = v; })),
    details('Bloquer TikTok et Instagram sur Android', h('p', {}, 'Une appli web ne peut pas bloquer d\'autres applis. Utilise les outils d\'Android :'), h('ol', {}, h('li', {}, 'Paramètres, Bien-être numérique et contrôle parental.'), h('li', {}, 'Minuteurs d\'applications : mets 30 minutes par jour sur TikTok et Instagram.'), h('li', {}, 'Mode Concentration : choisis TikTok et Instagram comme applis distrayantes, puis planifie-le pendant tes blocs de montage.'), h('li', {}, 'Optionnel : écran en niveaux de gris le soir.')), h('p', {}, 'Si tu veux un vrai blocage plus tard, il faudra une version native de l\'appli.')))));

  // Objectifs
  const lastPub = h('input', { class: 'input', type: 'date', value: s.lastPublished || '' }); lastPub.onchange = () => { update(x => { x.lastPublished = lastPub.value || null; }); };
  const imp = h('textarea', { class: 'input', rows: 6, placeholder: '2026-12-06 16:09-19:14 | Paris Montparnasse → Nantes', 'aria-label': 'Planning à importer', style: { height: 'auto', fontSize: '14px' } });
  root.append(I(card('Importer mon planning de travail', 'calendar', h('small', { class: 'muted', style: { fontWeight: 700 } }, 'Colle une mission par ligne : date, heures de début et de fin, puis | et une note. Elles sont ajoutées comme « Travail ».'), imp,
    h('button', { class: 'btn block', onclick: () => { const r = importSchedule(imp.value); changed(); if (r.n) imp.value = ''; toast(r.n || r.skipped || r.errors.length ? `${r.n} mission${r.n > 1 ? 's' : ''} ajoutée${r.n > 1 ? 's' : ''}${r.skipped ? `, ${r.skipped} déjà présente${r.skipped > 1 ? 's' : ''} ou passée${r.skipped > 1 ? 's' : ''}` : ''}${r.errors.length ? `, ligne${r.errors.length > 1 ? 's' : ''} ${r.errors.join(', ')} illisible${r.errors.length > 1 ? 's' : ''}` : ''}` : 'Rien à importer', { icon: r.n ? 'check' : 'info' }); }, html: `${icon('check')} Importer` }))));
  root.append(I(card('Calendrier de l\'avent', 'sparkle', toggle('Avent Instagram (1er au 24 décembre)', 'Un post par compte chaque jour, créé la veille. Si demain tu voyages, tu les programmes la veille.', st.advent !== false, v => { save(x => { x.advent = v; }); }), h('small', { class: 'muted', style: { fontWeight: 700 } }, 'Les comptes sont ceux nommés dans « Profil et rythme » (par défaut Train et Avion).'))));
  root.append(I(card('Chaîne YouTube', 'youtube', h('div', { class: 'field' }, h('label', {}, 'Dernière vidéo publiée (avant l\'appli)'), lastPub), h('small', { class: 'muted', style: { fontWeight: 700 } }, 'Sert à te prévenir quand ça fait plus de 7 jours.'))));

  // Données
  const file = h('input', { type: 'file', accept: 'application/json', class: 'hidden', onchange: async e => { const f = e.target.files[0]; if (!f) return; try { importData(await f.text()); toast('Données restaurées', { icon: 'upload' }); applyColors(); navigate('today'); } catch (err) { toast('Fichier invalide', { icon: 'info' }); } } });
  root.append(I(card('Tes données', 'download', h('p', { class: 'muted', style: { fontWeight: 700 } }, 'Tout reste sur ce téléphone. Exporte un fichier pour changer d\'appareil ou faire une sauvegarde.'),
    h('div', { class: 'row' }, h('button', { class: 'btn ghost grow', onclick: () => { const blob = new Blob([exportData()], { type: 'application/json' }); const a = h('a', { href: URL.createObjectURL(blob), download: `ligne-du-jour-${today()}.json` }); document.body.append(a); a.click(); a.remove(); toast('Sauvegarde téléchargée', { icon: 'download' }); }, html: `${icon('download')} Exporter` }), h('button', { class: 'btn ghost grow', onclick: () => file.click(), html: `${icon('upload')} Importer` })), file,
    h('button', { class: 'btn ghost block', style: { color: 'var(--c-sport)' }, onclick: async () => { if (await confirmBox({ title: 'Tout effacer ?', text: 'Toutes tes tâches, séries, vidéos et réglages seront supprimés de ce téléphone. Exporte d\'abord une sauvegarde si besoin.', ok: 'Tout effacer', danger: true })) resetAll(); }, html: `${icon('trash')} Tout effacer` }))));
  root.append(I(h('p', { class: 'muted', style: { textAlign: 'center', fontWeight: 700, fontSize: '13px', margin: '18px 0' } }, 'Ligne du jour · données stockées uniquement sur cet appareil')));
}
