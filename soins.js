// Corps et soins : quiz de profil, fiches sourcées (peau, cheveux, alimentation, mémoire), suivi du corps
import { S, update } from './store.js';
import { h, openSheet, toast, segmented } from './ui.js';
import { icon } from './art.js';
import { today, addDays, daysBetween, pd, DAYS_S, epochDay } from './util.js';
import { sfx, buzz } from './fx.js';

export const DISCLAIMER = "Ces conseils ne remplacent pas un avis médical. En cas de doute sur ta peau, ta santé ou une douleur persistante, consulte un professionnel.";

// ---------- Contenu ----------
export const HAIR = {
  forme: {
    raides: { label: 'Raides', tips: 'Ils se regraissent vite car le sébum descend facilement. Évite les produits lourds qui les aplatissent.', produits: 'Poudre ou spray texturisant pour le volume, pâte ou cire mate pour la tenue.' },
    ondules: { label: 'Ondulés', tips: 'Les ondulations se forment mieux avec un peu d’humidité. Ne les brosse pas à sec, ça crée des frisottis.', produits: 'Crème ou mousse légère sur cheveux humides, spray au sel marin pour les vagues.' },
    boucles: { label: 'Bouclés', tips: 'Les boucles sont plus sèches car le sébum descend mal. Hydratation et douceur sont la priorité.', produits: 'Crème coiffante ou gel sans alcool sur cheveux humides, après-shampoing sans rinçage.' },
    crepus: { label: 'Crépus', tips: 'Les cheveux très frisés sont fragiles et secs : beaucoup d’hydratation, peu de manipulation.', produits: 'Crème riche ou beurre léger, produit hydratant sans rinçage, huile légère pour sceller.' },
  },
  cuir: {
    gras: { label: 'Gras', lavage: 2, conseil: 'Lavage un jour sur deux : laver souvent un cuir chevelu gras ne l’aggrave pas si le shampoing reste doux.' },
    normal: { label: 'Normal', lavage: 3, conseil: 'Lavage tous les deux à trois jours selon la sensation.' },
    sec: { label: 'Sec', lavage: 3, conseil: 'Deux à trois lavages par semaine avec un shampoing doux, eau tiède plutôt que chaude.' },
    pellicules: { label: 'Pellicules', lavage: 2, conseil: 'Shampoing antipelliculaire en pharmacie (par exemple kétoconazole ou pyrithione de zinc), laissé 3 minutes avant rinçage. Si ça persiste après un mois, avis médical.' },
  },
  longueur: {
    tc: { label: 'Très courts', style: 'Pâte ou cire mate, une noisette réchauffée entre les paumes, répartie à contre-sens puis lissée dans le sens de la coiffure.' },
    c: { label: 'Courts', style: 'Sur cheveux humides, un peu de crème ou de pâte. Sèche en tirant avec les doigts dans la direction voulue, puis fixe avec la pâte.' },
    mi: { label: 'Mi-longs', style: 'Sur cheveux humides, crème légère ou spray au sel marin. Sèche en donnant du mouvement avec les doigts. Évite le gel qui fige.' },
    l: { label: 'Longs', style: 'Démêle de bas en haut avec un peigne à grosses dents, sur cheveux humides avec un après-shampoing. Un peu de sérum sur les pointes.' },
  },
};
export const SOURCES = {
  peau: [
    ['American Academy of Dermatology, prise en charge de l’acné (2024)', 'Nettoyage doux, actifs topiques, hydratation, protection solaire, avis médical pour les formes persistantes.'],
    ['American Academy of Dermatology, photoprotection', 'Crème solaire à large spectre, indice 30 ou plus.'],
  ],
  cheveux: [['American Academy of Dermatology, soin des cheveux', 'Fréquence de lavage selon le cuir chevelu, shampoing doux, limiter la chaleur.']],
  sommeil: [
    ['Watson et al., AASM et SRS (2015)', 'Les adultes devraient dormir 7 heures ou plus par nuit.'],
    ['Chang et al., PNAS (2015)', 'Les écrans lumineux le soir retardent l’endormissement et réduisent la qualité du sommeil.'],
  ],
  alim: [
    ['OMS, sucres libres (2015)', 'Moins de 10 % de l’énergie, idéalement moins de 5 %.'],
    ['Jäger et al., ISSN (2017)', 'Entre 1,4 et 2,0 g de protéines par kg et par jour pour soutenir le muscle.'],
    ['EFSA (2010)', 'Environ 2,5 L d’eau par jour au total pour un homme adulte, aliments compris.'],
    ['Santé publique France, PNNS', 'Au moins cinq fruits et légumes par jour.'],
  ],
  memoire: [
    ['Cepeda et al., Psychological Bulletin (2006)', 'Espacer les révisions améliore la mémorisation à long terme.'],
    ['Roediger et Karpicke, Psychological Science (2006)', 'Se tester retient mieux que relire.'],
    ['Dresler et al., Neuron (2017)', 'La méthode des lieux améliore la mémoire chez des adultes sans entraînement.'],
  ],
};
export const PEAU_PRODUITS = [
  { etape: 'Nettoyant doux, à rincer', exemples: 'CeraVe gel moussant, La Roche-Posay Effaclar gel moussant, Bioderma Sébium gel moussant' },
  { etape: 'Actif ciblé, gel incolore', exemples: 'The Ordinary Niacinamide 10 % + Zinc 1 %, La Roche-Posay Effaclar Duo+M' },
  { etape: 'Hydratant léger non gras', exemples: 'Avène Cleanance Hydra, CeraVe lait hydratant, La Roche-Posay Toleriane' },
  { etape: 'Crème solaire fluide, sans fini blanc', exemples: 'La Roche-Posay Anthelios UVMune 400 fluide, Bioderma Photoderm' },
];
export const PEAU_NOTE = 'Ce sont des exemples de gammes courantes en pharmacie, pas une liste testée par l’appli. Demande conseil à un pharmacien selon ta peau.';
export const SUCRE_COURT = ['Ajoute des protéines (œuf, fromage blanc)', 'Moitié moins de sucré', 'Pain complet ou flocons d’avoine + fruit', 'Salé ou protéiné 5 jours sur 7'];
export const MEMOIRE_LIEUX = [
  'Choisis un trajet que tu connais par cœur, par exemple de ta porte d’entrée à ta chambre.',
  'Repère 6 à 10 endroits fixes sur ce trajet (porte, miroir, canapé, frigo…).',
  'Transforme chaque élément à retenir en image bizarre ou exagérée et pose-la sur un endroit.',
  'Pour rappeler la liste, refais le trajet dans ta tête et regarde chaque image.',
];
export const MEMOIRE_JEUX = [
  'Retiens 5 mots, cache-les, puis écris-les de mémoire (rappel actif).',
  'Relis ce que tu as appris hier avant d’apprendre du neuf (révision espacée).',
  'Mémorise la liste de courses de ta mère par la méthode des lieux.',
  'Concentration : 10 minutes sans téléphone, une seule tâche.',
];
export const SUCRE_SEMAINES = [
  'Ajoute une source de protéines à ton petit-déjeuner (œuf, fromage blanc, yaourt nature, fromage) avant le sucré.',
  'Réduis de moitié la part sucrée du petit-déjeuner (une gaufre au lieu de deux, par exemple).',
  'Remplace le sucré du matin par du pain complet ou des flocons d’avoine avec un fruit, selon la maison.',
  'Garde un petit-déjeuner salé ou protéiné au moins 5 jours sur 7.',
];

// ---------- Quiz de profil (10 questions) ----------
export const QUIZ = [
  { id: 'peauType', q: 'Comment est ta peau du visage en fin de journée ?', opts: [['grasse', 'Brillante partout'], ['mixte', 'Brillante au front et au nez'], ['normale', 'Confortable'], ['seche', 'Qui tire ou sèche'], ['nsp', 'Je ne sais pas']] },
  { id: 'peauSoucis', q: 'Tes soucis de peau ? (plusieurs choix possibles)', multi: true, opts: [['boutons', 'Boutons'], ['texture', 'Texture irrégulière'], ['rougeurs', 'Rougeurs'], ['points', 'Points noirs'], ['cernes', 'Cernes'], ['aucun', 'Aucun en particulier']] },
  { id: 'objectifs', q: 'Tes priorités ? (plusieurs choix possibles)', multi: true, opts: [['peau', 'Peau'], ['cheveux', 'Cheveux'], ['alim', 'Alimentation'], ['sommeil', 'Sommeil'], ['memoire', 'Mémoire'], ['concentration', 'Concentration']] },
  { id: 'cheveuxForme', q: 'Tes cheveux sont plutôt…', opts: [['raides', 'Raides'], ['ondules', 'Ondulés'], ['boucles', 'Bouclés'], ['crepus', 'Crépus']] },
  { id: 'cuir', q: 'Ton cuir chevelu ?', opts: [['gras', 'Gras vite'], ['normal', 'Normal'], ['sec', 'Sec ou qui tire'], ['pellicules', 'Avec des pellicules']] },
  { id: 'cheveuxLong', q: 'La longueur de tes cheveux ?', opts: [['tc', 'Très courts'], ['c', 'Courts'], ['mi', 'Mi-longs'], ['l', 'Longs']] },
  { id: 'petitdej', q: 'Ton petit-déjeuner habituel ?', opts: [['sucre', 'Plutôt sucré'], ['mixte', 'Sucré et salé'], ['sale', 'Salé ou protéiné'], ['rien', 'Rien']] },
  { id: 'eau', q: 'Combien d’eau bois-tu par jour ?', opts: [['e0', 'Moins d’un demi-litre'], ['e1', '0,5 à 1 litre'], ['e2', '1 à 1,5 litre'], ['e3', 'Plus de 1,5 litre']] },
  { id: 'sucre', q: 'Produits sucrés hors repas ?', opts: [['rare', 'Rarement'], ['parfois', 'Quelques fois par semaine'], ['jour', 'Tous les jours'], ['plusieurs', 'Plusieurs fois par jour']] },
  { id: 'activites', q: 'Tes activités physiques ? (plusieurs choix possibles)', multi: true, opts: [['danse', 'Danse'], ['skate', 'Skate'], ['velo', 'Vélo'], ['marche', 'Marche'], ['sport', 'Sport à la maison'], ['aucune', 'Aucune']] },
  { id: 'ecran', q: 'Téléphone au lit avant de dormir ?', opts: [['s0', 'Pas du tout'], ['s30', 'Moins de 30 minutes'], ['s60', '30 à 60 minutes'], ['s90', 'Plus d’une heure']] },
  { id: 'concentration', q: 'Combien de temps tiens-tu concentré sans regarder ton téléphone ?', opts: [['c10', 'Moins de 10 minutes'], ['c25', '10 à 25 minutes'], ['c45', '25 à 45 minutes'], ['c60', 'Plus de 45 minutes']] },
];
export const profile = () => S().profile || {};

const asArr = v => Array.isArray(v) ? v : v ? [v] : [];
export function openQuiz(done) {
  const ans = { ...profile() }; let i = 0;
  openSheet({
    title: 'Mon profil', cls: 'full', onClose: () => done && done(),
    build: (inner, api) => {
      const body = h('div', { class: 'quizbody' }); inner.append(body);
      const finish = () => { update(st => { st.profile = { ...st.profile, ...ans, done: true }; }); toast('Profil enregistré', { icon: 'check' }); };
      const draw = () => {
        if (i >= QUIZ.length) return photoStep();
        const q = QUIZ[i]; body.innerHTML = '';
        body.append(h('div', { class: 'qprog' }, h('i', { style: { width: ((i + 1) / (QUIZ.length + 1) * 100) + '%' } })), h('small', { class: 'muted' }, `Question ${i + 1} sur ${QUIZ.length}`), h('h2', { style: { margin: '6px 0 14px' } }, q.q));
        const next = () => { i++; draw(); };
        if (q.multi) {
          const sel = new Set(asArr(ans[q.id]));
          const btns = q.opts.map(([v, l]) => { const b = h('button', { class: 'qopt' + (sel.has(v) ? ' on' : ''), 'aria-pressed': String(sel.has(v)), onclick: () => { sel.has(v) ? sel.delete(v) : sel.add(v); b.classList.toggle('on', sel.has(v)); b.setAttribute('aria-pressed', String(sel.has(v))); sfx.pop(); buzz(8); } }, l); return b; });
          body.append(...btns, h('button', { class: 'btn block', onclick: () => { ans[q.id] = [...sel]; next(); } }, 'Continuer'));
        } else q.opts.forEach(([v, l]) => body.append(h('button', { class: 'qopt' + (ans[q.id] === v ? ' on' : ''), onclick: () => { ans[q.id] = v; sfx.pop(); buzz(8); next(); } }, l)));
        body.append(h('button', { class: 'btn ghost sm', onclick: () => { if (i > 0) { i--; draw(); } else api.close(); } }, i > 0 ? 'Question précédente' : 'Fermer'));
      };
      const photoStep = () => {
        body.innerHTML = '';
        const out = h('div', { class: 'photores' });
        const file = h('input', { type: 'file', accept: 'image/*', class: 'hidden', onchange: async e => { const f = e.target.files[0]; if (!f) return; await runAnalysis(f, out, ans, () => { }); } });
        body.append(h('div', { class: 'qprog' }, h('i', { style: { width: '100%' } })), h('h2', { style: { margin: '6px 0 8px' } }, 'Une photo pour affiner ? (facultatif)'),
          h('p', { class: 'muted' }, 'Visage de face en lumière du jour, ou cheveux. La photo est envoyée à Google (Gemini) pour analyse, l’appli ne la conserve pas. Le résultat est indicatif, pas un diagnostic.'),
          h('button', { class: 'btn block', onclick: () => file.click(), html: `${icon('camera')} Prendre ou choisir une photo` }), file, out,
          h('button', { class: 'btn soft block', onclick: () => { finish(); api.close(); } }, 'Terminer'));
      };
      draw();
    },
  });
}

// ---------- Analyse de photo (Gemini, vision) ----------
async function toJpeg(file) {
  const bmp = await createImageBitmap(file); const k = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .85).split(',')[1];
}
export async function analysePhoto(file) {
  const st = S().settings; const key = st.geminiKey; if (!key) throw { code: 'nokey' };
  const data = await toJpeg(file);
  const prompt = `Tu aides un homme de 22 ans à comprendre sa peau et ses cheveux d'après une photo. Réponds en JSON strict, en français, sans markdown : {"lisible":true|false,"peauType":"grasse|mixte|normale|seche|nsp","peauSoucis":["boutons|texture|rougeurs|points|cernes"],"cheveuxForme":"raides|ondules|boucles|crepus|nsp","cheveuxLong":"tc|c|mi|l|nsp","resume":"3 à 5 phrases : ce qui est visible, puis des gestes simples et discrets le matin seulement (nettoyant doux, hydratant léger, crème solaire, rien la nuit)","limites":"une phrase : une photo ne remplace pas un avis de pharmacien ou de dermatologue"}. Ne pose aucun diagnostic médical, ne cite pas de marque, si la photo est floue, sombre ou sans visage ni cheveux mets lisible à false et dis-le dans resume.`;
  for (const m of [st.model || 'gemini-flash-latest', 'gemini-2.5-flash']) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }, { inline_data: { mime_type: 'image/jpeg', data } }] }], generationConfig: { temperature: .3, maxOutputTokens: 700, responseMimeType: 'application/json' } }) });
    if (res.status === 404) continue; if (!res.ok) throw { code: res.status === 429 ? 'limit' : res.status === 400 || res.status === 403 ? 'badkey' : 'net' };
    const j = await res.json(); const t = j.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '{}';
    return JSON.parse(t.replace(/^```json|```$/g, ''));
  }
  throw { code: 'net' };
}
export async function runAnalysis(file, out, ans, onApply) {
  out.innerHTML = ''; out.append(h('p', { class: 'muted' }, 'Analyse en cours…'));
  try {
    const r = await analysePhoto(file); out.innerHTML = '';
    if (!r.lisible) { out.append(h('p', {}, r.resume || 'Photo inutilisable. Reprends-la de face, en lumière du jour.')); return; }
    out.append(h('section', { class: 'card' }, h('h3', {}, 'Ce que l’analyse observe'), h('p', {}, r.resume), h('small', { class: 'muted' }, (r.limites || '') + ' ' + DISCLAIMER),
      h('button', { class: 'btn soft block', onclick: () => { const a = { ...ans }; if (r.peauType && r.peauType !== 'nsp') a.peauType = r.peauType; if (r.peauSoucis && r.peauSoucis.length) a.peauSoucis = r.peauSoucis; if (r.cheveuxForme && r.cheveuxForme !== 'nsp') a.cheveuxForme = r.cheveuxForme; if (r.cheveuxLong && r.cheveuxLong !== 'nsp') a.cheveuxLong = r.cheveuxLong; Object.assign(ans, a); update(st => { st.profile = { ...st.profile, ...a, analyse: r.resume, analyseLe: today() }; }); toast('Profil mis à jour avec l’analyse', { icon: 'check' }); onApply && onApply(); } }, 'Appliquer à mon profil')));
  } catch (e) {
    out.innerHTML = ''; out.append(h('p', { class: 'warnline' }, e.code === 'nokey' ? 'Il faut ta clé Gemini gratuite (Réglages, Assistante vocale) pour analyser une photo.' : e.code === 'limit' ? 'Limite gratuite du jour atteinte, réessaie demain.' : e.code === 'badkey' ? 'Clé Gemini invalide ou photo refusée.' : 'Analyse impossible pour le moment (réseau ?).'));
  }
}

// ---------- Aides pour le moteur et Lia ----------
export const hairWashToday = date => { const c = HAIR.cuir[profile().cuir]; return !c || epochDay(date) % c.lavage === 0; };
export function sugarNote(date) {
  const p = profile(); if (p.petitdej === 'sale') return null;
  const wk = Math.max(0, Math.min(3, Math.floor(daysBetween(S().createdAt, date) / 7)));
  return `Défi sucre ${wk + 1}/4 : ${SUCRE_COURT[wk]} + un verre d'eau`;
}
export function adviceContext() {
  const p = profile(); const hc = HAIR.cuir[p.cuir]; const hf = HAIR.forme[p.cheveuxForme]; const hl = HAIR.longueur[p.cheveuxLong];
  const prof = p.done ? `Profil : peau ${p.peauType}, souci ${p.peauSoucis}, cheveux ${p.cheveuxForme} ${p.cheveuxLong}, cuir chevelu ${p.cuir}, petit-déjeuner ${p.petitdej}, eau ${p.eau}, sucre ${p.sucre}, écran au lit ${p.ecran}.` : 'Profil non rempli : propose-lui de le remplir dans Réglages, Corps et soins.';
  const b = S().body || {}; const last = k => { const a = (b[k] || []); return a.length ? a[a.length - 1].v : null; };
  return `${prof} ${p.analyse ? 'Dernière analyse photo : ' + p.analyse + ' ' : ''}Mesures : poids ${last('poids') ?? 'inconnu'} kg, tour de taille ${last('taille') ?? 'inconnu'} cm. FICHES SOURCÉES (tes seules bases pour conseiller) : PEAU (AAD) : nettoyant doux le matin, un actif incolore ciblé, hydratant léger, crème solaire fluide indice 30 ou plus ; rien le soir ni de masque visible ; exemples de gammes de pharmacie : ${PEAU_PRODUITS.map(x => x.exemples).join(' ; ')} ; toujours conseiller de demander à un pharmacien ; avis médical si les boutons persistent. CHEVEUX : ${hf ? hf.tips + ' Produits : ' + hf.produits : 'forme inconnue'} ${hc ? hc.conseil : ''} ${hl ? hl.style : ''}. SOMMEIL : 7 heures ou plus, écrans lumineux le soir retardent l'endormissement (AASM 2015, PNAS 2015). ALIMENTATION : sucres libres sous 10 % de l'énergie (OMS), protéines 1,4 à 2 g par kg pour le muscle (ISSN), 2,5 L d'eau au total (EFSA), 5 fruits et légumes (PNNS), défi petit-déjeuner en 4 semaines : ${SUCRE_SEMAINES.join(' / ')}. MÉMOIRE : révisions espacées, rappel actif, méthode des lieux. Si une question sort de ces fiches, dis que tu n'es pas sûre et renvoie vers un pharmacien ou un médecin.`;
}

// ---------- Fiches (feuille Corps et soins) ----------
const sec = (title, ...kids) => h('section', { class: 'card' }, h('h3', {}, title), ...kids);
const src = k => h('details', { class: 'guide' }, h('summary', {}, 'Sources'), h('div', {}, h('ul', {}, ...SOURCES[k].map(([a, b]) => h('li', {}, h('b', {}, a + ' : '), b)))));
export function openSoins(tab = 'peau') {
  openSheet({
    title: 'Corps et soins', cls: 'full',
    build: (inner, api) => {
      const body = h('div', { class: 'soinsbody' });
      const render = t => {
        body.innerHTML = ''; const p = profile();
        if (!p.done) body.append(h('button', { class: 'btn block', onclick: () => { api.close(); setTimeout(() => openQuiz(), 300); } }, 'Faire mon profil (10 questions)'));
        if (t === 'peau') body.append(sec('Routine du matin, discrète', h('p', { class: 'muted' }, 'Rien le soir, rien de visible : tout se fait pendant la douche ou juste après, avec des produits incolores.'),
          h('ol', {}, ...PEAU_PRODUITS.map(x => h('li', {}, h('b', {}, x.etape), h('br'), x.exemples))), h('small', { class: 'muted' }, PEAU_NOTE), src('peau')));
        if (t === 'cheveux') { const hf = HAIR.forme[p.cheveuxForme], hc = HAIR.cuir[p.cuir], hl = HAIR.longueur[p.cheveuxLong];
          body.append(hf || hc || hl ? sec('Tes cheveux', hf ? h('p', {}, h('b', {}, hf.label + ' : '), hf.tips) : null, hf ? h('p', {}, h('b', {}, 'Produits : '), hf.produits) : null, hc ? h('p', {}, h('b', {}, 'Lavage : '), hc.conseil) : null, hl ? h('p', {}, h('b', {}, 'Coiffage : '), hl.style) : null, src('cheveux')) : sec('Tes cheveux', h('p', {}, 'Réponds au profil pour des conseils adaptés.'))); }
        if (t === 'alim') body.append(sec('Défi petit-déjeuner, 4 semaines', h('ol', {}, ...SUCRE_SEMAINES.map(x => h('li', {}, x)))), sec('Repères', h('ul', {}, h('li', {}, 'Eau : environ 2,5 L par jour, aliments compris.'), h('li', {}, 'Protéines : 1,4 à 2 g par kg pour soutenir le muscle.'), h('li', {}, 'Cinq fruits et légumes par jour.'), h('li', {}, 'Goûter : un fruit ou des amandes plutôt qu’un produit sucré.')), src('alim')), sec('Sommeil', h('p', {}, '7 heures ou plus. Téléphone posé avant le coucher : la lumière retarde l’endormissement.'), src('sommeil')));
        if (t === 'memoire') body.append(sec('Jeux de mémoire', h('ul', {}, ...MEMOIRE_JEUX.map(x => h('li', {}, x)))), sec('Méthode des lieux', h('ol', {}, ...MEMOIRE_LIEUX.map(x => h('li', {}, x))), src('memoire')));
        body.append(h('p', { class: 'muted', style: { fontSize: '12px', fontWeight: 700 } }, DISCLAIMER), h('button', { class: 'btn ghost sm', onclick: () => { api.close(); setTimeout(() => openQuiz(), 300); } }, 'Refaire mon profil'));
      };
      inner.append(segmented([{ v: 'peau', l: 'Peau' }, { v: 'cheveux', l: 'Cheveux' }, { v: 'alim', l: 'Alim.' }, { v: 'memoire', l: 'Mémoire' }], tab, render), body);
      render(tab);
    },
  });
}

// ---------- Suivi du corps (photos, poids, tour de taille, eau) ----------
const idb = () => new Promise((res, rej) => { const r = indexedDB.open('ldj-corps', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const tx = async (mode, fn) => { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('photos', mode); const rq = fn(t.objectStore('photos')); t.oncomplete = () => res(rq && rq.result); t.onerror = () => rej(t.error); }); };
const addPhoto = rec => tx('readwrite', s => s.put(rec)); const listPhotos = () => tx('readonly', s => s.getAll()); const delPhoto = id => tx('readwrite', s => s.delete(id));
const body = () => { const b = S().body || (S().body = { poids: [], taille: [], water: {} }); return b; };
export const logMeasure = (k, v) => { const val = +String(v).replace(',', '.'); if (!isFinite(val) || val <= 0) return false; update(st => { st.body = st.body || { poids: [], taille: [], water: {} }; st.body[k] = (st.body[k] || []).filter(e => e.d !== today()); st.body[k].push({ d: today(), v: val }); st.body[k].sort((a, b) => a.d < b.d ? -1 : 1); }); return true; };
export const addWater = n => update(st => { st.body = st.body || { poids: [], taille: [], water: {} }; st.body.water = st.body.water || {}; st.body.water[today()] = Math.max(0, (st.body.water[today()] || 0) + n); });

export function renderCorps(root) {
  const b = body(); const water = (b.water || {})[today()] || 0;
  root.append(h('section', { class: 'card' }, h('h3', {}, 'Eau aujourd’hui'), h('div', { class: 'row', style: { alignItems: 'center', justifyContent: 'space-between' } },
    h('b', { style: { fontSize: '28px' } }, `${water} / 8 verres`), h('div', { class: 'row' }, h('button', { class: 'iconbtn', 'aria-label': 'Un verre en moins', title: '−1', onclick: () => { addWater(-1); sfx.pop(); }, html: icon('left') }), h('button', { class: 'btn soft', onclick: () => { addWater(1); sfx.pop(); buzz(10); } }, '+ 1 verre'))),
    h('div', { class: 'cbar', style: { marginTop: '10px' } }, h('i', { style: { transform: `scaleX(${Math.min(1, water / 8)})` } }))));
  const mrow = (k, label, unit) => { const a = b[k] || []; const inp = h('input', { class: 'input', inputmode: 'decimal', placeholder: unit, 'aria-label': label, style: { maxWidth: '110px' } });
    const chart = a.length >= 2 ? (() => { const vs = a.slice(-12); const mn = Math.min(...vs.map(x => x.v)), mx = Math.max(...vs.map(x => x.v)), rg = (mx - mn) || 1; const pts = vs.map((x, i) => `${10 + i * (300 / (vs.length - 1))},${60 - (x.v - mn) / rg * 46}`).join(' '); return h('svg', { viewBox: '0 0 320 70', class: 'sleepchart', role: 'img', 'aria-label': `Courbe : ${label}` }, h('polyline', { points: pts, fill: 'none', stroke: 'var(--c-sport)', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })); })() : null;
    return h('section', { class: 'card' }, h('h3', {}, label), h('div', { class: 'row', style: { alignItems: 'center' } }, h('b', { style: { fontSize: '26px' } }, a.length ? `${a[a.length - 1].v} ${unit}` : '–'), h('span', { class: 'grow' }), inp, h('button', { class: 'btn soft', onclick: () => { if (logMeasure(k, inp.value)) { toast('Mesure notée', { icon: 'check' }); document.dispatchEvent(new CustomEvent('navigate', { detail: { tab: 'stats', sub: 'corps' } })); } else toast('Entre un nombre', { icon: 'info' }); } }, 'Noter')), chart); };
  root.append(mrow('poids', 'Poids', 'kg'), mrow('taille', 'Tour de taille', 'cm'));
  const grid = h('div', { class: 'photogrid' });
  const file = h('input', { type: 'file', accept: 'image/*', class: 'hidden', onchange: async e => { const f = e.target.files[0]; if (!f) return; await addPhoto({ id: Date.now() + '', date: today(), blob: f }); toast('Photo enregistrée sur ce téléphone', { icon: 'camera' }); load(); } });
  const load = async () => { grid.innerHTML = ''; let ph = []; try { ph = (await listPhotos()) || []; } catch { } ph.sort((x, y) => x.date < y.date ? 1 : -1).forEach(p => { const url = URL.createObjectURL(p.blob); grid.append(h('figure', {}, h('img', { src: url, alt: 'Photo du ' + p.date }), h('figcaption', {}, p.date), h('button', { class: 'iconbtn', 'aria-label': 'Supprimer la photo', onclick: async () => { await delPhoto(p.id); load(); }, html: icon('trash') }))); }); if (!ph.length) grid.append(h('p', { class: 'muted' }, 'Aucune photo. Une photo toutes les deux semaines, même lumière, suffit.')); };
  const ares = h('div', { class: 'photores' }); const afile = h('input', { type: 'file', accept: 'image/*', class: 'hidden', onchange: e => { const f = e.target.files[0]; if (f) runAnalysis(f, ares, profile(), () => { }); } });
  root.append(h('section', { class: 'card' }, h('h3', {}, 'Analyser une photo'), h('p', { class: 'muted' }, 'Envoyée à Google (Gemini) le temps de l’analyse, non conservée par l’appli. Indicatif, pas un diagnostic.'), h('button', { class: 'btn soft block', onclick: () => afile.click(), html: `${icon('camera')} Analyser une photo` }), afile, ares));
  root.append(h('section', { class: 'card' }, h('h3', {}, 'Photos de suivi'), h('p', { class: 'muted' }, 'Elles restent sur ce téléphone, jamais envoyées.'), h('button', { class: 'btn block', onclick: () => file.click(), html: `${icon('camera')} Ajouter une photo` }), file, grid));
  load();
}
