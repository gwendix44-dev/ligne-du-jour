// Données de référence : types de tâches, exercices, séances, défis, badges, niveaux
export const TYPES = {
  morning: { label: 'Lever & routine', short: 'Routine', color: '#FFC21A' },
  work: { label: 'Travail & mission', short: 'Travail', color: '#B07A3B' },
  meal: { label: 'Repas', short: 'Repas', color: '#43C85B' },
  sport: { label: 'Sport', short: 'Sport', color: '#FF6B5B' },
  edit: { label: 'Montage vidéo', short: 'Montage', color: '#8B5CF6' },
  social: { label: 'Publications', short: 'Posts', color: '#FF4FA3' },
  project: { label: 'Projets', short: 'Projets', color: '#2F7BFF' },
  walk: { label: 'Sortie, marche', short: 'Sortie', color: '#10C2A6' },
  tidy: { label: 'Rangement', short: 'Rangement', color: '#FF9029' },
  chill: { label: 'Film & détente', short: 'Détente', color: '#5B5FE6' },
  night: { label: 'Soirée & coucher', short: 'Soirée', color: '#6DBBF0' },
  travel: { label: 'Voyage & train', short: 'Voyage', color: '#18B8E8' },
  busy: { label: 'Rendez-vous & occupé', short: 'Rdv', color: '#7A8BA8' },
};
export const TYPE_KEYS = Object.keys(TYPES);
export const DEFAULT_DUR = { morning: 20, meal: 45, sport: 30, edit: 90, social: 15, project: 45, walk: 30, tidy: 20, chill: 60, night: 30, travel: 60, busy: 60, work: 240 };
export const DAY_TYPES = {
  free: { label: 'Journée libre', desc: 'Programme complet : routine, sport, montage, sortie', icon: 'sun', t: 'morning' },
  busy: { label: 'Journée occupée', desc: "Seulement l'essentiel : repas, mini-routine, coucher", icon: 'bolt', t: 'tidy' },
  trip: { label: 'Voyage', desc: 'Plusieurs jours, programme vide', icon: 'train', t: 'travel', hidden: true },
  travel: { label: 'Journée voyage', desc: 'Calé sur tes horaires de train', icon: 'train', t: 'travel' },
};

// Rythme YouTube : une vidéo par semaine, publiée le samedi (planning à rebours)
export const WEEK_EDIT = {
  1: { title: 'Trier les rushs', dur: 150, note: 'Choisis les meilleurs plans, supprime le reste' },
  2: { title: 'Montage vidéo (1/3)', dur: 180, note: 'Dérushage et structure de la vidéo' },
  3: { title: 'Montage vidéo (2/3)', dur: 180, note: 'Le gros du montage, musique et rythme' },
  4: { title: 'Montage : finitions + export', dur: 180, note: 'Étalonnage, son, export final' },
  5: { title: 'Titre, miniature, description', dur: 90, note: 'Un titre clair, une miniature lisible' },
  6: { title: 'Publier la vidéo YouTube', dur: 30, note: 'Programme la sortie et réponds aux premiers commentaires' },
  0: { title: 'Idées & plan de la semaine vidéo', dur: 60, note: 'Choisis le sujet de la prochaine vidéo' },
};

// Exercices au poids du corps (chambre, sans matériel)
export const EXERCISES = {
  pompes: { name: 'Pompes', muscles: 'Pectoraux, épaules, triceps', kind: 'push', tip: 'Corps gainé, coudes à 45°, descends poitrine près du sol.' },
  pike: { name: 'Pompes pike', muscles: 'Épaules', kind: 'push', tip: 'Hanches hautes en V inversé, la tête descend entre les mains.' },
  dips: { name: 'Dips sur chaise', muscles: 'Triceps, épaules', kind: 'push', tip: 'Dos proche de la chaise, descends à 90° sans monter les épaules.' },
  diamant: { name: 'Pompes diamant', muscles: 'Triceps', kind: 'push', tip: 'Mains rapprochées sous la poitrine, coudes serrés.' },
  gainage: { name: 'Gainage (planche)', muscles: 'Abdos, dos, épaules', kind: 'plank', tip: 'Ligne droite tête-talons, ventre serré, respire.' },
  gainlat: { name: 'Gainage latéral', muscles: 'Obliques', kind: 'plank', tip: 'Coude sous l\'épaule, hanche haute. Change de côté à mi-temps.' },
  releves: { name: 'Relevés de jambes', muscles: 'Bas des abdos', kind: 'core', tip: 'Dos plaqué au sol, descends lentement sans cambrer.' },
  crunch: { name: 'Crunchs lents', muscles: 'Abdos', kind: 'core', tip: 'Expire en montant, garde la nuque relâchée.' },
  bicycle: { name: 'Crunchs vélo', muscles: 'Abdos, obliques', kind: 'core', tip: 'Coude vers le genou opposé, rythme régulier.' },
  mountain: { name: 'Mountain climbers', muscles: 'Abdos, cardio', kind: 'plank', tip: 'Position de pompe, genoux vers la poitrine, vite mais propre.' },
  burpees: { name: 'Burpees', muscles: 'Tout le corps, cardio', kind: 'jump', tip: 'Enchaîne sans te précipiter, atterris en douceur.' },
  squat: { name: 'Squats sautés', muscles: 'Jambes, cardio', kind: 'jump', tip: 'Descends cuisses parallèles, saute et amortis.' },
  jacks: { name: 'Jumping jacks', muscles: 'Échauffement, cardio', kind: 'jump', tip: 'Bras et jambes en rythme, respiration calme.' },
  shoulder: { name: 'Rotations d\'épaules', muscles: 'Échauffement', kind: 'jump', tip: 'Grands cercles lents, vers l\'avant puis vers l\'arrière.' },
  etire: { name: 'Étirements', muscles: 'Récupération', kind: 'core', tip: 'Épaules, pectoraux, dos. Respire profondément.' },
};
// Une séance = échauffement + circuits ; steps générés par buildWorkout()
export const WORKOUTS = {
  A: { name: 'Épaules & bras', focus: 'Épaules, triceps, pectoraux', circuit: ['pike', 'pompes', 'dips', 'diamant'], rounds: 3, work: 40, rest: 20 },
  B: { name: 'Abdos & gainage', focus: 'Abdos, obliques, gainage', circuit: ['releves', 'bicycle', 'gainage', 'gainlat', 'crunch'], rounds: 3, work: 40, rest: 20 },
  C: { name: 'Brûle-graisse', focus: 'Cardio et tout le corps', circuit: ['burpees', 'mountain', 'squat', 'pompes', 'jacks'], rounds: 3, work: 40, rest: 20 },
  D: { name: 'Haut du corps + abdos', focus: 'Épaules, bras, abdos', circuit: ['pompes', 'pike', 'gainage', 'bicycle', 'dips'], rounds: 3, work: 40, rest: 20 },
};
export const WORKOUT_ORDER = ['A', 'B', 'C', 'D'];

export function buildWorkout(id) {
  const w = WORKOUTS[id]; const steps = [];
  steps.push({ ex: 'jacks', secs: 60, kind: 'work', label: 'Échauffement' });
  steps.push({ ex: 'shoulder', secs: 45, kind: 'work', label: 'Échauffement' });
  for (let r = 1; r <= w.rounds; r++) {
    w.circuit.forEach((ex, i) => {
      steps.push({ ex, secs: w.work, kind: 'work', label: `Tour ${r}/${w.rounds}` });
      const last = r === w.rounds && i === w.circuit.length - 1;
      if (!last) steps.push({ ex, secs: w.rest, kind: 'rest', label: i === w.circuit.length - 1 ? 'Repos entre les tours' : 'Repos', next: i === w.circuit.length - 1 ? w.circuit[0] : w.circuit[i + 1] });
    });
  }
  steps.push({ ex: 'etire', secs: 90, kind: 'work', label: 'Retour au calme' });
  return steps;
}

// Défis surprise (5 minutes)
export const CHALLENGES = [
  { t: '10 pompes, maintenant', d: 'Une série, sans te presser. Compte à voix haute.', type: 'sport' },
  { t: 'Range ton bureau', d: 'Cinq minutes chrono : surface dégagée, câbles rangés.', type: 'tidy' },
  { t: 'Marche 10 minutes', d: 'Sors, fais le tour du pâté de maisons, sans écouter de vidéos.', type: 'walk' },
  { t: 'Trie 20 photos de train', d: 'Garde les 5 meilleures, supprime les doublons.', type: 'edit' },
  { t: '30 secondes de gainage', d: 'Une planche bien droite, puis une deuxième si ça va.', type: 'sport' },
  { t: 'Écris 3 idées de vidéos', d: 'Peu importe la qualité, tu tries après.', type: 'project' },
  { t: 'Bois un grand verre d\'eau', d: 'Et ouvre la fenêtre cinq minutes.', type: 'morning' },
  { t: 'Appelle quelqu\'un', d: 'Un proche que tu n\'as pas eu depuis longtemps.', type: 'social' },
  { t: '10 mots d\'anglais', d: 'Apprends 10 mots utiles pour le TOEIC et utilise-les dans une phrase.', type: 'project' },
  { t: 'Prépare ta tenue de demain', d: 'Un geste de moins à faire demain matin.', type: 'tidy' },
  { t: 'Étire-toi 5 minutes', d: 'Épaules, dos, nuque, jambes.', type: 'sport' },
  { t: 'Écris un titre de vidéo', d: 'Trouve un titre clair pour ta prochaine vidéo, puis une variante.', type: 'edit' },
  { t: 'Supprime 30 captures d\'écran', d: 'Libère de la place et de l\'attention.', type: 'tidy' },
  { t: 'Planifie ton prochain voyage', d: 'Ouvre les horaires et note un trajet qui te tente.', type: 'travel' },
  { t: 'Photographie quelque chose', d: 'Une photo soignée pour ton prochain post Instagram.', type: 'social' },
  { t: 'Respire 2 minutes', d: 'Assis, yeux fermés, inspire 4 secondes, expire 6 secondes.', type: 'night' },
  { t: 'Lis 10 pages', d: 'Un livre, un article long. Pas d\'écran qui défile.', type: 'chill' },
  { t: 'Fais 20 squats', d: 'Cuisses parallèles, dos droit.', type: 'sport' },
];

// Idées de départ pour la banque d'idées
export const SEED_IDEAS = [
  { net: 'youtube', text: 'Trip report de mon dernier voyage en train' },
  { net: 'youtube', text: 'Compilation : les plus beaux départs de trains' },
  { net: 'tiktok', text: 'Un train qui passe au lever du soleil (15 secondes)' },
  { net: 'insta', text: 'Photo de train en lumière dorée' },
];
export const NETWORKS = { youtube: { label: 'YouTube', icon: 'youtube', color: '#8B5CF6' }, tiktok: { label: 'TikTok', icon: 'tiktok', color: '#FF4FA3' }, insta: { label: 'Instagram', icon: 'insta', color: '#FF9029' } };

// Étapes de production d'une vidéo
export const STAGES = [{ k: 'idea', label: 'Idée' }, { k: 'shoot', label: 'Tournage' }, { k: 'edit', label: 'Montage' }, { k: 'thumb', label: 'Miniature' }, { k: 'pub', label: 'Publiée' }];

// Niveaux (thème ferroviaire)
export const LEVEL_TITLES = ['Passager', 'Contrôleur', 'Aiguilleur', 'Mécanicien', 'Conducteur', 'Chef de gare', 'Chef de ligne', 'Roi du rail', 'Légende du rail'];
export const xpForLevel = l => 120 * l * (l + 1) / 2 - 120; // niveau 1 = 0 xp
export function levelOf(xp) { let l = 1; while (xp >= xpForLevel(l + 1)) l++; return l; }
export const levelTitle = l => LEVEL_TITLES[Math.min(l - 1, LEVEL_TITLES.length - 1)];

// Badges : check(state, stats) renvoie la progression [n, cible]
export const BADGES = [
  { id: 'first', name: 'Premier billet', desc: 'Valide ta première tâche', icon: 'check', t: 'meal', goal: 1, val: s => s.tasksDone },
  { id: 'task50', name: 'Contrôleur zélé', desc: 'Valide 50 tâches', icon: 'list', t: 'project', goal: 50, val: s => s.tasksDone },
  { id: 'task200', name: 'Machine à tampons', desc: 'Valide 200 tâches', icon: 'star', t: 'morning', goal: 200, val: s => s.tasksDone },
  { id: 'streak3', name: 'Sur les rails', desc: '3 jours de suite', icon: 'flame', t: 'sport', goal: 3, val: s => s.bestStreak },
  { id: 'streak7', name: '7 jours de suite', desc: 'Une semaine sans dérailler', icon: 'flame', t: 'tidy', goal: 7, val: s => s.bestStreak },
  { id: 'streak30', name: 'Ligne directe', desc: '30 jours de suite', icon: 'trophy', t: 'edit', goal: 30, val: s => s.bestStreak },
  { id: 'sport1', name: 'Premier effort', desc: 'Une séance de sport terminée', icon: 'dumbbell', t: 'sport', goal: 1, val: s => s.sports },
  { id: 'sport10', name: 'Bras de fer', desc: '10 séances de sport', icon: 'dumbbell', t: 'sport', goal: 10, val: s => s.sports },
  { id: 'sport20', name: '20 séances de sport', desc: 'La régularité paie', icon: 'trophy', t: 'sport', goal: 20, val: s => s.sports },
  { id: 'edit1', name: 'Premier montage', desc: 'Une vidéo montée', icon: 'clapper', t: 'edit', goal: 1, val: s => s.edited },
  { id: 'edit10', name: '10 montages terminés', desc: 'Un vrai monteur', icon: 'film', t: 'edit', goal: 10, val: s => s.edited },
  { id: 'pub1', name: '1re vidéo postée', desc: 'Publie une vidéo avec l\'appli', icon: 'youtube', t: 'edit', goal: 1, val: s => s.published },
  { id: 'pub4', name: 'Rendez-vous du samedi', desc: '4 vidéos publiées', icon: 'youtube', t: 'social', goal: 4, val: s => s.published },
  { id: 'tiktok14', name: 'Double dose', desc: '14 posts TikTok', icon: 'tiktok', t: 'social', goal: 14, val: s => s.tiktoks },
  { id: 'focus10', name: 'Concentré', desc: '10 cycles de concentration', icon: 'timer', t: 'project', goal: 10, val: s => s.cycles },
  { id: 'challenge10', name: 'Chasseur de défis', desc: '10 défis du jour réussis', icon: 'bolt', t: 'chill', goal: 10, val: s => s.challenges },
  { id: 'resist5', name: 'Pouce en pause', desc: 'Résiste 5 fois à la tentation', icon: 'phoneoff', t: 'night', goal: 5, val: s => s.resisted },
  { id: 'sleep5', name: 'Couche-tôt', desc: '5 nuits avant 00h30', icon: 'moon', t: 'night', goal: 5, val: s => s.earlyNights },
];

export const SPEAK_REMINDERS = [
  "C'est l'heure de", "On enchaîne avec", "Maintenant, place à", "Top, c'est parti pour",
];

export const IDEA_STARTERS = ['appeler un proche', 'une heure d\'anglais', 'trier mes photos de voyage', 'faire 20 minutes de gainage', 'regarder un film ce soir'];
